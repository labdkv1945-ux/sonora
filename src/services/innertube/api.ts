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

const clientCache = new Map<string, { data: unknown; expiresAt: number }>();

async function cachedGet<T>(url: string, ttlMs = 120_000): Promise<T> {
  const hit = clientCache.get(url);
  if (hit && hit.expiresAt > Date.now()) {
    return hit.data as T;
  }
  const res = await fetch(url);
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error((body as { error?: string }).error || `Request failed (${res.status})`);
  }
  clientCache.set(url, { data: body, expiresAt: Date.now() + ttlMs });
  return body as T;
}

export function clearClientApiCache(): void {
  clientCache.clear();
}

export async function fetchApiStatus(): Promise<ApiStatusResponse> {
  return cachedGet<ApiStatusResponse>('/api/status', 30_000);
}

export async function fetchHomeFeed(): Promise<{ sections: HomeSection[]; cached: boolean }> {
  return cachedGet<{ sections: HomeSection[]; cached: boolean }>('/api/innertube/home', 5 * 60_000);
}

export async function fetchExploreFeed(): Promise<{ sections: HomeSection[]; moods: MoodCategory[]; cached: boolean }> {
  return cachedGet<{ sections: HomeSection[]; moods: MoodCategory[]; cached: boolean }>('/api/innertube/explore', 10 * 60_000);
}

export async function searchInnerTube(
  query: string,
  filter: SearchFilter = 'all',
  continuation?: string,
): Promise<SearchResponse> {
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
  return cachedGet<ArtistDetail>(`/api/innertube/artist/${encodeURIComponent(id)}`, 10 * 60_000);
}

export async function fetchAlbumDetail(id: string): Promise<AlbumDetail> {
  return cachedGet<AlbumDetail>(`/api/innertube/album/${encodeURIComponent(id)}`, 10 * 60_000);
}

export async function fetchPlaylistDetail(id: string): Promise<PlaylistDetail> {
  return cachedGet<PlaylistDetail>(`/api/innertube/playlist/${encodeURIComponent(id)}`, 5 * 60_000);
}

export async function fetchNextTracks(videoId: string): Promise<Track[]> {
  try {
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
