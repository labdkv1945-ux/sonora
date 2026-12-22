import type { ProviderInfo } from '../types/playback.types.ts';

/**
 * Official TIDAL Developer Platform integration reference.
 *
 * TIDAL is intentionally separated from the generic AuthorizedPlaybackProvider:
 * - Public catalog metadata uses https://openapi.tidal.com/v2 (JSON:API, application/vnd.tidal.v1+json).
 * - User authorization uses OAuth 2.0 Authorization Code + PKCE (S256) via https://login.tidal.com/authorize
 *   and https://auth.tidal.com/v1/oauth2/token.
 * - Protected audio playback must be executed through the official @tidal-music/player SDK
 *   (and @tidal-music/auth). Do not extract protected streams or bypass DRM.
 */
export const TIDAL_OFFICIAL_ENDPOINTS = {
  docs: 'https://developer.tidal.com/documentation',
  authorize: 'https://login.tidal.com/authorize',
  token: 'https://auth.tidal.com/v1/oauth2/token',
  apiBase: 'https://openapi.tidal.com/v2',
} as const;

export function getTidalIntegrationStatus(env: NodeJS.ProcessEnv = process.env): ProviderInfo {
  const enabled = (env.TIDAL_ENABLED || env.VITE_TIDAL_ENABLED || 'false').trim().toLowerCase() === 'true';
  const clientId = (env.TIDAL_CLIENT_ID || env.VITE_TIDAL_CLIENT_ID || '').trim();
  const hasClientSecret = Boolean((env.TIDAL_CLIENT_SECRET || '').trim());

  if (!enabled) {
    return {
      name: 'tidal-official-sdk',
      type: 'authorized',
      configured: false,
      supportsRefresh: false,
      requiresApiKey: true,
      hasApiKey: false,
      supportedMimeTypes: [],
      message:
        'TIDAL OAuth dinonaktifkan secara default karena pembatasan wilayah (Indonesia). Aplikasi tetap berjalan penuh tanpa login TIDAL.',
    };
  }

  const configured = Boolean(clientId);

  return {
    name: 'tidal-official-sdk',
    type: 'authorized',
    configured,
    supportsRefresh: configured,
    requiresApiKey: true,
    hasApiKey: hasClientSecret,
    supportedMimeTypes: [],
    message: configured
      ? 'Kredensial klien TIDAL terdeteksi. Pemutaran audio dan klaim kualitas lossless/FLAC memerlukan SDK resmi @tidal-music/auth dan @tidal-music/player yang aktif.'
      : 'Integrasi TIDAL resmi belum dikonfigurasi (opsional). Aplikasi berjalan normal tanpa kredensial TIDAL.',
  };
}
