import express, { Express, Request, Response } from 'express';
import { AppConfig } from './config/env';
import { DbModels } from './models';
import { createWebhookRoutes } from './routes/webhook.routes';
import { createMatchRoutes } from './routes/match.routes';
import { errorHandler } from './middlewares/errorHandler';

export function createApp(models: DbModels, config: AppConfig): Express {
  const app = express();
  app.use(express.json());

  app.get('/health', (_req: Request, res: Response) => {
    res.json({ status: 'ok' });
  });

  app.use('/webhooks', createWebhookRoutes(models));
  app.use('/matches', createMatchRoutes(models, config.primaryProvider));

  app.use((_req: Request, res: Response) => {
    res.status(404).json({ error: 'Not found' });
  });

  app.use(errorHandler);

  return app;
}
