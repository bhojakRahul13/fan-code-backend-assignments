require('dotenv').config();

const baseConfig = {
  username: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT || 3306),
  dialect: 'mysql',
  timezone: '+00:00',
};

module.exports = {
  development: {
    ...baseConfig,
    database: process.env.DB_NAME || 'match_aggregator',
  },
  test: {
    ...baseConfig,
    database: process.env.TEST_DB_NAME || 'match_aggregator_test',
  },
  production: {
    ...baseConfig,
    database: process.env.DB_NAME || 'match_aggregator',
  },
};
