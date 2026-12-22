import { rateLimit } from 'express-rate-limit';
import type { ApiErrorResponse } from '../types/playback.types.ts';

export interface RateLimiterOptions {
  windowMs?: number;
  max?: number;
}

function buildRateLimitResponse(message: string): ApiErrorResponse {
  return {
    success: false,
    error: {
      code: 'RATE_LIMITED',
      message,
    },
  };
}

export function createApiRateLimiter(options: RateLimiterOptions = {}) {
  return rateLimit({
    windowMs: options.windowMs ?? 60_000,
    max: options.max ?? 120,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (_req, res) => {
      res.status(429).json(
        buildRateLimitResponse('Too many requests. Please wait a moment and try again.'),
      );
    },
  });
}

export function createPlaybackRateLimiter(options: RateLimiterOptions = {}) {
  return rateLimit({
    windowMs: options.windowMs ?? 60_000,
    max: options.max ?? 60,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (_req, res) => {
      res.status(429).json(
        buildRateLimitResponse('Too many playback resolution requests. Please try again shortly.'),
      );
    },
  });
}
