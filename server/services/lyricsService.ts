import { parseLrc } from '../../src/services/lyrics/lrcParser.ts';
import type { LyricsResult } from '../../src/types/music.ts';
import { serverConfig } from '../config/env.ts';
import { fetchWithTimeout } from '../middleware/security.ts';
import { MemoryCache } from './cache.ts';

const cache = new MemoryCache(160);

interface LrcLibRecord {
  trackName?: string;
  artistName?: string;
  plainLyrics?: string | null;
  syncedLyrics?: string | null;
  instrumental?: boolean;
}

export async function fetchLyrics(params: {
  title: string;
  artist: string;
  album?: string;
  durationSeconds?: number;
}): Promise<LyricsResult> {
  const title = params.title.trim();
  const artist = params.artist.trim();
  const key = `lyrics:${artist.toLowerCase()}:${title.toLowerCase()}`;
  const hit = cache.get<LyricsResult>(key);
  if (hit) return hit;

  const base = serverConfig.lyricsApiUrl;

  try {
    // 1. Try exact match
    const qs = new URLSearchParams({ track_name: title, artist_name: artist });
    if (params.album) qs.set('album_name', params.album);
    if (params.durationSeconds && params.durationSeconds > 0) {
      qs.set('duration', String(Math.round(params.durationSeconds)));
    }

    let record: LrcLibRecord | null = null;
    const exactRes = await fetchWithTimeout(`${base}/api/get?${qs.toString()}`, {
      headers: { 'User-Agent': 'SONORA-PRO/1.0' },
    }, 7000);

    if (exactRes.ok) {
      record = (await exactRes.json()) as LrcLibRecord;
    } else {
      // 2. Fallback to search
      const searchQs = new URLSearchParams({ q: `${artist} ${title}` });
      const searchRes = await fetchWithTimeout(`${base}/api/search?${searchQs.toString()}`, {
        headers: { 'User-Agent': 'SONORA-PRO/1.0' },
      }, 7000);
      if (searchRes.ok) {
        const list = (await searchRes.json()) as LrcLibRecord[];
        if (Array.isArray(list) && list.length > 0) {
          record = list.find((r) => Boolean(r.syncedLyrics)) || list[0];
        }
      }
    }

    if (!record || (!record.plainLyrics && !record.syncedLyrics && !record.instrumental)) {
      const miss: LyricsResult = {
        found: false,
        lines: [],
        message: 'Lyrics are not available for this track.',
      };
      cache.set(key, miss, 10 * 60_000);
      return miss;
    }

    const synced = typeof record.syncedLyrics === 'string' ? record.syncedLyrics : undefined;
    const plain = typeof record.plainLyrics === 'string' ? record.plainLyrics : undefined;
    const result: LyricsResult = {
      found: true,
      source: 'LRCLIB',
      trackName: record.trackName,
      artistName: record.artistName,
      plainLyrics: plain,
      syncedLyrics: synced,
      lines: parseLrc(synced),
      instrumental: Boolean(record.instrumental),
    };
    cache.set(key, result, 60 * 60_000);
    return result;
  } catch {
    return {
      found: false,
      lines: [],
      message: 'Lyrics provider could not be reached right now.',
    };
  }
}
