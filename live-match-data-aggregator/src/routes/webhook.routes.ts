import { NextFunction, Request, Response, Router } from 'express';
import { DbModels } from '../models';
import { ingestProviderUpdate } from '../services/ingestion.service';
import { ProviderAWebhookPayload } from '../types/provider';
import { providerAWebhookValidator } from '../validators/webhook.validator';
import { validateRequest } from '../middlewares/validateRequest';

export function createWebhookRoutes(models: DbModels): Router {
  const router = Router();

  router.post(
    '/provider-a',
    providerAWebhookValidator,
    validateRequest,
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const payload = req.body as ProviderAWebhookPayload;
        const occurredAt = new Date(payload.occurredAt);

        const result = await ingestProviderUpdate(models, {
          provider: 'provider-a',
          providerMatchId: payload.providerMatchId,
          deliveryId: payload.deliveryId,
          snapshot: payload.snapshot
            ? {
                ...payload.snapshot,
                providerTimestamp: occurredAt,
              }
            : undefined,
          commentaryItems: payload.commentary
            ? [
                {
                  ...payload.commentary,
                  occurredAt,
                },
              ]
            : undefined,
        });

        console.info(
          `[webhook] provider-a deliveryId=${payload.deliveryId} status=${result.status} snapshotApplied=${result.snapshotApplied} commentaryApplied=${result.commentaryApplied}`
        );

        res.status(200).json({
          status: result.status,
          deliveryId: payload.deliveryId,
          snapshotApplied: result.snapshotApplied,
          commentaryApplied: result.commentaryApplied,
        });
      } catch (err) {
        next(err);
      }
    }
  );

  return router;
}
