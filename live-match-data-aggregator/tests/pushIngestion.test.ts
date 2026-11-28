import request from 'supertest';
import { Express } from 'express';
import { createApp } from '../src/app';
import { AppConfig } from '../src/config/env';
import { DbModels } from '../src/models';
import { ingestProviderUpdate } from '../src/services/ingestion.service';
import { resetAndSeedTestDb, setupTestDb } from './helpers/testDb';

describe('Provider A Push Ingestion & Concurrency', () => {
  let models: DbModels;
  let config: AppConfig;
  let app: Express;

  beforeAll(async () => {
    const setup = await setupTestDb();
    models = setup.models;
    config = setup.config;
    app = createApp(models, config);
  });

  beforeEach(async () => {
    await resetAndSeedTestDb(models);
  });

  afterAll(async () => {
    await models.sequelize.close();
  });

  it('1. Ordered ingestion stores latest score and commentary', async () => {
    await request(app)
      .post('/webhooks/provider-a')
      .send({
        provider: 'provider-a',
        deliveryId: 'd1',
        occurredAt: '2026-10-22T14:00:10.000Z',
        providerMatchId: 'a-match-1001',
        snapshot: { sequence: 1, revision: 1, status: 'live', innings: 1, runs: 4, wickets: 0, overs: '0.4' },
        commentary: { ballId: 'b1', sequence: 1, revision: 1, innings: 1, over: 0, ball: 4, text: 'four' },
      })
      .expect(200);

    await request(app)
      .post('/webhooks/provider-a')
      .send({
        provider: 'provider-a',
        deliveryId: 'd2',
        occurredAt: '2026-10-22T14:00:40.000Z',
        providerMatchId: 'a-match-1001',
        snapshot: { sequence: 2, revision: 1, status: 'live', innings: 1, runs: 4, wickets: 1, overs: '0.5' },
        commentary: { ballId: 'b2', sequence: 2, revision: 1, innings: 1, over: 0, ball: 5, text: 'out' },
      })
      .expect(200);

    const scoreRes = await request(app).get('/matches/match-1001/score').expect(200);
    expect(scoreRes.body).toMatchObject({
      matchId: 'match-1001',
      status: 'live',
      innings: 1,
      runs: 4,
      wickets: 1,
      overs: '0.5',
      source: 'provider-a',
    });

    const commRes = await request(app).get('/matches/match-1001/commentary').expect(200);
    expect(commRes.body.items.map((i: { ballId: string }) => i.ballId)).toEqual(['b1', 'b2']);
  });

  it('2. Duplicate push delivery leaves stored state unchanged', async () => {
    const payload = {
      provider: 'provider-a',
      deliveryId: 'd-dup-1',
      occurredAt: '2026-10-22T14:00:10.000Z',
      providerMatchId: 'a-match-1001',
      snapshot: { sequence: 1, revision: 1, status: 'live', innings: 1, runs: 4, wickets: 0, overs: '0.4' },
      commentary: { ballId: 'b1', sequence: 1, revision: 1, innings: 1, over: 0, ball: 4, text: 'four' },
    };

    const first = await request(app).post('/webhooks/provider-a').send(payload).expect(200);
    expect(first.body.status).toBe('processed');

    const second = await request(app).post('/webhooks/provider-a').send(payload).expect(200);
    expect(second.body.status).toBe('duplicate');

    const commRes = await request(app).get('/matches/match-1001/commentary').expect(200);
    expect(commRes.body.items).toHaveLength(1);
  });

  it('3. Older snapshot arriving after newer one keeps newer score and inserts late ball in sequence order', async () => {
    await request(app)
      .post('/webhooks/provider-a')
      .send({
        provider: 'provider-a',
        deliveryId: 'd4',
        occurredAt: '2026-10-22T14:01:40.000Z',
        providerMatchId: 'a-match-1001',
        snapshot: { sequence: 4, revision: 1, status: 'live', innings: 1, runs: 10, wickets: 1, overs: '1.1' },
        commentary: { ballId: 'b4', sequence: 4, revision: 1, innings: 1, over: 1, ball: 1, text: 'two runs' },
      })
      .expect(200);

    await request(app)
      .post('/webhooks/provider-a')
      .send({
        provider: 'provider-a',
        deliveryId: 'd3',
        occurredAt: '2026-10-22T14:01:10.000Z',
        providerMatchId: 'a-match-1001',
        snapshot: { sequence: 3, revision: 1, status: 'live', innings: 1, runs: 8, wickets: 1, overs: '1.0' },
        commentary: { ballId: 'b3', sequence: 3, revision: 1, innings: 1, over: 1, ball: 0, text: 'four' },
      })
      .expect(200);

    const scoreRes = await request(app).get('/matches/match-1001/score').expect(200);
    expect(scoreRes.body.runs).toBe(10);
    expect(scoreRes.body.overs).toBe('1.1');

    const commRes = await request(app).get('/matches/match-1001/commentary').expect(200);
    expect(commRes.body.items.map((i: { ballId: string }) => i.ballId)).toEqual(['b3', 'b4']);
  });

  it('4. Commentary correction replaces text on higher revision and ignores equal/lower revision', async () => {
    await request(app)
      .post('/webhooks/provider-a')
      .send({
        provider: 'provider-a',
        deliveryId: 'd-c1',
        occurredAt: '2026-10-22T14:00:40.000Z',
        providerMatchId: 'a-match-1001',
        commentary: { ballId: 'b2', sequence: 2, revision: 1, innings: 1, over: 0, ball: 5, text: 'out' },
      })
      .expect(200);

    await request(app)
      .post('/webhooks/provider-a')
      .send({
        provider: 'provider-a',
        deliveryId: 'd-c2',
        occurredAt: '2026-10-22T14:02:00.000Z',
        providerMatchId: 'a-match-1001',
        commentary: { ballId: 'b2', sequence: 2, revision: 2, innings: 1, over: 0, ball: 5, text: 'out, review stays out' },
      })
      .expect(200);

    // Lower revision arriving late should be ignored
    await request(app)
      .post('/webhooks/provider-a')
      .send({
        provider: 'provider-a',
        deliveryId: 'd-c3',
        occurredAt: '2026-10-22T14:02:05.000Z',
        providerMatchId: 'a-match-1001',
        commentary: { ballId: 'b2', sequence: 2, revision: 1, innings: 1, over: 0, ball: 5, text: 'stale text' },
      })
      .expect(200);

    const commRes = await request(app).get('/matches/match-1001/commentary').expect(200);
    expect(commRes.body.items).toHaveLength(1);
    expect(commRes.body.items[0].text).toBe('out, review stays out');
    expect(commRes.body.items[0].revision).toBe(2);
  });

  it('5. Score correction with same sequence and higher revision updates score (even decreasing runs)', async () => {
    await request(app)
      .post('/webhooks/provider-a')
      .send({
        provider: 'provider-a',
        deliveryId: 'd-sc1',
        occurredAt: '2026-10-22T14:01:40.000Z',
        providerMatchId: 'a-match-1001',
        snapshot: { sequence: 4, revision: 1, status: 'live', innings: 1, runs: 10, wickets: 1, overs: '1.1' },
      })
      .expect(200);

    await request(app)
      .post('/webhooks/provider-a')
      .send({
        provider: 'provider-a',
        deliveryId: 'd-sc2',
        occurredAt: '2026-10-22T14:02:20.000Z',
        providerMatchId: 'a-match-1001',
        snapshot: { sequence: 4, revision: 2, status: 'live', innings: 1, runs: 9, wickets: 1, overs: '1.1' },
      })
      .expect(200);

    const scoreRes = await request(app).get('/matches/match-1001/score').expect(200);
    expect(scoreRes.body.runs).toBe(9);
  });

  it('6. Concurrent duplicate deliveries and concurrent out-of-order updates remain consistent', async () => {
    const req1 = request(app).post('/webhooks/provider-a').send({
      provider: 'provider-a',
      deliveryId: 'd-conc-1',
      occurredAt: '2026-10-22T14:01:00.000Z',
      providerMatchId: 'a-match-1001',
      snapshot: { sequence: 5, revision: 1, status: 'live', innings: 1, runs: 20, wickets: 1, overs: '2.0' },
      commentary: { ballId: 'b5', sequence: 5, revision: 1, innings: 1, over: 2, ball: 0, text: 'single' },
    });

    const req2 = request(app).post('/webhooks/provider-a').send({
      provider: 'provider-a',
      deliveryId: 'd-conc-1',
      occurredAt: '2026-10-22T14:01:00.000Z',
      providerMatchId: 'a-match-1001',
      snapshot: { sequence: 5, revision: 1, status: 'live', innings: 1, runs: 20, wickets: 1, overs: '2.0' },
      commentary: { ballId: 'b5', sequence: 5, revision: 1, innings: 1, over: 2, ball: 0, text: 'single' },
    });

    const req3 = request(app).post('/webhooks/provider-a').send({
      provider: 'provider-a',
      deliveryId: 'd-conc-2',
      occurredAt: '2026-10-22T14:00:50.000Z',
      providerMatchId: 'a-match-1001',
      snapshot: { sequence: 4, revision: 1, status: 'live', innings: 1, runs: 19, wickets: 1, overs: '1.5' },
      commentary: { ballId: 'b4', sequence: 4, revision: 1, innings: 1, over: 1, ball: 5, text: 'dot' },
    });

    const responses = await Promise.all([req1, req2, req3]);
    expect(responses.every((r) => r.status === 200)).toBe(true);

    const scoreRes = await request(app).get('/matches/match-1001/score').expect(200);
    expect(scoreRes.body.runs).toBe(20);

    const commRes = await request(app).get('/matches/match-1001/commentary').expect(200);
    expect(commRes.body.items.map((i: { ballId: string }) => i.ballId)).toEqual(['b4', 'b5']);
  });

  it('7. Transaction rollback on failure leaves no partial state and allows successful retry', async () => {
    const spy = jest
      .spyOn(models.ScoreSnapshot, 'create')
      .mockRejectedValueOnce(new Error('Simulated DB failure'));

    await expect(
      ingestProviderUpdate(models, {
        provider: 'provider-a',
        providerMatchId: 'a-match-1001',
        deliveryId: 'd-rollback-1',
        snapshot: { sequence: 1, revision: 1, status: 'live', innings: 1, runs: 4, wickets: 0, overs: '0.4' },
        commentaryItems: [{ ballId: 'b1', sequence: 1, revision: 1, innings: 1, over: 0, ball: 4, text: 'four' }],
      })
    ).rejects.toThrow('Simulated DB failure');

    spy.mockRestore();

    // Neither delivery nor commentary should have been persisted
    const deliveryCount = await models.WebhookDelivery.count({ where: { deliveryId: 'd-rollback-1' } });
    const commentaryCount = await models.Commentary.count();
    expect(deliveryCount).toBe(0);
    expect(commentaryCount).toBe(0);

    // Retry with same deliveryId succeeds
    const retryRes = await ingestProviderUpdate(models, {
      provider: 'provider-a',
      providerMatchId: 'a-match-1001',
      deliveryId: 'd-rollback-1',
      snapshot: { sequence: 1, revision: 1, status: 'live', innings: 1, runs: 4, wickets: 0, overs: '0.4' },
      commentaryItems: [{ ballId: 'b1', sequence: 1, revision: 1, innings: 1, over: 0, ball: 4, text: 'four' }],
    });
    expect(retryRes.status).toBe('processed');
  });

  it('8. Returns 400 for invalid payloads and 404 for unknown match', async () => {
    await request(app)
      .post('/webhooks/provider-a')
      .send({ provider: 'provider-a', deliveryId: 'd-bad', occurredAt: '2026-10-22T14:00:00.000Z', providerMatchId: 'a-match-1001' })
      .expect(400);

    await request(app).get('/matches/unknown-match/score').expect(404);
  });
});
