import type {
  AlbumDetail,
  ApiStatusResponse,
  ArtistDetail,
  HomeSection,
  LyricsResult,
  MoodCategory,
  PlaylistDetail,
  SearchFilter,
  SearchResponse,
  Track,
} from '../../types/music';
import { parseLrc } from '../lyrics/lrcParser';
import {
  extractMoodCategories,
  extractSectionsFromBrowse,
  parseAlbumDetail,
  parseArtistDetail,
  parseNextQueue,
  parsePlaylistDetail,
  parseSearchResponse,
} from './parser';

export const DEFAULT_INNERTUBE_API_URL = 'https://innertube-api-production.up.railway.app/api';

const clientCache = new Map<string, { data: unknown; expiresAt: number }>();

export function getInnerTubeApiUrl(): string {
  const raw = import.meta.env.VITE_INNERTUBE_API_URL as string | undefined;
  if (typeof raw === 'string' && raw.trim()) {
    const clean = raw.trim().replace(/\/+$/, '');
    if (clean.toLowerCase() === 'local') return '';
    return clean;
  }
  return DEFAULT_INNERTUBE_API_URL;
}

function getExternalInnerTubeBase(): string {
  return getInnerTubeApiUrl();
}

function unwrapInnerTubePayload(body: unknown): Record<string, unknown> {
  if (!body || typeof body !== 'object') return {};
  const rec = body as Record<string, unknown>;
  if (rec.data && typeof rec.data === 'object') return rec.data as Record<string, unknown>;
  if (rec.raw_data && typeof rec.raw_data === 'object') return rec.raw_data as Record<string, unknown>;
  return rec;
}

async function cachedGet<T>(url: string, ttlMs = 120_000): Promise<T> {
  const hit = clientCache.get(url);
  if (hit && hit.expiresAt > Date.now()) {
    return hit.data as T;
  }
  const res = await fetch(url);
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error((body as { error?: string; detail?: string }).error || (body as { detail?: string }).detail || `Request failed (${res.status})`);
  }
  clientCache.set(url, { data: body, expiresAt: Date.now() + ttlMs });
  return body as T;
}

export function clearClientApiCache(): void {
  clientCache.clear();
}

export async function fetchApiStatus(): Promise<ApiStatusResponse> {
  const ext = getExternalInnerTubeBase();
  try {
    const status = await cachedGet<ApiStatusResponse>('/api/status', 30_000);
    return ext ? { ...status, innertubeConfigured: true } : status;
  } catch {
    if (ext) {
      return {
        innertubeConfigured: true,
        innertubeRegion: 'ID',
        innertubeLanguage: 'id',
        playbackResolverConfigured: false,
        lyricsApiUrl: 'https://lrclib.net',
        allowedAudioHostsCount: 0,
      };
    }
    throw new Error('Could not read backend status.');
  }
}

export async function fetchHomeFeed(): Promise<{ sections: HomeSection[]; cached: boolean }> {
  const ext = getExternalInnerTubeBase();
  if (ext) {
    const body = await cachedGet<unknown>(`${ext}/music/home`, 5 * 60_000);
    const sections = extractSectionsFromBrowse(unwrapInnerTubePayload(body));
    return { sections, cached: false };
  }
  return cachedGet<{ sections: HomeSection[]; cached: boolean }>('/api/innertube/home', 5 * 60_000);
}

export async function fetchExploreFeed(): Promise<{ sections: HomeSection[]; moods: MoodCategory[]; cached: boolean }> {
  const ext = getExternalInnerTubeBase();
  if (ext) {
    const body = await cachedGet<unknown>(`${ext}/browse/FEmusic_explore`, 10 * 60_000);
    const raw = unwrapInnerTubePayload(body);
    return {
      sections: extractSectionsFromBrowse(raw),
      moods: extractMoodCategories(raw),
      cached: false,
    };
  }
  return cachedGet<{ sections: HomeSection[]; moods: MoodCategory[]; cached: boolean }>('/api/innertube/explore', 10 * 60_000);
}

