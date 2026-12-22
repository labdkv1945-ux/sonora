import { z } from 'zod';
import { AppError } from '../middleware/error-handler.ts';
import {
  isStreamExpired,
  parseExpiryToIso,
  validateSafeHttpUrl,
  validateStreamCandidate,
} from '../services/stream-validator.service.ts';
import type { UrlValidationOptions } from '../services/stream-validator.service.ts';
import {
  SUPPORTED_AUDIO_MIME_TYPES,
} from '../types/playback.types.ts';
import type {
  AudioQualityLevel,
  ProviderInfo,
  ResolvedStreamData,
  StreamValidationResult,
} from '../types/playback.types.ts';
import type { PlaybackProvider } from './playback-provider.interface.ts';

const upstreamStreamPayloadSchema = z.object({
  streamUrl: z.string().trim().min(1),
  mimeType: z.string().trim().optional(),
  expiresAt: z.union([z.string(), z.number(), z.null()]).optional(),
  durationSeconds: z.coerce.number().finite().positive().optional(),
  bitrate: z.coerce.number().finite().positive().optional(),
  corsEnabled: z.boolean().optional(),
  canRefresh: z.boolean().optional(),
  provider: z.string().trim().min(1).optional(),
});

const wrappedUpstreamSchema = z.object({
  success: z.boolean().optional(),
  data: upstreamStreamPayloadSchema,
});

export interface AuthorizedProviderConfig {
  providerName: string;
  baseUrl: string;
  apiKey?: string;
  allowedAudioHosts?: string[];
  timeoutMs: number;
  fetchImpl?: typeof fetch;
  /** Test-only option allowing loopback HTTP mock servers in automated tests. */
  allowPrivateHostsForTest?: boolean;
}

export class AuthorizedPlaybackProvider implements PlaybackProvider {
  private readonly providerName: string;
  private readonly baseUrl: string;
  private readonly apiKey: string;
  private readonly timeoutMs: number;
  private readonly fetchImpl: typeof fetch;
  private readonly urlOptions: UrlValidationOptions;

  constructor(config: AuthorizedProviderConfig) {
    this.providerName = config.providerName || 'authorized';
    this.baseUrl = (config.baseUrl || '').trim().replace(/\/+$/, '');
    this.apiKey = (config.apiKey || '').trim();
    this.timeoutMs = Math.max(500, config.timeoutMs || 8000);
    this.fetchImpl = config.fetchImpl ?? fetch;
    this.urlOptions = {
      allowPrivateHostsForTest: Boolean(config.allowPrivateHostsForTest),
      allowedAudioHosts: config.allowedAudioHosts,
    };
  }

  private isConfigured(): boolean {
    return Boolean(this.baseUrl && validateSafeHttpUrl(this.baseUrl, this.urlOptions));
  }

  getProviderInfo(): ProviderInfo {
    const configured = this.isConfigured();
    return {
      name: this.providerName,
      type: 'authorized',
      configured,
      supportsRefresh: configured,
      requiresApiKey: false,
      hasApiKey: Boolean(this.apiKey),
      supportedMimeTypes: SUPPORTED_AUDIO_MIME_TYPES,
      message: configured
        ? 'Provider streaming resmi siap digunakan.'
        : 'Sumber streaming eksternal belum diaktifkan. Pencarian, library, playlist, dan pemutaran file audio lokal (termasuk FLAC) tetap berjalan normal.',
    };
  }

  validateStream(streamUrl: string, mimeType?: string, expiresAt?: string | null): StreamValidationResult {
    return validateStreamCandidate(
      { streamUrl, mimeType, expiresAt },
      this.urlOptions,
    );
  }

  async resolveTrack(trackId: string, quality: AudioQualityLevel = 'auto'): Promise<ResolvedStreamData> {
    return this.requestUpstream('resolve', trackId, quality);
  }

  async refreshStream(trackId: string, quality: AudioQualityLevel = 'auto'): Promise<ResolvedStreamData> {
    return this.requestUpstream('refresh', trackId, quality);
  }

  private buildHeaders(): Record<string, string> {
    const headers: Record<string, string> = {
      Accept: 'application/json',
      'Content-Type': 'application/json',
    };
    if (this.apiKey) {
      headers.Authorization = `Bearer ${this.apiKey}`;
    }
    return headers;
  }

  private buildTargetUrl(action: 'resolve' | 'refresh', trackId: string, quality: AudioQualityLevel): string {
    const parsed = new URL(this.baseUrl);
    if (action === 'refresh') {
      if (parsed.pathname.endsWith('/resolve')) {
        parsed.pathname = parsed.pathname.slice(0, -'/resolve'.length) + '/refresh';
      } else {
        parsed.pathname = `${parsed.pathname.replace(/\/+$/, '')}/refresh`;
      }
      return parsed.toString();
    }

    // Resolve action: keep explicit /resolve path if already supplied, otherwise append /resolve/:trackId
    if (parsed.pathname.endsWith('/resolve')) {
      parsed.pathname = `${parsed.pathname}/${encodeURIComponent(trackId)}`;
    } else {
      parsed.pathname = `${parsed.pathname.replace(/\/+$/, '')}/resolve/${encodeURIComponent(trackId)}`;
    }
    parsed.searchParams.set('quality', quality);
    return parsed.toString();
  }

