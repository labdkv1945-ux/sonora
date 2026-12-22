import type { AudioQuality, StreamResolution } from '../../types/music';

export interface PlaybackApiSuccess<T> {
  success: true;
  data: T;
}

export interface PlaybackApiError {
  success: false;
  error: {
    code: string;
    message: string;
  };
}

export type PlaybackApiResponse<T> = PlaybackApiSuccess<T> | PlaybackApiError;

export interface ResolvedTrackPayload {
  trackId: string;
  streamUrl: string;
  mimeType: string;
  expiresAt: string | null;
  provider: string;
  durationSeconds?: number;
  bitrate?: number;
  corsEnabled?: boolean;
  canRefresh?: boolean;
}

export interface PlaybackProviderStatus {
  name: string;
  type: 'authorized';
  configured: boolean;
  supportsRefresh: boolean;
  requiresApiKey: boolean;
  hasApiKey: boolean;
  supportedMimeTypes: string[];
  message: string;
}

export interface HandledPlaybackError {
  code: string;
  message: string;
  canRetry: boolean;
  shouldRefresh: boolean;
  reason: StreamResolution['reason'];
}

function getApiBase(): string {
  const configured = import.meta.env.VITE_PLAYBACK_API_URL as string | undefined;
  if (configured && typeof configured === 'string') {
    return configured.trim().replace(/\/+$/, '');
  }
  return '';
}

function mapCodeToReason(code?: string): StreamResolution['reason'] {
  switch (code) {
    case 'PROVIDER_NOT_CONFIGURED':
      return 'resolver_not_configured';
    case 'INVALID_TRACK_ID':
    case 'VALIDATION_ERROR':
      return 'invalid_id';
    case 'STREAM_NOT_FOUND':
      return 'unavailable';
    case 'NETWORK_ERROR':
      return 'network_error';
    default:
      return 'upstream_error';
  }
}

function toStreamResolution(payload: ResolvedTrackPayload): StreamResolution {
  const expiresMs = payload.expiresAt ? Date.parse(payload.expiresAt) : undefined;
  return {
    available: true,
    streamUrl: payload.streamUrl,
    mimeType: payload.mimeType,
    expiresAt: expiresMs && Number.isFinite(expiresMs) ? expiresMs : undefined,
    durationSeconds: payload.durationSeconds,
    bitrate: payload.bitrate,
    provider: payload.provider,
    corsEnabled: Boolean(payload.corsEnabled),
  };
}

export function handlePlaybackError(error: unknown): HandledPlaybackError {
  if (error && typeof error === 'object' && 'code' in error && 'message' in error) {
    const errObj = error as { code?: unknown; message?: unknown };
    const code = typeof errObj.code === 'string' ? errObj.code : 'UNKNOWN_ERROR';
    const message =
      typeof errObj.message === 'string' && errObj.message.trim()
        ? errObj.message
        : 'Unable to play this track.';
    return {
      code,
      message,
      canRetry: code !== 'INVALID_TRACK_ID',
      shouldRefresh: code === 'STREAM_EXPIRED',
      reason: mapCodeToReason(code),
    };
  }

  if (error instanceof Error) {
    const isNetwork = error.name === 'TypeError' || /failed to fetch|network/i.test(error.message);
    return {
      code: isNetwork ? 'NETWORK_ERROR' : 'PLAYBACK_ERROR',
      message: isNetwork
        ? 'Unable to reach the playback resolver server.'
        : error.message || 'Unable to start audio playback.',
      canRetry: true,
      shouldRefresh: false,
      reason: isNetwork ? 'network_error' : 'upstream_error',
    };
  }

  return {
    code: 'PLAYBACK_ERROR',
    message: 'Unable to resolve an authorized audio stream.',
    canRetry: true,
    shouldRefresh: false,
    reason: 'upstream_error',
  };
}

async function parseJsonSafe<T>(res: Response): Promise<PlaybackApiResponse<T> | null> {
  try {
    return (await res.json()) as PlaybackApiResponse<T>;
  } catch {
    return null;
  }
}

export async function resolveTrack(
  trackId: string,
  quality: AudioQuality = 'auto',
): Promise<StreamResolution> {
  const base = getApiBase();
  const url = `${base}/api/playback/resolve/${encodeURIComponent(trackId)}?quality=${encodeURIComponent(quality)}`;

  try {
    const res = await fetch(url, {
      method: 'GET',
      headers: { Accept: 'application/json' },
    });
    const json = await parseJsonSafe<ResolvedTrackPayload>(res);

    if (res.ok && json && json.success && json.data?.streamUrl) {
      return toStreamResolution(json.data);
    }

    const handled = handlePlaybackError(
      json && !json.success
        ? json.error
        : { code: `HTTP_${res.status}`, message: 'Unable to resolve audio stream.' },
    );

    return {
      available: false,
      provider: 'authorized',
      reason: handled.reason,
      message: handled.message,
    };
  } catch (err) {
    const handled = handlePlaybackError(err);
    return {
      available: false,
      provider: 'authorized',
      reason: handled.reason,
      message: handled.message,
    };
  }
}

export async function refreshStream(
  trackId: string,
  quality: AudioQuality = 'auto',
): Promise<StreamResolution> {
  const base = getApiBase();
  const url = `${base}/api/playback/refresh`;

  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ trackId, quality }),
    });
    const json = await parseJsonSafe<ResolvedTrackPayload>(res);

    if (res.ok && json && json.success && json.data?.streamUrl) {
      return toStreamResolution(json.data);
    }

    const handled = handlePlaybackError(
      json && !json.success
        ? json.error
        : { code: `HTTP_${res.status}`, message: 'Unable to refresh audio stream.' },
    );

    return {
      available: false,
      provider: 'authorized',
      reason: handled.reason,
      message: handled.message,
    };
  } catch (err) {
    const handled = handlePlaybackError(err);
    return {
      available: false,
      provider: 'authorized',
      reason: handled.reason,
      message: handled.message,
    };
  }
}

export async function getProviderStatus(): Promise<PlaybackProviderStatus> {
  const base = getApiBase();
  const res = await fetch(`${base}/api/playback/provider`, {
    method: 'GET',
    headers: { Accept: 'application/json' },
  });
  const json = await parseJsonSafe<PlaybackProviderStatus>(res);
  if (!res.ok || !json || !json.success || !json.data) {
    throw new Error(
      json && !json.success ? json.error.message : 'Unable to fetch playback provider status.',
    );
  }
  return json.data;
}
