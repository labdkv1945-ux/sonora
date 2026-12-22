import type { HistoryEntry, Track } from '../../types/music';

export interface ScoredTrack {
  track: Track;
  score: number;
  reason: string;
}

/**
 * Transparent local similarity recommendation scoring based solely on
 * user listening history, liked tracks, and followed artists.
 */
export function buildLocalRecommendations(
  candidates: Track[],
  likedTracks: Track[],
  history: HistoryEntry[],
  followedArtistNames: string[],
  limit = 12,
): ScoredTrack[] {
  const likedIds = new Set(likedTracks.map((t) => t.id));
  const artistWeight = new Map<string, number>();
  const genreWeight = new Map<string, number>();
  const recentIds = new Set(history.slice(0, 8).map((h) => h.track.id));
  const playCounts = new Map<string, number>();

  for (const name of followedArtistNames) {
    const k = name.toLowerCase();
    artistWeight.set(k, (artistWeight.get(k) ?? 0) + 5);
  }

  for (const track of likedTracks) {
    for (const a of track.artists) {
      const k = a.name.toLowerCase();
      artistWeight.set(k, (artistWeight.get(k) ?? 0) + 4);
    }
    if (track.genre) {
      const g = track.genre.toLowerCase();
      genreWeight.set(g, (genreWeight.get(g) ?? 0) + 3);
    }
  }

  for (const entry of history) {
    playCounts.set(entry.track.id, (playCounts.get(entry.track.id) ?? 0) + 1);
    for (const a of entry.track.artists) {
      const k = a.name.toLowerCase();
      artistWeight.set(k, (artistWeight.get(k) ?? 0) + (entry.completed ? 2 : 1));
    }
    if (entry.track.genre) {
      const g = entry.track.genre.toLowerCase();
      genreWeight.set(g, (genreWeight.get(g) ?? 0) + 1);
    }
  }

  const seen = new Set<string>();
  const scored: ScoredTrack[] = [];

  for (const track of candidates) {
    if (seen.has(track.id)) continue;
    seen.add(track.id);

    let score = 0;
    const reasons: string[] = [];

    let artistHit = 0;
    for (const a of track.artists) {
      const w = artistWeight.get(a.name.toLowerCase()) ?? 0;
      if (w > 0) artistHit += w;
    }
    if (artistHit > 0) {
      score += artistHit;
      reasons.push(`Matches artist taste`);
    }

    if (track.genre) {
      const gw = genreWeight.get(track.genre.toLowerCase()) ?? 0;
      if (gw > 0) {
        score += gw;
        reasons.push(`Similar genre`);
      }
    }

    const plays = playCounts.get(track.id) ?? 0;
    if (plays === 0 && !likedIds.has(track.id)) {
      score += 1.5; // gentle boost for undiscovered tracks
    }
    if (recentIds.has(track.id)) {
      score -= 3; // avoid repeating immediate recents
    }
    if (likedIds.has(track.id)) {
      score += 0.5;
    }

    scored.push({
      track,
      score,
      reason: reasons[0] ?? (plays === 0 ? 'Fresh pick' : 'From your library'),
    });
  }

  return scored.sort((a, b) => b.score - a.score).slice(0, limit);
}

export function getSeedArtistsFromActivity(likedTracks: Track[], history: HistoryEntry[], max = 3): string[] {
  const counts = new Map<string, number>();
  for (const t of likedTracks) {
    if (t.artists[0]?.name) {
      const n = t.artists[0].name;
      counts.set(n, (counts.get(n) ?? 0) + 3);
    }
  }
  for (const h of history) {
    if (h.track.artists[0]?.name) {
      const n = h.track.artists[0].name;
      counts.set(n, (counts.get(n) ?? 0) + 1);
    }
  }
  return Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, max)
    .map(([name]) => name);
}
