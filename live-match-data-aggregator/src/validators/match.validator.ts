import { param } from 'express-validator';

export const matchIdParamValidator = [
  param('id')
    .isString()
    .trim()
    .notEmpty()
    .withMessage('match id must be a non-empty string'),
];
