import mysql from 'mysql2/promise';
import { AppConfig, loadConfig } from '../../src/config/env';
import { createSequelizeInstance } from '../../src/config/database';
import { DbModels, initModels } from '../../src/models';

export async function ensureTestDatabase(config: AppConfig): Promise<void> {
  const conn = await mysql.createConnection({
    host: config.db.host,
    port: config.db.port,
    user: config.db.user,
    password: config.db.password,
  });
  try {
    await conn.query(`CREATE DATABASE IF NOT EXISTS \`${config.db.name}\``);
  } finally {
    await conn.end();
  }
}

export async function setupTestDb(): Promise<{ config: AppConfig; models: DbModels }> {
  process.env.NODE_ENV = 'test';
  const config = loadConfig();
  await ensureTestDatabase(config);

  const sequelize = createSequelizeInstance(config);
  const models = initModels(sequelize);
  await sequelize.authenticate();

  // Ensure tables exist in test DB (using the migration script logic if needed)
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const migration = require('../../migrations/202611280001-create-tables.js');
  const queryInterface = sequelize.getQueryInterface();
  const tables = await queryInterface.showAllTables();
  if (!tables.includes('matches')) {
    await migration.up(queryInterface, sequelize.constructor);
  }

  return { config, models };
}

export async function resetAndSeedTestDb(models: DbModels): Promise<void> {
  await models.WebhookDelivery.destroy({ where: {} });
  await models.Commentary.destroy({ where: {} });
  await models.ScoreSnapshot.destroy({ where: {} });
  await models.ProviderMatch.destroy({ where: {} });
  await models.Match.destroy({ where: {} });

  await models.Match.create({
    id: 'match-1001',
    name: 'India vs Australia - Match 1001',
  });

  await models.ProviderMatch.bulkCreate([
    {
      matchId: 'match-1001',
      provider: 'provider-a',
      providerMatchId: 'a-match-1001',
    },
    {
      matchId: 'match-1001',
      provider: 'provider-b',
      providerMatchId: 'b-match-1001',
    },
  ]);
}
