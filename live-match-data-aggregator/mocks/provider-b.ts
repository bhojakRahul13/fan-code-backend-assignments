import dotenv from 'dotenv';
import express, { Express, Request, Response } from 'express';
import { ProviderBCommentaryResponse, ProviderBScoreResponse } from '../src/types/provider';

dotenv.config();

interface ScenarioState {
  name: string;
  errorStatus?: number;
  score?: ProviderBScoreResponse;
  commentary?: ProviderBCommentaryResponse;
}

const MATCH_ID = 'b-match-1001';

const SCENARIOS: ScenarioState[] = [
  {
    name: '1-initial',
    score: {
      provider: 'provider-b',
      providerMatchId: MATCH_ID,
      snapshot: {
        sequence: 10,
        revision: 1,
        status: 'live',
        innings: 1,
        runs: 90,
        wickets: 2,
        overs: '11.4',
        asOf: '2026-10-22T14:01:00.000Z',
      },
    },
    commentary: {
      provider: 'provider-b',
      providerMatchId: MATCH_ID,
      items: [
        {
          ballId: 'inn1-11.4',
          sequence: 70,
          revision: 1,
          innings: 1,
          over: 11,
          ball: 4,
          text: 'Pushed to mid-on for a single.',
          occurredAt: '2026-10-22T14:01:00.000Z',
        },
      ],
    },
  },
  {
    name: '2-unchanged',
    score: {
      provider: 'provider-b',
      providerMatchId: MATCH_ID,
      snapshot: {
        sequence: 10,
        revision: 1,
        status: 'live',
        innings: 1,
        runs: 90,
        wickets: 2,
        overs: '11.4',
        asOf: '2026-10-22T14:01:05.000Z',
      },
    },
    commentary: {
      provider: 'provider-b',
      providerMatchId: MATCH_ID,
      items: [
        {
          ballId: 'inn1-11.4',
          sequence: 70,
          revision: 1,
          innings: 1,
          over: 11,
          ball: 4,
          text: 'Pushed to mid-on for a single.',
          occurredAt: '2026-10-22T14:01:00.000Z',
        },
      ],
    },
  },
  {
    name: '3-newer-score',
    score: {
      provider: 'provider-b',
      providerMatchId: MATCH_ID,
      snapshot: {
        sequence: 11,
        revision: 1,
        status: 'live',
        innings: 1,
        runs: 94,
        wickets: 2,
        overs: '11.5',
        asOf: '2026-10-22T14:01:30.000Z',
      },
    },
    commentary: {
      provider: 'provider-b',
      providerMatchId: MATCH_ID,
      items: [
        {
          ballId: 'inn1-11.4',
          sequence: 70,
          revision: 1,
          innings: 1,
          over: 11,
          ball: 4,
          text: 'Pushed to mid-on for a single.',
          occurredAt: '2026-10-22T14:01:00.000Z',
        },
      ],
    },
  },
  {
    name: '4-new-commentary',
    score: {
      provider: 'provider-b',
      providerMatchId: MATCH_ID,
      snapshot: {
        sequence: 11,
        revision: 1,
        status: 'live',
        innings: 1,
        runs: 94,
        wickets: 2,
        overs: '11.5',
        asOf: '2026-10-22T14:01:35.000Z',
      },
    },
    commentary: {
      provider: 'provider-b',
      providerMatchId: MATCH_ID,
      items: [
        {
          ballId: 'inn1-11.4',
          sequence: 70,
          revision: 1,
          innings: 1,
          over: 11,
          ball: 4,
          text: 'Pushed to mid-on for a single.',
          occurredAt: '2026-10-22T14:01:00.000Z',
        },
        {
          ballId: 'inn1-11.5',
          sequence: 71,
          revision: 1,
          innings: 1,
          over: 11,
          ball: 5,
          text: 'Cracking drive through extra cover for four.',
          occurredAt: '2026-10-22T14:01:30.000Z',
        },
      ],
    },
  },
  {
    name: '5-stale-snapshot-recent-timestamp',
    score: {
      provider: 'provider-b',
      providerMatchId: MATCH_ID,
      snapshot: {
        sequence: 9,
        revision: 1,
        status: 'live',
        innings: 1,
        runs: 89,
        wickets: 2,
        overs: '11.3',
        asOf: '2026-10-22T14:05:00.000Z',
      },
    },
    commentary: {
      provider: 'provider-b',
      providerMatchId: MATCH_ID,
      items: [
        {
          ballId: 'inn1-11.4',
          sequence: 70,
          revision: 1,
          innings: 1,
          over: 11,
          ball: 4,
          text: 'Pushed to mid-on for a single.',
          occurredAt: '2026-10-22T14:01:00.000Z',
        },
        {
          ballId: 'inn1-11.5',
          sequence: 71,
          revision: 1,
          innings: 1,
          over: 11,
          ball: 5,
          text: 'Cracking drive through extra cover for four.',
          occurredAt: '2026-10-22T14:01:30.000Z',
        },
      ],
    },
  },
  {
    name: '6-temporary-503',
    errorStatus: 503,
  },
  {
    name: '7-recovery',
    score: {
      provider: 'provider-b',
      providerMatchId: MATCH_ID,
      snapshot: {
        sequence: 15,
        revision: 1,
        status: 'live',
        innings: 1,
        runs: 98,
        wickets: 2,
        overs: '12.4',
        asOf: '2026-10-22T14:03:11.000Z',
      },
    },
    commentary: {
      provider: 'provider-b',
      providerMatchId: MATCH_ID,
      items: [
        {
          ballId: 'inn1-11.4',
          sequence: 70,
          revision: 1,
          innings: 1,
          over: 11,
          ball: 4,
          text: 'Pushed to mid-on for a single.',
          occurredAt: '2026-10-22T14:01:00.000Z',
        },
        {
          ballId: 'inn1-11.5',
          sequence: 71,
          revision: 1,
          innings: 1,
          over: 11,
          ball: 5,
          text: 'Cracking drive through extra cover for four.',
          occurredAt: '2026-10-22T14:01:30.000Z',
        },
        {
          ballId: 'inn1-12.4',
          sequence: 76,
          revision: 1,
          innings: 1,
          over: 12,
          ball: 4,
          text: 'Full and straight, driven to long-on for four.',
          occurredAt: '2026-10-22T14:03:11.000Z',
        },
      ],
    },
  },
];

