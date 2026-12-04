import type { Request } from 'express';
import type { MemoryCategory } from '../../src/types.ts';
import { ALLOWED_CATEGORIES } from '../constants/index.ts';
import { isValidIsoDate } from '../utils/datetime.ts';
import { ValidationError } from '../utils/errors.ts';

export function validateListMemoriesQuery(req: Request): void {
  const { category, from, to, page, limit } = req.query;
  if (typeof category === 'string' && category !== 'All' && !ALLOWED_CATEGORIES.includes(category as MemoryCategory)) {
    throw new ValidationError('INVALID_CATEGORY', 'Unsupported category filter.');
  }
  if (typeof from === 'string' && from && !isValidIsoDate(from)) {
    throw new ValidationError('INVALID_DATE_RANGE', 'Start date must be YYYY-MM-DD.');
  }
  if (typeof to === 'string' && to && !isValidIsoDate(to)) {
    throw new ValidationError('INVALID_DATE_RANGE', 'End date must be YYYY-MM-DD.');
  }
  if (typeof from === 'string' && typeof to === 'string' && from && to && from > to) {
    throw new ValidationError('INVALID_DATE_RANGE', 'Start date must be on or before end date.');
  }
  if (page !== undefined && (!Number.isInteger(Number(page)) || Number(page) < 1)) {
    throw new ValidationError('INVALID_PAGINATION', 'Page must be a positive integer.');
  }
  if (
    limit !== undefined &&
    (!Number.isInteger(Number(limit)) || Number(limit) < 1 || Number(limit) > 100)
  ) {
    throw new ValidationError('INVALID_PAGINATION', 'Limit must be an integer between 1 and 100.');
  }
}

export function validateMemoryBody(req: Request): void {
  const { title, story, eventDate, location, category, version } = req.body ?? {};
  if (typeof title !== 'string' || title.trim().length === 0 || title.trim().length > 180) {
    throw new ValidationError('INVALID_TITLE', 'Memory title is required (up to 180 characters).', [
      { field: 'title', message: 'Title is required (1–180 characters).' },
    ]);
  }
  if (story !== undefined && typeof story !== 'string') {
    throw new ValidationError('INVALID_STORY', 'Story must be text.');
  }
  if (eventDate !== null && eventDate !== undefined && eventDate !== '' && !isValidIsoDate(eventDate)) {
    throw new ValidationError('INVALID_DATE', 'Event date must be a valid YYYY-MM-DD date.');
  }
  if (location !== undefined && typeof location !== 'string') {
    throw new ValidationError('INVALID_LOCATION', 'Location must be text.');
  }
  if (
    category !== undefined &&
    category !== '' &&
    (typeof category !== 'string' || !ALLOWED_CATEGORIES.includes(category as MemoryCategory))
  ) {
    throw new ValidationError('INVALID_CATEGORY', 'Unsupported memory category.');
  }
  if (version !== undefined && (!Number.isInteger(version) || version < 1)) {
    throw new ValidationError('INVALID_VERSION', 'Version must be a positive integer.');
  }
}
