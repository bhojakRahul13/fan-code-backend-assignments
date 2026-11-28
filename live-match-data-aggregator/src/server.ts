import { loadConfig } from './config/env';
import { createSequelizeInstance } from './config/database';
import { initModels } from './models';
import { createApp } from './app';
import { PollingWorker } from './services/polling.service';

async function startServer(): Promise<void> {
  const config = loadConfig();
  const sequelize = createSequelizeInstance(config);
  const models = initModels(sequelize);

  await sequelize.authenticate();
  console.info('[server] Connected to MySQL database.');

  const app = createApp(models, config);
  const pollingWorker = new PollingWorker(models, config);

  const server = app.listen(config.port, () => {
    console.info(`[server] Aggregator listening on http://localhost:${config.port}`);
    pollingWorker.start();
  });

  const shutdown = async (signal: string): Promise<void> => {
    console.info(`[server] Received ${signal}, shutting down...`);
    pollingWorker.stop();
    server.close(async () => {
      await sequelize.close();
      process.exit(0);
    });
  };

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
}

startServer().catch((err) => {
  console.error('[server] Failed to start:', err instanceof Error ? err.message : err);
  process.exit(1);
});
