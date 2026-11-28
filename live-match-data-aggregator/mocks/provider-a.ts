import axios from 'axios';
import dotenv from 'dotenv';
import { ProviderAWebhookPayload } from '../src/types/provider';

dotenv.config();

const webhookUrl =
  process.argv[2] ||
  process.env.PROVIDER_A_WEBHOOK_URL ||
  'http://localhost:3000/webhooks/provider-a';

const workedExampleEvents: Array<{ label: string; payload: ProviderAWebhookPayload }> = [
  {
    label: 'Step 1: Ordered delivery d1 (4/0 in 0.4, b1 rev 1)',
    payload: {
      provider: 'provider-a',
      deliveryId: 'd1',
      occurredAt: '2026-10-22T14:00:10.000Z',
      providerMatchId: 'a-match-1001',
      snapshot: {
        sequence: 1,
        revision: 1,
        status: 'live',
        innings: 1,
        runs: 4,
        wickets: 0,
        overs: '0.4',
      },
      commentary: {
        ballId: 'b1',
        sequence: 1,
        revision: 1,
        innings: 1,
        over: 0,
        ball: 4,
        text: 'four',
      },
    },
  },
  {
    label: 'Step 2: Ordered delivery d2 (4/1 in 0.5, b2 rev 1)',
    payload: {
      provider: 'provider-a',
      deliveryId: 'd2',
      occurredAt: '2026-10-22T14:00:40.000Z',
      providerMatchId: 'a-match-1001',
      snapshot: {
        sequence: 2,
        revision: 1,
        status: 'live',
        innings: 1,
        runs: 4,
        wickets: 1,
        overs: '0.5',
      },
      commentary: {
        ballId: 'b2',
        sequence: 2,
        revision: 1,
        innings: 1,
        over: 0,
        ball: 5,
        text: 'out',
      },
    },
  },
  {
    label: 'Step 3: Duplicate delivery d2 (must leave state unchanged)',
    payload: {
      provider: 'provider-a',
      deliveryId: 'd2',
      occurredAt: '2026-10-22T14:00:40.000Z',
      providerMatchId: 'a-match-1001',
      snapshot: {
        sequence: 2,
        revision: 1,
        status: 'live',
        innings: 1,
        runs: 4,
        wickets: 1,
        overs: '0.5',
      },
      commentary: {
        ballId: 'b2',
        sequence: 2,
        revision: 1,
        innings: 1,
        over: 0,
        ball: 5,
        text: 'out',
      },
    },
  },
  {
    label: 'Step 4: Out-of-order delivery d4 (10/1 in 1.1, b4 rev 1)',
    payload: {
      provider: 'provider-a',
      deliveryId: 'd4',
      occurredAt: '2026-10-22T14:01:40.000Z',
      providerMatchId: 'a-match-1001',
      snapshot: {
        sequence: 4,
        revision: 1,
        status: 'live',
        innings: 1,
        runs: 10,
        wickets: 1,
        overs: '1.1',
      },
      commentary: {
        ballId: 'b4',
        sequence: 4,
        revision: 1,
        innings: 1,
        over: 1,
        ball: 1,
        text: 'two runs to mid-wicket',
      },
    },
  },
  {
    label: 'Step 5: Delayed older snapshot d3 (8/1 in 1.0, b3 rev 1 - score stays 10/1, b3 inserted in order)',
    payload: {
      provider: 'provider-a',
      deliveryId: 'd3',
      occurredAt: '2026-10-22T14:01:10.000Z',
      providerMatchId: 'a-match-1001',
      snapshot: {
        sequence: 3,
        revision: 1,
        status: 'live',
        innings: 1,
        runs: 8,
        wickets: 1,
        overs: '1.0',
      },
      commentary: {
        ballId: 'b3',
        sequence: 3,
        revision: 1,
        innings: 1,
        over: 1,
        ball: 0,
        text: 'four through covers',
      },
    },
  },
  {
    label: 'Step 6: Commentary correction d5 (snapshot (4,1) repeated, b2 rev 2)',
    payload: {
      provider: 'provider-a',
      deliveryId: 'd5',
      occurredAt: '2026-10-22T14:02:00.000Z',
      providerMatchId: 'a-match-1001',
      snapshot: {
        sequence: 4,
        revision: 1,
        status: 'live',
        innings: 1,
        runs: 10,
        wickets: 1,
        overs: '1.1',
      },
      commentary: {
        ballId: 'b2',
        sequence: 2,
        revision: 2,
        innings: 1,
        over: 0,
        ball: 5,
        text: 'out, review stays out',
      },
    },
  },
  {
    label: 'Step 7: Genuine score correction d6 (snapshot (4,2) -> 9/1 in 1.1)',
    payload: {
      provider: 'provider-a',
      deliveryId: 'd6',
      occurredAt: '2026-10-22T14:02:20.000Z',
      providerMatchId: 'a-match-1001',
      snapshot: {
        sequence: 4,
        revision: 2,
        status: 'live',
        innings: 1,
        runs: 9,
        wickets: 1,
        overs: '1.1',
      },
    },
  },
];

async function run(): Promise<void> {
  console.log(`[provider-a mock] Sending ${workedExampleEvents.length} deterministic events to ${webhookUrl}`);

  for (const event of workedExampleEvents) {
    const response = await axios.post(webhookUrl, event.payload, { timeout: 5000 });
    console.log(`[provider-a mock] ${event.label} -> HTTP ${response.status}`, response.data);
  }

  console.log('[provider-a mock] All events sent successfully.');
}

run().catch((err) => {
  console.error('[provider-a mock] Failed:', err instanceof Error ? err.message : err);
  process.exit(1);
});
