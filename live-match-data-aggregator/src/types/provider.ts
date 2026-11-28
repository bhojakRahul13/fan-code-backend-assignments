export type MatchStatus = 'scheduled' | 'live' | 'innings_break' | 'completed' | 'abandoned';

export const MATCH_STATUSES: readonly MatchStatus[] = [
  'scheduled',
  'live',
  'innings_break',
  'completed',
  'abandoned',
] as const;

export type SequenceValue = number | string;

export interface ScoreSnapshotInput {
  sequence: SequenceValue;
  revision: number;
  status: MatchStatus;
  innings: number;
  runs: number;
  wickets: number;
  overs: string;
  providerTimestamp?: Date | null;
}

export interface CommentaryItemInput {
  ballId: string;
  sequence: SequenceValue;
  revision: number;
  innings: number;
  over: number;
  ball: number;
  text: string;
  occurredAt?: Date | null;
}

export interface ProviderAWebhookPayload {
  provider: 'provider-a';
  deliveryId: string;
  occurredAt: string;
  providerMatchId: string;
  snapshot?: {
    sequence: SequenceValue;
    revision: number;
    status: MatchStatus;
    innings: number;
    runs: number;
    wickets: number;
    overs: string;
  };
  commentary?: {
    ballId: string;
    sequence: SequenceValue;
    revision: number;
    innings: number;
    over: number;
    ball: number;
    text: string;
  };
}

export interface ProviderBScoreResponse {
  provider: 'provider-b';
  providerMatchId: string;
  snapshot: {
    sequence: SequenceValue;
    revision: number;
    status: MatchStatus;
    innings: number;
    runs: number;
    wickets: number;
    overs: string;
    asOf: string;
  };
}

export interface ProviderBCommentaryResponse {
  provider: 'provider-b';
  providerMatchId: string;
  items: Array<{
    ballId: string;
    sequence: SequenceValue;
    revision: number;
    innings: number;
    over: number;
    ball: number;
    text: string;
    occurredAt: string;
  }>;
}