  private async requestUpstream(
    action: 'resolve' | 'refresh',
    trackId: string,
    quality: AudioQualityLevel,
  ): Promise<ResolvedStreamData> {
    if (!this.baseUrl) {
      throw new AppError(
        'PROVIDER_NOT_CONFIGURED',
        'Sumber streaming untuk lagu katalog ini belum tersedia. Anda dapat memutar file audio lokal (MP3, WAV, FLAC, M4A, OGG) kapan saja.',
        503,
      );
    }

    const safeBase = validateSafeHttpUrl(this.baseUrl, this.urlOptions);
    if (!safeBase) {
      throw new AppError(
        'PROVIDER_UNAVAILABLE',
        'Configured PLAYBACK_PROVIDER_URL is invalid or points to a disallowed host.',
        503,
      );
    }

    const targetUrl = this.buildTargetUrl(action, trackId, quality);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);

    let response: Response;
    try {
      response = await this.fetchImpl(targetUrl, {
        method: action === 'refresh' ? 'POST' : 'GET',
        headers: this.buildHeaders(),
        body: action === 'refresh' ? JSON.stringify({ trackId, quality }) : undefined,
        signal: controller.signal,
        redirect: 'manual',
      });
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        throw new AppError(
          'PROVIDER_TIMEOUT',
          'Authorized playback provider timed out while resolving the stream.',
          504,
        );
      }
      throw new AppError(
        'PROVIDER_UNAVAILABLE',
        'Unable to reach the configured authorized playback provider.',
        502,
      );
    } finally {
      clearTimeout(timer);
    }

    if (response.status === 404) {
      throw new AppError(
        'STREAM_NOT_FOUND',
        'No authorized audio stream was found for the requested track.',
        404,
      );
    }

    if (response.status >= 300 && response.status < 400) {
      throw new AppError(
        'INVALID_STREAM_RESPONSE',
        'Authorized playback provider returned an unexpected redirect response.',
        502,
      );
    }

    if (!response.ok) {
      throw new AppError(
        'PROVIDER_UNAVAILABLE',
        `Authorized playback provider responded with status ${response.status}.`,
        502,
      );
    }

    let rawJson: unknown;
    try {
      rawJson = await response.json();
    } catch {
      throw new AppError(
        'INVALID_STREAM_RESPONSE',
        'Authorized playback provider returned invalid JSON.',
        502,
      );
    }

    const wrapped = wrappedUpstreamSchema.safeParse(rawJson);
    const direct = wrapped.success ? wrapped.data.data : undefined;
    const payloadResult = direct
      ? { success: true as const, data: direct }
      : upstreamStreamPayloadSchema.safeParse(rawJson);

    if (!payloadResult.success) {
      throw new AppError(
        'INVALID_STREAM_RESPONSE',
        'Authorized playback provider response did not include a valid streamUrl payload.',
        502,
      );
    }

    const payload = payloadResult.data;
    const expiresAt = parseExpiryToIso(payload.expiresAt);
    const validation = this.validateStream(payload.streamUrl, payload.mimeType, expiresAt);

    // Note: expired streams return validated data when caller handles auto-refresh,
    // or throw STREAM_EXPIRED inside the validation layer when enforced.
    if (!validation.valid) {
      if (validation.expired && validation.normalizedUrl && validation.mimeType) {
        return {
          trackId,
          streamUrl: validation.normalizedUrl,
          mimeType: validation.mimeType,
          expiresAt,
          provider: payload.provider || this.providerName,
          durationSeconds: payload.durationSeconds,
          bitrate: payload.bitrate,
          corsEnabled: Boolean(payload.corsEnabled),
          canRefresh: payload.canRefresh ?? true,
        };
      }

      const status = validation.reason === 'UNSUPPORTED_MIME_TYPE' || validation.reason === 'UNSAFE_STREAM_URL' ? 502 : 502;
      throw new AppError(
        validation.reason || 'INVALID_STREAM_RESPONSE',
        validation.message || 'Resolved stream failed validation.',
        status,
      );
    }

    if (isStreamExpired(expiresAt)) {
      throw new AppError('STREAM_EXPIRED', 'Resolved audio stream has already expired.', 410);
    }

    return {
      trackId,
      streamUrl: validation.normalizedUrl!,
      mimeType: validation.mimeType!,
      expiresAt,
      provider: payload.provider || this.providerName,
      durationSeconds: payload.durationSeconds,
      bitrate: payload.bitrate,
      corsEnabled: Boolean(payload.corsEnabled),
      canRefresh: payload.canRefresh ?? true,
    };
  }
}
