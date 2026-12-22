import type { NextFunction, Request, Response } from 'express';
import { z } from 'zod';
import { AppError } from '../middleware/error-handler.ts';
import type { PlaybackService } from '../services/playback.service.ts';
import { audioQualitySchema, trackIdSchema } from '../services/stream-validator.service.ts';
import type {
  ApiSuccessResponse,
  ProviderInfo,
  ResolvedStreamData,
} from '../types/playback.types.ts';

const refreshBodySchema = z.object({
  trackId: trackIdSchema,
  quality: audioQualitySchema.optional(),
});

const legacyResolveBodySchema = z.object({
  videoId: z.string().trim().optional(),
  trackId: z.string().trim().optional(),
  quality: audioQualitySchema.optional(),
});

function parseQualityQuery(raw: unknown): string | undefined {
  return typeof raw === 'string' && raw.trim() ? raw.trim() : undefined;
}

export function createPlaybackController(service: PlaybackService) {
  const resolveTrackHandler = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const trackId = typeof req.params.trackId === 'string' ? req.params.trackId : '';
      const quality = parseQualityQuery(req.query.quality);
      const data = await service.resolveTrack(trackId, quality);

      const response: ApiSuccessResponse<ResolvedStreamData> = {
        success: true,
        data: {
          trackId: data.trackId,
          streamUrl: data.streamUrl,
          mimeType: data.mimeType,
          expiresAt: data.expiresAt,
          provider: data.provider,
          durationSeconds: data.durationSeconds,
          bitrate: data.bitrate,
          corsEnabled: data.corsEnabled,
          canRefresh: data.canRefresh,
        },
      };
      res.status(200).json(response);
    } catch (err) {
      next(err);
    }
  };

  const refreshStreamHandler = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const parsed = refreshBodySchema.safeParse(req.body);
      if (!parsed.success) {
        const firstIssue = parsed.error.issues[0];
        const isTrackIdIssue = firstIssue?.path[0] === 'trackId';
        throw new AppError(
          isTrackIdIssue ? 'INVALID_TRACK_ID' : 'VALIDATION_ERROR',
          firstIssue?.message || 'A valid trackId is required in the request body.',
          400,
        );
      }

      const data = await service.refreshStream(parsed.data.trackId, parsed.data.quality);
      const response: ApiSuccessResponse<ResolvedStreamData> = {
        success: true,
        data: {
          trackId: data.trackId,
          streamUrl: data.streamUrl,
          mimeType: data.mimeType,
          expiresAt: data.expiresAt,
          provider: data.provider,
          durationSeconds: data.durationSeconds,
          bitrate: data.bitrate,
          corsEnabled: data.corsEnabled,
          canRefresh: data.canRefresh,
        },
      };
      res.status(200).json(response);
    } catch (err) {
      next(err);
    }
  };

  const getProviderInfoHandler = (_req: Request, res: Response): void => {
    const response: ApiSuccessResponse<ProviderInfo> = {
      success: true,
      data: service.getProviderInfo(),
    };
    res.status(200).json(response);
  };

  /** Backward-compatible handler for existing POST /api/playback/resolve callers. */
  const resolveTrackPostHandler = async (
    req: Request,
    res: Response,
    _next: NextFunction,
  ): Promise<void> => {
    const parsed = legacyResolveBodySchema.safeParse(req.body);
    const trackId = parsed.success ? (parsed.data.trackId || parsed.data.videoId || '') : '';
    const quality = parsed.success ? parsed.data.quality : 'auto';

    try {
      const data = await service.resolveTrack(trackId, quality);
      res.status(200).json({
        available: true,
        streamUrl: data.streamUrl,
        mimeType: data.mimeType,
        expiresAt: data.expiresAt ? Date.parse(data.expiresAt) : undefined,
        durationSeconds: data.durationSeconds,
        bitrate: data.bitrate,
        provider: data.provider,
        corsEnabled: data.corsEnabled,
        canRefresh: data.canRefresh,
      });
    } catch (err) {
      if (err instanceof AppError) {
        const reasonMap: Record<string, string> = {
          INVALID_TRACK_ID: 'invalid_id',
          PROVIDER_NOT_CONFIGURED: 'resolver_not_configured',
          PROVIDER_TIMEOUT: 'upstream_error',
          PROVIDER_UNAVAILABLE: 'upstream_error',
          INVALID_STREAM_RESPONSE: 'upstream_error',
          UNSUPPORTED_MIME_TYPE: 'upstream_error',
          UNSAFE_STREAM_URL: 'upstream_error',
          STREAM_EXPIRED: 'stream_expired',
          STREAM_NOT_FOUND: 'unavailable',
        };
        res.status(err.statusCode).json({
          available: false,
          code: err.code,
          reason: reasonMap[err.code] || 'unavailable',
          message: err.message,
        });
        return;
      }
      res.status(502).json({
        available: false,
        code: 'INTERNAL_ERROR',
        reason: 'upstream_error',
        message: 'Unable to resolve audio stream.',
      });
    }
  };

  return {
    resolveTrackHandler,
    refreshStreamHandler,
    getProviderInfoHandler,
    resolveTrackPostHandler,
  };
}
