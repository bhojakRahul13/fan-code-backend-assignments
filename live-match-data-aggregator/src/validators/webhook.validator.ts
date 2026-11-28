import { body } from 'express-validator';
import { MATCH_STATUSES } from '../types/provider';

function isStrictInt(value: unknown, min = 0): boolean {
  return typeof value === 'number' && Number.isInteger(value) && value >= min;
}

function isStrictSequence(value: unknown): boolean {
  if (typeof value === 'number') {
    return Number.isInteger(value) && value >= 0;
  }
  if (typeof value === 'string' && /^\d+$/.test(value)) {
    return true;
  }
  return false;
}

function isStrictNonEmptyString(value: unknown): boolean {
  return typeof value === 'string' && value.trim().length > 0;
}

function isStrictIsoTimestamp(value: unknown): boolean {
  if (typeof value !== 'string' || value.trim().length === 0) {
    return false;
  }
  const isoRegex = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,6})?(Z|[+-]\d{2}:\d{2})$/;
  if (!isoRegex.test(value)) {
    return false;
  }
  return !Number.isNaN(Date.parse(value));
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export const providerAWebhookValidator = [
  body().custom((value) => {
    if (!isPlainObject(value)) {
      throw new Error('Request body must be a JSON object');
    }
    if (value.snapshot === undefined && value.commentary === undefined) {
      throw new Error('At least one of snapshot or commentary must be provided');
    }
    return true;
  }),

  body('provider')
    .custom((value) => value === 'provider-a')
    .withMessage('provider must be "provider-a"'),

  body('deliveryId')
    .custom((value) => isStrictNonEmptyString(value))
    .withMessage('deliveryId must be a non-empty string'),

  body('occurredAt')
    .custom((value) => isStrictIsoTimestamp(value))
    .withMessage('occurredAt must be a valid ISO-8601 timestamp'),

  body('providerMatchId')
    .custom((value) => isStrictNonEmptyString(value))
    .withMessage('providerMatchId must be a non-empty string'),

  body('snapshot')
    .optional()
    .custom((value) => isPlainObject(value))
    .withMessage('snapshot must be an object'),

  body('snapshot.sequence')
    .if(body('snapshot').exists())
    .custom((value) => isStrictSequence(value))
    .withMessage('snapshot.sequence must be a non-negative integer'),

  body('snapshot.revision')
    .if(body('snapshot').exists())
    .custom((value) => isStrictInt(value, 1))
    .withMessage('snapshot.revision must be an integer >= 1'),

  body('snapshot.status')
    .if(body('snapshot').exists())
    .custom((value) => typeof value === 'string' && (MATCH_STATUSES as readonly string[]).includes(value))
    .withMessage(`snapshot.status must be one of: ${MATCH_STATUSES.join(', ')}`),

  body('snapshot.innings')
    .if(body('snapshot').exists())
    .custom((value) => isStrictInt(value, 1))
    .withMessage('snapshot.innings must be an integer >= 1'),

  body('snapshot.runs')
    .if(body('snapshot').exists())
    .custom((value) => isStrictInt(value, 0))
    .withMessage('snapshot.runs must be an integer >= 0'),

  body('snapshot.wickets')
    .if(body('snapshot').exists())
    .custom((value) => isStrictInt(value, 0))
    .withMessage('snapshot.wickets must be an integer >= 0'),

  body('snapshot.overs')
    .if(body('snapshot').exists())
    .custom((value) => isStrictNonEmptyString(value))
    .withMessage('snapshot.overs must be a non-empty string'),

  body('commentary')
    .optional()
    .custom((value) => isPlainObject(value))
    .withMessage('commentary must be an object'),

  body('commentary.ballId')
    .if(body('commentary').exists())
    .custom((value) => isStrictNonEmptyString(value))
    .withMessage('commentary.ballId must be a non-empty string'),

  body('commentary.sequence')
    .if(body('commentary').exists())
    .custom((value) => isStrictSequence(value))
    .withMessage('commentary.sequence must be a non-negative integer'),

  body('commentary.revision')
    .if(body('commentary').exists())
    .custom((value) => isStrictInt(value, 1))
    .withMessage('commentary.revision must be an integer >= 1'),

  body('commentary.innings')
    .if(body('commentary').exists())
    .custom((value) => isStrictInt(value, 1))
    .withMessage('commentary.innings must be an integer >= 1'),

  body('commentary.over')
    .if(body('commentary').exists())
    .custom((value) => isStrictInt(value, 0))
    .withMessage('commentary.over must be an integer >= 0'),

  body('commentary.ball')
    .if(body('commentary').exists())
    .custom((value) => isStrictInt(value, 0))
    .withMessage('commentary.ball must be an integer >= 0'),

  body('commentary.text')
    .if(body('commentary').exists())
    .custom((value) => typeof value === 'string' && value.length > 0)
    .withMessage('commentary.text must be a non-empty string'),
];
