import {
  extractMoodCategories,
  extractSectionsFromBrowse,
  parseAlbumDetail,
  parseArtistDetail,
  parseNextQueue,
  parsePlaylistDetail,
  parseSearchResponse,
  parseSearchSuggestions,
} from '../../src/services/innertube/parser.ts';
import type {
  AlbumDetail,
  ArtistDetail,
  HomeSection,
  MoodCategory,
  PlaylistDetail,
  SearchFilter,
  SearchResponse,
  Track,
} from '../../src/types/music.ts';
import { serverConfig } from '../config/env.ts';
import { fetchWithTimeout } from '../middleware/security.ts';
import { MemoryCache } from './cache.ts';

const INNERTUBE_BASE = 'https://music.youtube.com/youtubei/v1';

const FILTER_PARAMS: Record<SearchFilter, string | undefined> = {
  all: undefined,
  songs: 'EgWKAQIIAWoKEAkQBRAKEAMQBA%3D%3D',
  videos: 'EgWKAQIQAWoKEAkQChAFEAMQBA%3D%3D',
  albums: 'EgWKAQIYAWoKEAkQChAFEAMQBA%3D%3D',
  artists: 'EgWKAQIgAWoKEAkQChAFEAMQBA%3D%3D',
  playlists: 'EgeKAQQoAEABagoQAxAEEAkQChAF',
};

const cache = new MemoryCache(240);

function buildClientContext() {
  return {
    client: {
      clientName: 'WEB_REMIX',
      clientVersion: '1.20250219.01.00',
      hl: serverConfig.innertubeLanguage,
      gl: serverConfig.innertubeRegion,
    },
    user: {
      lockedSafetyMode: false,
    },
  };
}

async function innertubePost(endpoint: string, body: Record<string, unknown>, retries = 1): Promise<unknown> {
  const url = `${INNERTUBE_BASE}/${endpoint}?prettyPrint=false`;
  let lastError: Error | null = null;

  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const res = await fetchWithTimeout(
        url,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Origin': 'https://music.youtube.com',
            'Referer': 'https://music.youtube.com/',
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
            'X-YouTube-Client-Name': '67',
            'X-YouTube-Client-Version': '1.20250219.01.00',
          },
          body: JSON.stringify({
            context: buildClientContext(),
            ...body,
          }),
        },
        9000,
      );

      if (res.status === 429) {
        lastError = new Error('YouTube Music rate limit reached. Please try again shortly.');
        if (attempt < retries) {
          await new Promise((r) => setTimeout(r, 600 * (attempt + 1)));
          continue;
        }
        throw lastError;
      }

      if (!res.ok) {
        throw new Error(`InnerTube upstream returned HTTP ${res.status}`);
      }

      return await res.json();
    } catch (err) {
      lastError = err instanceof Error ? err : new Error('Upstream request failed');
      if (attempt < retries) {
        await new Promise((r) => setTimeout(r, 350 * (attempt + 1)));
        continue;
      }
    }
  }

  throw lastError ?? new Error('Unable to reach YouTube Music InnerTube');
}

export async function getHomeFeed(): Promise<{ sections: HomeSection[]; cached: boolean }> {
  const key = `home:${serverConfig.innertubeRegion}:${serverConfig.innertubeLanguage}`;
  const hit = cache.get<HomeSection[]>(key);
  if (hit) return { sections: hit, cached: true };

  const data = await innertubePost('browse', { browseId: 'FEmusic_home' });
  const sections = extractSectionsFromBrowse(data);
  if (sections.length > 0) {
    cache.set(key, sections, 10 * 60_000);
  }
  return { sections, cached: false };
}

