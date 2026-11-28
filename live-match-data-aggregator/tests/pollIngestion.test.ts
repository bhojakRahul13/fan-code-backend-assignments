import http from 'http';
import request from 'supertest';
import { Express } from 'express';
import { createApp } from '../src/app';
import { AppConfig } from '../src/config/env';
import { DbModels } from '../src/models';
import { PollingWorker } from '../src/services/polling.service';
import { createProviderBApp } from '../mocks/provider-b';
import { resetAndSeedTestDb, setupTestDb } from './helpers/testDb';

describe('Provider B Polling Ingestion & Provider Precedence', () => {
  let models: DbModels;
  let config: AppConfig;
  let app: Express;
  let mockBServer: http.Server;
  let setMockBStep: (step: number) => void;
  let poller: PollingWorker;

  beforeAll(async () => {
    const setup = await setupTestDb();
    models = setup.models;
    config = setup.config;

    const mockB = createProviderBApp(0);
    setMockBStep = mockB.setStep;
    await new Promise<void>((resolve) => {
      mockBServer = mockB.app.listen(0, () => {
        const addr = mockBServer.address();
        if (addr && typeof addr === 'object') {
          config.providerBBaseUrl = `http://127.0.0.1:${addr.port}`;
        }
        resolve();
      });
    });

    app = createApp(models, config);
    poller = new PollingWorker(models, config);
  });

  beforeEach(async () => {
    await resetAndSeedTestDb(models);
    setMockBStep(0);
  });

  afterAll(async () => {
    poller.stop();
    await new Promise<void>((resolve) => mockBServer.close(() => resolve()));
    await models.sequelize.close();
  });

  it('1. Repeated identical polls do not create duplicate commentary', async () => {
    await poller.pollOnce();
    setMockBStep(1); // unchanged scenario
    await poller.pollOnce();

    const commRes = await request(app).get('/matches/match-1001/commentary').expect(200);
    expect(commRes.body.source).toBe('provider-b');
    expect(commRes.body.items).toHaveLength(1);
    expect(commRes.body.items[0].ballId).toBe('inn1-11.4');
  });

  it('2. Stale poll with recent timestamp does not overwrite newer snapshot', async () => {
    setMockBStep(2); // sequence 11, runs 94
    await poller.pollOnce();

    setMockBStep(4); // stale sequence 9, runs 89, newer asOf timestamp
    await poller.pollOnce();

    const scoreRes = await request(app).get('/matches/match-1001/score').expect(200);
    expect(scoreRes.body.runs).toBe(94);
    expect(scoreRes.body.overs).toBe('11.5');
  });

  it('3. Temporary 503 error leaves last good stored state available and recovers afterwards', async () => {
    setMockBStep(2); // sequence 11, runs 94
    await poller.pollOnce();

    setMockBStep(5); // 503 error
    await poller.pollOnce();

    const duringError = await request(app).get('/matches/match-1001/score').expect(200);
    expect(duringError.body.runs).toBe(94);
    expect(duringError.body.source).toBe('provider-b');

    setMockBStep(6); // recovery: sequence 15, runs 98
    await poller.pollOnce();

    const afterRecovery = await request(app).get('/matches/match-1001/score').expect(200);
    expect(afterRecovery.body.runs).toBe(98);
    expect(afterRecovery.body.overs).toBe('12.4');
  });

  it('4. Configured primary provider precedence applies when both providers have data', async () => {
    // Poll Provider B first -> fallback serves provider-b
    await poller.pollOnce();
    const beforeA = await request(app).get('/matches/match-1001/score').expect(200);
    expect(beforeA.body.source).toBe('provider-b');
    expect(beforeA.body.runs).toBe(90);

    // Push from Provider A -> primary provider-a takes precedence
    await request(app)
      .post('/webhooks/provider-a')
      .send({
        provider: 'provider-a',
        deliveryId: 'd-prec-1',
        occurredAt: '2026-10-22T14:00:10.000Z',
        providerMatchId: 'a-match-1001',
        snapshot: { sequence: 1, revision: 1, status: 'live', innings: 1, runs: 4, wickets: 0, overs: '0.4' },
        commentary: { ballId: 'b1', sequence: 1, revision: 1, innings: 1, over: 0, ball: 4, text: 'four' },
      })
      .expect(200);

    const afterA = await request(app).get('/matches/match-1001/score').expect(200);
    expect(afterA.body.source).toBe('provider-a');
    expect(afterA.body.runs).toBe(4);
  });
});
