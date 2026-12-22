import type { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';
import type { ApiErrorResponse, PlaybackErrorCode } from '../types/playback.types.ts';

export class AppError extends Error {
  public readonly code: PlaybackErrorCode;
  public readonly statusCode: number;

  constructor(code: PlaybackErrorCode, message: string, statusCode = 500) {
    super(message);
    this.name = 'AppError';
    this.code = code;
    this.statusCode = statusCode;
  }
}

export function notFoundHandler(_req: Request, res: Response): void {
  const payload: ApiErrorResponse = {
    success: false,
    error: {
      code: 'STREAM_NOT_FOUND',
      message: 'Requested endpoint was not found.',
    },
  };
  res.status(404).json(payload);
}

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
): void {
  if (err instanceof AppError) {
    const payload: ApiErrorResponse = {
      success: false,
      error: {
        code: err.code,
        message: err.message,
      },
    };
    res.status(err.statusCode).json(payload);
    return;
  }

  if (err instanceof ZodError) {
    const payload: ApiErrorResponse = {
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: err.issues[0]?.message || 'Request validation failed.',
      },
    };
    res.status(400).json(payload);
    return;
  }

  if (err instanceof SyntaxError && 'status' in err && (err as { status?: number }).status === 400) {
    const payload: ApiErrorResponse = {
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Invalid JSON request body.',
      },
    };
    res.status(400).json(payload);
    return;
  }

  // Log only error class name without leaking request headers, tokens, or upstream secrets
  const errName = err instanceof Error ? err.name : 'UnknownError';
  if (process.env.NODE_ENV !== 'test') {
    console.error(`[playback-server] Unhandled error (${errName})`);
  }

  const payload: ApiErrorResponse = {
    success: false,
    error: {
      code: 'INTERNAL_ERROR',
      message: 'An unexpected server error occurred.',
    },
  };
  res.status(500).json(payload);
}
