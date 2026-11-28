import request from 'supertest';
import { createApp } from '../src/app';
import { createSequelizeInstance } from '../src/config/database';
import { initModels } from '../src/models';
import { resetAndSeedTestDb, setupTestDb } from './helpers/testDb';

describe('Application Restart Persistence', () => {
  it('Preserves score, status, commentary, and webhook idempotency across restart against same DB', async () => {
    const { config, models: firstModels } = await setupTestDb();
    await resetAndSeedTestDb(firstModels);

    const firstApp = createApp(firstModels, config);

    await request(firstApp)
      .post('/webhooks/provider-a')
      .send({
        provider: 'provider-a',
        deliveryId: 'd-restart-1',
        occurredAt: '2026-10-22T14:00:10.000Z',
        providerMatchId: 'a-match-1001',
        snapshot: { sequence: 10, revision: 1, status: 'innings_break', innings: 1, runs: 150, wickets: 4, overs: '20.0' },
        commentary: { ballId: 'b10', sequence: 10, revision: 1, innings: 1, over: 19, ball: 6, text: 'End of innings.' },
      })
      .expect(200);

    // Simulate process shutdown
    await firstModels.sequelize.close();

    // Simulate process restart against the same database
    const restartedSequelize = createSequelizeInstance(config);
    const restartedModels = initModels(restartedSequelize);
    await restartedSequelize.authenticate();
    const restartedApp = createApp(restartedModels, config);

    const scoreRes = await request(restartedApp).get('/matches/match-1001/score').expect(200);
    expect(scoreRes.body).toMatchObject({
      matchId: 'match-1001',
      status: 'innings_break',
      innings: 1,
      runs: 150,
      wickets: 4,
      overs: '20.0',
      source: 'provider-a',
    });

    const commRes = await request(restartedApp).get('/matches/match-1001/commentary').expect(200);
    expect(commRes.body.items).toHaveLength(1);
    expect(commRes.body.items[0].ballId).toBe('b10');

    // Duplicate deliveryId after restart must still be treated as duplicate
    const dupRes = await request(restartedApp)
      .post('/webhooks/provider-a')
      .send({
        provider: 'provider-a',
        deliveryId: 'd-restart-1',
        occurredAt: '2026-10-22T14:00:10.000Z',
        providerMatchId: 'a-match-1001',
        snapshot: { sequence: 10, revision: 1, status: 'innings_break', innings: 1, runs: 150, wickets: 4, overs: '20.0' },
        commentary: { ballId: 'b10', sequence: 10, revision: 1, innings: 1, over: 19, ball: 6, text: 'End of innings.' },
      })
      .expect(200);

    expect(dupRes.body.status).toBe('duplicate');

    await restartedSequelize.close();
  });
});
