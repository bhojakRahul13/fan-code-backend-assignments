import {
  MATCH_STATUSES,
  ProviderBCommentaryResponse,
  ProviderBScoreResponse,
} from '../types/provider';

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isStrictInt(value: unknown, min = 0): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= min;
}

function isValidSequence(value: unknown): value is number | string {
  if (typeof value === 'number') {
    return Number.isInteger(value) && value >= 0;
  }
  return typeof value === 'string' && /^\d+$/.test(value);
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function isIsoDateString(value: unknown): value is string {
  return typeof value === 'string' && !Number.isNaN(Date.parse(value));
}

export function validateProviderBScoreResponse(data: unknown): ProviderBScoreResponse {
  if (!isPlainObject(data)) {
    throw new Error('Provider B score response must be an object');
  }
  if (data.provider !== 'provider-b') {
    throw new Error('Invalid provider in Provider B score response');
  }
  if (!isNonEmptyString(data.providerMatchId)) {
    throw new Error('Invalid providerMatchId in Provider B score response');
  }
  if (!isPlainObject(data.snapshot)) {
    throw new Error('Missing snapshot in Provider B score response');
  }

  const s = data.snapshot;
  if (!isValidSequence(s.sequence)) {
    throw new Error('Invalid snapshot.sequence');
  }
  if (!isStrictInt(s.revision, 1)) {
    throw new Error('Invalid snapshot.revision');
  }
  if (typeof s.status !== 'string' || !(MATCH_STATUSES as readonly string[]).includes(s.status)) {
    throw new Error('Invalid snapshot.status');
  }
  if (!isStrictInt(s.innings, 1)) {
    throw new Error('Invalid snapshot.innings');
  }
  if (!isStrictInt(s.runs, 0)) {
    throw new Error('Invalid snapshot.runs');
  }
  if (!isStrictInt(s.wickets, 0)) {
    throw new Error('Invalid snapshot.wickets');
  }
  if (!isNonEmptyString(s.overs)) {
    throw new Error('Invalid snapshot.overs');
  }
  if (!isIsoDateString(s.asOf)) {
    throw new Error('Invalid snapshot.asOf');
  }

  return data as unknown as ProviderBScoreResponse;
}

export function validateProviderBCommentaryResponse(data: unknown): ProviderBCommentaryResponse {
  if (!isPlainObject(data)) {
    throw new Error('Provider B commentary response must be an object');
  }
  if (data.provider !== 'provider-b') {
    throw new Error('Invalid provider in Provider B commentary response');
  }
  if (!isNonEmptyString(data.providerMatchId)) {
    throw new Error('Invalid providerMatchId in Provider B commentary response');
  }
  if (!Array.isArray(data.items)) {
    throw new Error('items must be an array in Provider B commentary response');
  }

  for (const item of data.items) {
    if (!isPlainObject(item)) {
      throw new Error('Commentary item must be an object');
    }
    if (!isNonEmptyString(item.ballId)) {
      throw new Error('Invalid commentary item.ballId');
    }
    if (!isValidSequence(item.sequence)) {
      throw new Error('Invalid commentary item.sequence');
    }
    if (!isStrictInt(item.revision, 1)) {
      throw new Error('Invalid commentary item.revision');
    }
    if (!isStrictInt(item.innings, 1)) {
      throw new Error('Invalid commentary item.innings');
    }
    if (!isStrictInt(item.over, 0)) {
      throw new Error('Invalid commentary item.over');
    }
    if (!isStrictInt(item.ball, 0)) {
      throw new Error('Invalid commentary item.ball');
    }
    if (typeof item.text !== 'string' || item.text.length === 0) {
      throw new Error('Invalid commentary item.text');
    }
    if (!isIsoDateString(item.occurredAt)) {
      throw new Error('Invalid commentary item.occurredAt');
    }
  }

  return data as unknown as ProviderBCommentaryResponse;
}