export async function getExploreFeed(): Promise<{ sections: HomeSection[]; moods: MoodCategory[]; cached: boolean }> {
  const key = `explore:${serverConfig.innertubeRegion}:${serverConfig.innertubeLanguage}`;
  const hit = cache.get<{ sections: HomeSection[]; moods: MoodCategory[] }>(key);
  if (hit) return { ...hit, cached: true };

  const [exploreData, moodData] = await Promise.allSettled([
    innertubePost('browse', { browseId: 'FEmusic_explore' }),
    innertubePost('browse', { browseId: 'FEmusic_moods_and_genres' }),
  ]);

  const sections = exploreData.status === 'fulfilled' ? extractSectionsFromBrowse(exploreData.value) : [];
  const moods = moodData.status === 'fulfilled' ? extractMoodCategories(moodData.value) : [];

  if (sections.length === 0 && moods.length === 0) {
    const reason = exploreData.status === 'rejected' ? exploreData.reason : 'Empty explore response';
    throw reason instanceof Error ? reason : new Error('Unable to load Explore feed');
  }

  const payload = { sections, moods };
  cache.set(key, payload, 15 * 60_000);
  return { ...payload, cached: false };
}

export async function searchMusic(
  query: string,
  filter: SearchFilter = 'all',
  continuation?: string,
): Promise<SearchResponse> {
  const normalizedQuery = query.trim();
  const key = `search:${filter}:${normalizedQuery.toLowerCase()}:${continuation || ''}`;
  const hit = cache.get<SearchResponse>(key);
  if (hit) return hit;

  const payload: Record<string, unknown> = continuation
    ? { continuation }
    : { query: normalizedQuery, ...(FILTER_PARAMS[filter] ? { params: decodeURIComponent(FILTER_PARAMS[filter]!) } : {}) };

  const data = await innertubePost('search', payload);
  const parsed = parseSearchResponse(data, filter);

  const response: SearchResponse = {
    query: normalizedQuery,
    filter,
    items: parsed.items,
    continuation: parsed.continuation,
    source: 'innertube',
  };

  cache.set(key, response, 5 * 60_000);
  return response;
}

export async function getSuggestions(query: string): Promise<string[]> {
  const q = query.trim();
  if (!q) return [];
  const key = `suggest:${q.toLowerCase()}`;
  const hit = cache.get<string[]>(key);
  if (hit) return hit;

  const data = await innertubePost('music/get_search_suggestions', { input: q }, 0);
  const list = parseSearchSuggestions(data);
  cache.set(key, list, 5 * 60_000);
  return list;
}

export async function getArtist(browseId: string): Promise<ArtistDetail> {
  const key = `artist:${browseId}`;
  const hit = cache.get<ArtistDetail>(key);
  if (hit) return hit;

  const data = await innertubePost('browse', { browseId });
  const detail = parseArtistDetail(data, browseId);
  if (!detail) throw new Error('Artist metadata could not be parsed');
  cache.set(key, detail, 15 * 60_000);
  return detail;
}

export async function getAlbum(browseId: string): Promise<AlbumDetail> {
  const key = `album:${browseId}`;
  const hit = cache.get<AlbumDetail>(key);
  if (hit) return hit;

  const data = await innertubePost('browse', { browseId });
  const detail = parseAlbumDetail(data, browseId);
  if (!detail) throw new Error('Album metadata could not be parsed');
  cache.set(key, detail, 15 * 60_000);
  return detail;
}

export async function getPlaylist(browseId: string): Promise<PlaylistDetail> {
  const normalized = browseId.startsWith('VL') ? browseId : `VL${browseId}`;
  const key = `playlist:${normalized}`;
  const hit = cache.get<PlaylistDetail>(key);
  if (hit) return hit;

  const data = await innertubePost('browse', { browseId: normalized });
  const detail = parsePlaylistDetail(data, normalized);
  if (!detail) throw new Error('Playlist metadata could not be parsed');
  cache.set(key, detail, 10 * 60_000);
  return detail;
}

export async function getNextTracks(videoId: string): Promise<Track[]> {
  const key = `next:${videoId}`;
  const hit = cache.get<Track[]>(key);
  if (hit) return hit;

  const data = await innertubePost('next', { videoId, isAudioOnly: true });
  const tracks = parseNextQueue(data);
  cache.set(key, tracks, 10 * 60_000);
  return tracks;
}