export async function searchInnerTube(
  query: string,
  filter: SearchFilter = 'all',
  continuation?: string,
): Promise<SearchResponse> {
  const ext = getExternalInnerTubeBase();
  if (ext && !continuation) {
    const qs = new URLSearchParams({ query, limit: '25' });
    const body = await cachedGet<unknown>(`${ext}/music/search?${qs.toString()}`, 3 * 60_000);
    const parsed = parseSearchResponse(unwrapInnerTubePayload(body), filter);
    return {
      query,
      filter,
      items: parsed.items,
      continuation: parsed.continuation,
      source: 'innertube',
    };
  }
  const qs = new URLSearchParams({ q: query, filter });
  if (continuation) qs.set('continuation', continuation);
  return cachedGet<SearchResponse>(`/api/innertube/search?${qs.toString()}`, 3 * 60_000);
}

export async function fetchSuggestions(query: string): Promise<string[]> {
  if (!query.trim()) return [];
  try {
    const res = await cachedGet<{ suggestions: string[] }>(
      `/api/innertube/suggestions?q=${encodeURIComponent(query.trim())}`,
      3 * 60_000,
    );
    return Array.isArray(res.suggestions) ? res.suggestions : [];
  } catch {
    return [];
  }
}

export async function fetchArtistDetail(id: string): Promise<ArtistDetail> {
  const ext = getExternalInnerTubeBase();
  if (ext) {
    const body = await cachedGet<unknown>(`${ext}/music/artist/${encodeURIComponent(id)}`, 10 * 60_000);
    const parsed = parseArtistDetail(unwrapInnerTubePayload(body), id);
    if (!parsed) throw new Error('Artist details could not be parsed.');
    return parsed;
  }
  return cachedGet<ArtistDetail>(`/api/innertube/artist/${encodeURIComponent(id)}`, 10 * 60_000);
}

export async function fetchAlbumDetail(id: string): Promise<AlbumDetail> {
  const ext = getExternalInnerTubeBase();
  if (ext) {
    const body = await cachedGet<unknown>(`${ext}/music/album/${encodeURIComponent(id)}`, 10 * 60_000);
    const parsed = parseAlbumDetail(unwrapInnerTubePayload(body), id);
    if (!parsed) throw new Error('Album details could not be parsed.');
    return parsed;
  }
  return cachedGet<AlbumDetail>(`/api/innertube/album/${encodeURIComponent(id)}`, 10 * 60_000);
}

export async function fetchPlaylistDetail(id: string): Promise<PlaylistDetail> {
  const ext = getExternalInnerTubeBase();
  if (ext) {
    const body = await cachedGet<unknown>(`${ext}/music/playlist/${encodeURIComponent(id)}`, 5 * 60_000);
    const parsed = parsePlaylistDetail(unwrapInnerTubePayload(body), id);
    if (!parsed) throw new Error('Playlist details could not be parsed.');
    return parsed;
  }
  return cachedGet<PlaylistDetail>(`/api/innertube/playlist/${encodeURIComponent(id)}`, 5 * 60_000);
}

export async function fetchNextTracks(videoId: string): Promise<Track[]> {
  const ext = getExternalInnerTubeBase();
  try {
    if (ext) {
      const body = await cachedGet<unknown>(`${ext}/next/${encodeURIComponent(videoId)}`, 5 * 60_000);
      return parseNextQueue(unwrapInnerTubePayload(body));
    }
    const res = await cachedGet<{ tracks: Track[] }>(`/api/innertube/next/${encodeURIComponent(videoId)}`, 5 * 60_000);
    return Array.isArray(res.tracks) ? res.tracks : [];
  } catch {
    return [];
  }
}

export async function fetchTrackLyrics(track: Track): Promise<LyricsResult> {
  if (track.customLyrics) {
    const lines = parseLrc(track.customLyrics);
    return {
      found: true,
      source: 'User-provided',
      trackName: track.title,
      artistName: track.artists[0]?.name,
      syncedLyrics: lines.length > 0 ? track.customLyrics : undefined,
      plainLyrics: lines.length === 0 ? track.customLyrics : undefined,
      lines,
    };
  }
  const artist = track.artists[0]?.name || '';
  if (!artist || artist === 'Unknown artist' || track.isLocalFile) {
    return {
      found: false,
      lines: [],
      message: 'No lyrics found. You can paste your own LRC or plain lyrics below.',
    };
  }
  const qs = new URLSearchParams({ title: track.title, artist });
  if (track.album?.name) qs.set('album', track.album.name);
  if (track.durationSeconds) qs.set('duration', String(Math.round(track.durationSeconds)));
  try {
    return await cachedGet<LyricsResult>(`/api/lyrics?${qs.toString()}`, 30 * 60_000);
  } catch {
    return { found: false, lines: [], message: 'Could not reach lyrics service.' };
  }
}
