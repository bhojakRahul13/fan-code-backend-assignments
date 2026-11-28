import { Sequelize } from 'sequelize';
import { AppConfig, loadConfig } from './env';

export function createSequelizeInstance(config: AppConfig = loadConfig()): Sequelize {
  return new Sequelize(config.db.name, config.db.user, config.db.password, {
    host: config.db.host,
    port: config.db.port,
    dialect: 'mysql',
    timezone: '+00:00',
    logging: false,
    dialectOptions: {
      supportBigNumbers: true,
      bigNumberStrings: true,
    },
    pool: {
      max: 10,
      min: 0,
      acquire: 30000,
      idle: 10000,
    },
  });
}
