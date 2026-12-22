import { AppError } from '../middleware/error-handler.ts';
import type { PlaybackProvider } from '../providers/playback-provider.interface.ts';
import type {
  AudioQualityLevel,
  ProviderInfo,
  ResolvedStreamData,
} from '../types/playback.types.ts';
import { audioQualitySchema, isStreamExpired, trackIdSchema } from './stream-validator.service.ts';

export class PlaybackService {
  private readonly provider: PlaybackProvider;

  constructor(provider: PlaybackProvider) {
    this.provider = provider;
  }

  getProviderInfo(): ProviderInfo {
    return this.provider.getProviderInfo();
  }

  private assertValidTrackId(trackId: string): string {
    const parsed = trackIdSchema.safeParse(trackId);
    if (!parsed.success) {
      throw new AppError(
        'INVALID_TRACK_ID',
        parsed.error.issues[0]?.message || 'A valid track identifier is required.',
        400,
      );
    }
    return parsed.data;
  }

  private assertValidQuality(quality?: string): AudioQualityLevel {
    const parsed = audioQualitySchema.safeParse(quality ?? 'auto');
    if (!parsed.success) {
      throw new AppError('VALIDATION_ERROR', 'Quality must be one of: auto, high, medium, low.', 400);
    }
    return parsed.data;
  }

  private assertProviderConfigured(): ProviderInfo {
    const info = this.provider.getProviderInfo();
    if (!info.configured) {
      throw new AppError(
        'PROVIDER_NOT_CONFIGURED',
        info.message || 'No authorized playback provider is configured.',
        503,
      );
    }
    return info;
  }

  async resolveTrack(rawTrackId: string, rawQuality?: string): Promise<ResolvedStreamData> {
    const trackId = this.assertValidTrackId(rawTrackId);
    const quality = this.assertValidQuality(rawQuality);
    const info = this.assertProviderConfigured();

    let resolved = await this.provider.resolveTrack(trackId, quality);

    // Validate again at the service boundary
    let check = this.provider.validateStream(resolved.streamUrl, resolved.mimeType, resolved.expiresAt);
    if (!check.valid && check.expired) {
      if (info.supportsRefresh && resolved.canRefresh !== false) {
        resolved = await this.provider.refreshStream(trackId, quality);
        check = this.provider.validateStream(resolved.streamUrl, resolved.mimeType, resolved.expiresAt);
      }
      if (!check.valid && check.expired) {
        throw new AppError(
          'STREAM_EXPIRED',
          'Resolved audio stream is expired and could not be refreshed.',
          410,
        );
      }
    }

    if (!check.valid || isStreamExpired(resolved.expiresAt)) {
      throw new AppError(
        check.reason || 'INVALID_STREAM_RESPONSE',
        check.message || 'Resolved stream failed validation.',
        check.reason === 'STREAM_EXPIRED' ? 410 : 502,
      );
    }

    return {
      ...resolved,
      trackId,
      streamUrl: check.normalizedUrl || resolved.streamUrl,
      mimeType: check.mimeType || resolved.mimeType,
    };
  }

  async refreshStream(rawTrackId: string, rawQuality?: string): Promise<ResolvedStreamData> {
    const trackId = this.assertValidTrackId(rawTrackId);
    const quality = this.assertValidQuality(rawQuality);
    const info = this.assertProviderConfigured();

    if (!info.supportsRefresh) {
      throw new AppError(
        'REFRESH_NOT_SUPPORTED',
        'The configured playback provider does not support refreshing streams.',
        501,
      );
    }

    const refreshed = await this.provider.refreshStream(trackId, quality);
    const check = this.provider.validateStream(refreshed.streamUrl, refreshed.mimeType, refreshed.expiresAt);

    if (!check.valid) {
      throw new AppError(
        check.reason || 'INVALID_STREAM_RESPONSE',
        check.message || 'Refreshed stream failed validation.',
        check.reason === 'STREAM_EXPIRED' ? 410 : 502,
      );
    }

    return {
      ...refreshed,
      trackId,
      streamUrl: check.normalizedUrl || refreshed.streamUrl,
      mimeType: check.mimeType || refreshed.mimeType,
    };
  }
}
