import type { HistoryEntry, Track } from '../types/music';
import { formatArtists } from './format';

export interface DailyPoint {
  date: string;
  label: string;
  minutes: number;
  plays: number;
}

export interface RankedItem {
  id: string;
  name: string;
  subtitle?: string;
  plays: number;
  minutes: number;
  thumbnail?: string;
}

export interface ListeningStats {
  totalSeconds: number;
  totalPlays: number;
  uniqueTracks: number;
  uniqueArtists: number;
  daily: DailyPoint[];
  weeklyMinutes: number;
  monthlyMinutes: number;
  topSongs: RankedItem[];
  topArtists: RankedItem[];
  topAlbums: RankedItem[];
  genres: Array<{ name: string; plays: number }>;
}

function dayKey(ts: number): string {
  const d = new Date(ts);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function computeListeningStats(history: HistoryEntry[], now: number = Date.now(), days: number = 14): ListeningStats {
  const totalSeconds = history.reduce((sum, h) => sum + Math.max(0, h.listenedSeconds || 0), 0);
  const totalPlays = history.length;

  const trackMap = new Map<string, { track: Track; plays: number; seconds: number }>();
  const artistMap = new Map<string, { name: string; plays: number; seconds: number; thumbnail?: string }>();
  const albumMap = new Map<string, { id: string; name: string; artist: string; plays: number; seconds: number; thumbnail?: string }>();
  const genreMap = new Map<string, number>();
  const dailyMap = new Map<string, { seconds: number; plays: number }>();

  const weekCutoff = now - 7 * 86400_000;
  const monthCutoff = now - 30 * 86400_000;
  let weeklySeconds = 0;
  let monthlySeconds = 0;

  for (const entry of history) {
    const secs = Math.max(0, entry.listenedSeconds || 0);
    if (entry.playedAt >= weekCutoff) weeklySeconds += secs;
    if (entry.playedAt >= monthCutoff) monthlySeconds += secs;

    const dk = dayKey(entry.playedAt);
    const dPrev = dailyMap.get(dk) ?? { seconds: 0, plays: 0 };
    dPrev.seconds += secs;
    dPrev.plays += 1;
    dailyMap.set(dk, dPrev);

    const tPrev = trackMap.get(entry.track.id) ?? { track: entry.track, plays: 0, seconds: 0 };
    tPrev.plays += 1;
    tPrev.seconds += secs;
    trackMap.set(entry.track.id, tPrev);

    const primaryArtists = entry.track.artists.length > 0 ? entry.track.artists : [{ name: 'Unknown artist' }];
    for (const artist of primaryArtists) {
      const key = artist.id || artist.name.toLowerCase();
      const aPrev = artistMap.get(key) ?? { name: artist.name, plays: 0, seconds: 0, thumbnail: entry.track.thumbnail };
      aPrev.plays += 1;
      aPrev.seconds += secs;
      artistMap.set(key, aPrev);
    }

    if (entry.track.album?.name) {
      const aKey = entry.track.album.id || `${entry.track.album.name.toLowerCase()}-${formatArtists(entry.track.artists).toLowerCase()}`;
      const alPrev = albumMap.get(aKey) ?? {
        id: entry.track.album.id || aKey,
        name: entry.track.album.name,
        artist: formatArtists(entry.track.artists),
        plays: 0,
        seconds: 0,
        thumbnail: entry.track.thumbnail,
      };
      alPrev.plays += 1;
      alPrev.seconds += secs;
      albumMap.set(aKey, alPrev);
    }

    if (entry.track.genre) {
      const g = entry.track.genre.trim();
      if (g) genreMap.set(g, (genreMap.get(g) ?? 0) + 1);
    }
  }

  const daily: DailyPoint[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const ts = now - i * 86400_000;
    const dk = dayKey(ts);
    const bucket = dailyMap.get(dk);
    const d = new Date(ts);
    daily.push({
      date: dk,
      label: d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
      minutes: Number(((bucket?.seconds ?? 0) / 60).toFixed(1)),
      plays: bucket?.plays ?? 0,
    });
  }

  const topSongs: RankedItem[] = Array.from(trackMap.values())
    .sort((a, b) => b.plays - a.plays || b.seconds - a.seconds)
    .slice(0, 10)
    .map((x) => ({
      id: x.track.id,
      name: x.track.title,
      subtitle: formatArtists(x.track.artists),
      plays: x.plays,
      minutes: Number((x.seconds / 60).toFixed(1)),
      thumbnail: x.track.thumbnail,
    }));

  const topArtists: RankedItem[] = Array.from(artistMap.entries())
    .sort((a, b) => b[1].plays - a[1].plays || b[1].seconds - a[1].seconds)
    .slice(0, 8)
    .map(([id, x]) => ({
      id,
      name: x.name,
      plays: x.plays,
      minutes: Number((x.seconds / 60).toFixed(1)),
      thumbnail: x.thumbnail,
    }));

  const topAlbums: RankedItem[] = Array.from(albumMap.values())
    .sort((a, b) => b.plays - a.plays || b.seconds - a.seconds)
    .slice(0, 8)
    .map((x) => ({
      id: x.id,
      name: x.name,
      subtitle: x.artist,
      plays: x.plays,
      minutes: Number((x.seconds / 60).toFixed(1)),
      thumbnail: x.thumbnail,
    }));

  const genres = Array.from(genreMap.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([name, plays]) => ({ name, plays }));

  return {
    totalSeconds,
    totalPlays,
    uniqueTracks: trackMap.size,
    uniqueArtists: artistMap.size,
    daily,
    weeklyMinutes: Math.round(weeklySeconds / 60),
    monthlyMinutes: Math.round(monthlySeconds / 60),
    topSongs,
    topArtists,
    topAlbums,
    genres,
  };
}
