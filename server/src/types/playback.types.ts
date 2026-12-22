export const SUPPORTED_AUDIO_MIME_TYPES = [
  'audio/mpeg',
  'audio/mp3',
  'audio/mp4',
  'audio/m4a',
  'audio/x-m4a',
  'audio/aac',
  'audio/ogg',
  'audio/opus',
  'audio/webm',
  'audio/wav',
  'audio/x-wav',
  'audio/flac',
  'audio/x-flac',
  'application/vnd.apple.mpegurl',
  'application/x-mpegurl',
] as const;

export type AudioQualityLevel = 'auto' | 'high' | 'medium' | 'low';

export type PlaybackErrorCode =
  | 'INVALID_TRACK_ID'
  | 'PROVIDER_NOT_CONFIGURED'
  | 'PROVIDER_UNAVAILABLE'
  | 'PROVIDER_TIMEOUT'
  | 'INVALID_STREAM_RESPONSE'
  | 'UNSUPPORTED_MIME_TYPE'
  | 'UNSAFE_STREAM_URL'
  | 'STREAM_EXPIRED'
  | 'STREAM_NOT_FOUND'
  | 'REFRESH_NOT_SUPPORTED'
  | 'RATE_LIMITED'
  | 'VALIDATION_ERROR'
  | 'INTERNAL_ERROR';

export interface ResolvedStreamData {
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

export interface ProviderInfo {
  name: string;
  type: 'authorized';
  configured: boolean;
  supportsRefresh: boolean;
  requiresApiKey: boolean;
  hasApiKey: boolean;
  supportedMimeTypes: readonly string[];
  message: string;
}

export interface StreamValidationResult {
  valid: boolean;
  normalizedUrl?: string;
  mimeType?: string;
  expired?: boolean;
  reason?: PlaybackErrorCode;
  message?: string;
}

export interface ApiSuccessResponse<T> {
  success: true;
  data: T;
}

export interface ApiErrorResponse {
  success: false;
  error: {
    code: PlaybackErrorCode;
    message: string;
  };
}
