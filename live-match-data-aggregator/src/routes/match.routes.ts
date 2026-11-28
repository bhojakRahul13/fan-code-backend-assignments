import { NextFunction, Request, Response, Router } from 'express';
import { ProviderName } from '../config/env';
import { DbModels } from '../models';
import {
  getMatchCommentary,
  getMatchDetails,
  getMatchScore,
  listMatches,
} from '../services/match.service';
import { matchIdParamValidator } from '../validators/match.validator';
import { validateRequest } from '../middlewares/validateRequest';

export function createMatchRoutes(models: DbModels, primaryProvider: ProviderName): Router {
  const router = Router();

  router.get('/', async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const matches = await listMatches(models, primaryProvider);
      res.json(matches);
    } catch (err) {
      next(err);
    }
  });

  router.get(
    '/:id',
    matchIdParamValidator,
    validateRequest,
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const match = await getMatchDetails(models, String(req.params.id), primaryProvider);
        res.json(match);
      } catch (err) {
        next(err);
      }
    }
  );

  router.get(
    '/:id/score',
    matchIdParamValidator,
    validateRequest,
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const score = await getMatchScore(models, String(req.params.id), primaryProvider);
        res.json(score);
      } catch (err) {
        next(err);
      }
    }
  );

  router.get(
    '/:id/commentary',
    matchIdParamValidator,
    validateRequest,
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const commentary = await getMatchCommentary(models, String(req.params.id), primaryProvider);
        res.json(commentary);
      } catch (err) {
        next(err);
      }
    }
  );

  return router;
}
