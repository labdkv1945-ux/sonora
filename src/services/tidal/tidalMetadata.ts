import { TIDAL_CONFIG, readTidalConfig } from './tidalConfig';

export interface TidalCatalogTrack {
  id: string;
  title: string;
  duration?: string;
  isrc?: string;
  artists: string[];
  albumTitle?: string;
  artworkUrl?: string;
  source: 'tidal';
}

interface TidalJsonApiResource {
  id: string;
  type: string;
  attributes?: Record<string, unknown>;
}

interface TidalJsonApiResponse {
  data?: TidalJsonApiResource | TidalJsonApiResource[];
}

async function tidalApiGet(path: string, accessToken: string): Promise<TidalJsonApiResponse> {
  const cfg = readTidalConfig();
  if (!cfg.enabled) {
    throw new Error('TIDAL_DISABLED: TIDAL integration is disabled by default.');
  }
  if (!cfg.configured) {
    throw new Error('TIDAL_NOT_CONFIGURED: Official TIDAL credentials are not configured.');
  }
  if (!accessToken) {
    throw new Error('TIDAL_AUTH_REQUIRED: Valid OAuth 2.0 access token is required.');
  }

  const res = await fetch(`${TIDAL_CONFIG.apiBaseUrl}${path}`, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      Accept: TIDAL_CONFIG.acceptHeader,
    },
  });
  if (!res.ok) {
    throw new Error(`TIDAL metadata request failed (${res.status}).`);
  }
  return (await res.json()) as TidalJsonApiResponse;
}

/**
 * Fetches track metadata from TIDAL's official JSON:API v2 endpoint.
 * Does NOT fetch audio stream bytes or bypass playback restrictions.
 */
export async function fetchTidalTrackMetadata(
  trackId: string,
  accessToken: string,
  countryCode = 'ID',
): Promise<TidalCatalogTrack | null> {
  const safeId = encodeURIComponent(trackId.trim());
  const safeCountry = encodeURIComponent(countryCode.trim().toUpperCase());
  const json = await tidalApiGet(`/tracks/${safeId}?countryCode=${safeCountry}`, accessToken);
  const resource = Array.isArray(json.data) ? json.data[0] : json.data;
  if (!resource) return null;

  const attrs = resource.attributes ?? {};
  return {
    id: resource.id,
    title: typeof attrs.title === 'string' ? attrs.title : 'Unknown title',
    duration: typeof attrs.duration === 'string' ? attrs.duration : undefined,
    isrc: typeof attrs.isrc === 'string' ? attrs.isrc : undefined,
    artists: [],
    source: 'tidal',
  };
}
