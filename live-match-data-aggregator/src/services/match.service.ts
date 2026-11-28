import { ProviderName } from '../config/env';
import { DbModels } from '../models';
import { Commentary } from '../models/Commentary';
import { ProviderMatch } from '../models/ProviderMatch';
import { ScoreSnapshot } from '../models/ScoreSnapshot';
import { MatchStatus } from '../types/provider';
import { NotFoundError } from '../utils/errors';

export interface ScoreView {
  innings: number;
  runs: number;
  wickets: number;
  overs: string;
}

export interface MatchSummaryView {
  matchId: string;
  name: string;
  status: MatchStatus;
  score: ScoreView | null;
  source: ProviderName;
}

export interface MatchScoreEndpointView {
  matchId: string;
  status: MatchStatus;
  innings: number | null;
  runs: number | null;
  wickets: number | null;
  overs: string | null;
  source: ProviderName;
}

export interface CommentaryItemView {
  ballId: string;
  sequence: number | string;
  revision: number;
  innings: number;
  over: number;
  ball: number;
  text: string;
}

export interface MatchCommentaryEndpointView {
  matchId: string;
  source: ProviderName;
  items: CommentaryItemView[];
}

function formatSequence(raw: string | number): number | string {
  const big = typeof raw === 'number' ? BigInt(raw) : BigInt(raw);
  if (big <= BigInt(Number.MAX_SAFE_INTEGER) && big >= BigInt(Number.MIN_SAFE_INTEGER)) {
    return Number(big);
  }
  return big.toString();
}

function selectProvider(
  providerMatches: ProviderMatch[],
  snapshotsByProviderMatchId: Map<number, ScoreSnapshot>,
  primaryProvider: ProviderName
): { selectedProvider: ProviderName; providerMatch: ProviderMatch | undefined; snapshot: ScoreSnapshot | null } {
  const fallbackProvider: ProviderName =
    primaryProvider === 'provider-a' ? 'provider-b' : 'provider-a';

  const primaryPm = providerMatches.find((pm) => pm.provider === primaryProvider);
  const fallbackPm = providerMatches.find((pm) => pm.provider === fallbackProvider);

  const primarySnapshot = primaryPm ? snapshotsByProviderMatchId.get(primaryPm.id) ?? null : null;
  if (primarySnapshot) {
    return { selectedProvider: primaryProvider, providerMatch: primaryPm, snapshot: primarySnapshot };
  }

  const fallbackSnapshot = fallbackPm ? snapshotsByProviderMatchId.get(fallbackPm.id) ?? null : null;
  if (fallbackSnapshot) {
    return {
      selectedProvider: fallbackProvider,
      providerMatch: fallbackPm,
      snapshot: fallbackSnapshot,
    };
  }

  return { selectedProvider: primaryProvider, providerMatch: primaryPm, snapshot: null };
}

export async function listMatches(
  models: DbModels,
  primaryProvider: ProviderName
): Promise<MatchSummaryView[]> {
  const matches = await models.Match.findAll({
    order: [['id', 'ASC']],
  });

  const providerMatches = await models.ProviderMatch.findAll();
  const snapshots = await models.ScoreSnapshot.findAll();

  const snapshotsByPmId = new Map<number, ScoreSnapshot>();
  for (const snap of snapshots) {
    snapshotsByPmId.set(snap.providerMatchId, snap);
  }

  return matches.map((match) => {
    const pmsForMatch = providerMatches.filter((pm) => pm.matchId === match.id);
    const { selectedProvider, snapshot } = selectProvider(
      pmsForMatch,
      snapshotsByPmId,
      primaryProvider
    );

    return {
      matchId: match.id,
      name: match.name,
      status: snapshot ? snapshot.status : 'scheduled',
      score: snapshot
        ? {
            innings: snapshot.innings,
            runs: snapshot.runs,
            wickets: snapshot.wickets,
            overs: snapshot.overs,
          }
        : null,
      source: selectedProvider,
    };
  });
}

async function resolveMatchSelection(
  models: DbModels,
  matchId: string,
  primaryProvider: ProviderName
): Promise<{
  matchName: string;
  selectedProvider: ProviderName;
  providerMatch: ProviderMatch | undefined;
  snapshot: ScoreSnapshot | null;
}> {
  const match = await models.Match.findByPk(matchId);
  if (!match) {
    throw new NotFoundError(`Match not found: ${matchId}`);
  }

  const providerMatches = await models.ProviderMatch.findAll({
    where: { matchId: match.id },
  });

  const pmIds = providerMatches.map((pm) => pm.id);
  const snapshots = pmIds.length
    ? await models.ScoreSnapshot.findAll({
        where: { providerMatchId: pmIds },
      })
    : [];

  const snapshotsByPmId = new Map<number, ScoreSnapshot>();
  for (const snap of snapshots) {
    snapshotsByPmId.set(snap.providerMatchId, snap);
  }

  const selection = selectProvider(providerMatches, snapshotsByPmId, primaryProvider);
  return {
    matchName: match.name,
    ...selection,
  };
}

export async function getMatchDetails(
  models: DbModels,
  matchId: string,
  primaryProvider: ProviderName
): Promise<MatchSummaryView> {
  const { matchName, selectedProvider, snapshot } = await resolveMatchSelection(
    models,
    matchId,
    primaryProvider
  );

  return {
    matchId,
    name: matchName,
    status: snapshot ? snapshot.status : 'scheduled',
    score: snapshot
      ? {
          innings: snapshot.innings,
          runs: snapshot.runs,
          wickets: snapshot.wickets,
          overs: snapshot.overs,
        }
      : null,
    source: selectedProvider,
  };
}

export async function getMatchScore(
  models: DbModels,
  matchId: string,
  primaryProvider: ProviderName
): Promise<MatchScoreEndpointView> {
  const { selectedProvider, snapshot } = await resolveMatchSelection(
    models,
    matchId,
    primaryProvider
  );

  return {
    matchId,
    status: snapshot ? snapshot.status : 'scheduled',
    innings: snapshot ? snapshot.innings : null,
    runs: snapshot ? snapshot.runs : null,
    wickets: snapshot ? snapshot.wickets : null,
    overs: snapshot ? snapshot.overs : null,
    source: selectedProvider,
  };
}

export async function getMatchCommentary(
  models: DbModels,
  matchId: string,
  primaryProvider: ProviderName
): Promise<MatchCommentaryEndpointView> {
  const { selectedProvider, providerMatch } = await resolveMatchSelection(
    models,
    matchId,
    primaryProvider
  );

  const items: Commentary[] = providerMatch
    ? await models.Commentary.findAll({
        where: { providerMatchId: providerMatch.id },
        order: [
          ['sequence', 'ASC'],
          ['ballId', 'ASC'],
        ],
      })
    : [];

  return {
    matchId,
    source: selectedProvider,
    items: items.map((item) => ({
      ballId: item.ballId,
      sequence: formatSequence(item.sequence),
      revision: item.revision,
      innings: item.innings,
      over: item.over,
      ball: item.ball,
      text: item.text,
    })),
  };
}
