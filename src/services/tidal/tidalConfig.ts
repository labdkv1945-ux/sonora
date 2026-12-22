/**
 * Official TIDAL Developer Platform configuration.
 * Docs: https://developer.tidal.com/documentation
 *
 * Strictly separated from generic playback resolvers:
 * - OAuth 2.0 with PKCE (S256) -> tidalOAuth.ts
 * - JSON:API Catalog Metadata -> tidalMetadata.ts
 * - Official Player SDK Adapter -> tidalPlayback.ts
 */
export const TIDAL_CONFIG = {
  authorizeUrl: 'https://login.tidal.com/authorize',
  tokenUrl: 'https://auth.tidal.com/v1/oauth2/token',
  apiBaseUrl: 'https://openapi.tidal.com/v2',
  acceptHeader: 'application/vnd.tidal.v1+json',
  defaultScopes: ['user.read', 'collection.read', 'playlists.read', 'entitlements.read'] as const,
} as const;

export interface TidalPublicConfig {
  enabled: boolean;
  clientId: string;
  redirectUri: string;
  configured: boolean;
}

export interface TidalIntegrationStatus {
  enabled: boolean;
  configured: boolean;
  sdkConnected: boolean;
  flacVerified: false;
  message: string;
}

export function readTidalConfig(): TidalPublicConfig {
  const enabled = String(import.meta.env.VITE_TIDAL_ENABLED || 'false').trim().toLowerCase() === 'true';
  const clientId = String(import.meta.env.VITE_TIDAL_CLIENT_ID || '').trim();
  const fallbackRedirect =
    typeof window !== 'undefined' ? `${window.location.origin}/settings` : '';
  const redirectUri = String(import.meta.env.VITE_TIDAL_REDIRECT_URI || fallbackRedirect).trim();
  return {
    enabled,
    clientId,
    redirectUri,
    configured: Boolean(enabled && clientId && redirectUri),
  };
}

export function getTidalIntegrationStatus(): TidalIntegrationStatus {
  const cfg = readTidalConfig();
  if (!cfg.enabled) {
    return {
      enabled: false,
      configured: false,
      sdkConnected: false,
      flacVerified: false,
      message:
        'Dinonaktifkan secara default karena TIDAL OAuth belum mendukung wilayah Indonesia. Aplikasi tetap berjalan penuh tanpa login TIDAL.',
    };
  }
  return {
    enabled: true,
    configured: cfg.configured,
    sdkConnected: false,
    flacVerified: false,
    message: cfg.configured
      ? 'Client ID TIDAL tersedia. Sambungkan @tidal-music/auth dan @tidal-music/player resmi untuk autentikasi dan pemutaran.'
      : 'Integrasi TIDAL resmi belum dikonfigurasi (opsional). Aplikasi tetap berjalan normal tanpa kredensial TIDAL.',
  };
}