export function createProviderBApp(initialStep = 0): {
  app: Express;
  setStep: (step: number) => void;
  getStep: () => number;
} {
  let currentStep = initialStep;
  const app = express();
  app.use(express.json());

  app.get('/provider/matches/:id/score', (req: Request, res: Response) => {
    if (req.params.id !== MATCH_ID) {
      res.status(404).json({ error: 'Match not found' });
      return;
    }
    const scenario = SCENARIOS[currentStep];
    if (scenario.errorStatus) {
      res.status(scenario.errorStatus).json({ error: 'Temporary provider error' });
      return;
    }
    res.json(scenario.score);
  });

  app.get('/provider/matches/:id/commentary', (req: Request, res: Response) => {
    if (req.params.id !== MATCH_ID) {
      res.status(404).json({ error: 'Match not found' });
      return;
    }
    const scenario = SCENARIOS[currentStep];
    if (scenario.errorStatus) {
      res.status(scenario.errorStatus).json({ error: 'Temporary provider error' });
      return;
    }
    res.json(scenario.commentary);
  });

  app.post('/mock/scenario/:step', (req: Request, res: Response) => {
    const step = Number(req.params.step);
    if (!Number.isInteger(step) || step < 0 || step >= SCENARIOS.length) {
      res.status(400).json({ error: `Step must be between 0 and ${SCENARIOS.length - 1}` });
      return;
    }
    currentStep = step;
    res.json({ step: currentStep, scenario: SCENARIOS[currentStep].name });
  });

  app.post('/mock/advance', (_req: Request, res: Response) => {
    if (currentStep < SCENARIOS.length - 1) {
      currentStep += 1;
    }
    res.json({ step: currentStep, scenario: SCENARIOS[currentStep].name });
  });

  return {
    app,
    setStep: (step: number) => {
      currentStep = step;
    },
    getStep: () => currentStep,
  };
}

if (require.main === module) {
  const port = Number(process.env.PROVIDER_B_PORT || 4002);
  const { app } = createProviderBApp(0);
  app.listen(port, () => {
    console.log(`[provider-b mock] Listening on http://localhost:${port}`);
  });
}
