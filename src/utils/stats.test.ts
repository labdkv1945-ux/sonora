import test from 'node:test';
import assert from 'node:assert/strict';
import { computeListeningStats } from './stats';
import { buildLocalRecommendations } from '../services/recommendations/engine';
import type { HistoryEntry, Track } from '../types/music';

const t1: Track = { id: 't1', title: 'Track 1', artists: [{ name: 'Alpha', id: 'a1' }], album: { name: 'LP1', id: 'al1' }, genre: 'Ambient', thumbnail: '', type: 'song' };
const t2: Track = { id: 't2', title: 'Track 2', artists: [{ name: 'Alpha', id: 'a1' }], album: { name: 'LP1', id: 'al1' }, genre: 'Ambient', thumbnail: '', type: 'song' };
const t3: Track = { id: 't3', title: 'Track 3', artists: [{ name: 'Beta', id: 'a2' }], genre: 'Rock', thumbnail: '', type: 'song' };

test('computeListeningStats aggregates plays, duration, top artists, and genres', () => {
  const now = Date.UTC(2026, 5, 15, 12, 0, 0);
  const history: HistoryEntry[] = [
    { id: 'h1', track: t1, playedAt: now - 3600_000, listenedSeconds: 180, completed: true },
    { id: 'h2', track: t1, playedAt: now - 86400_000, listenedSeconds: 200, completed: true },
    { id: 'h3', track: t3, playedAt: now - 2 * 86400_000, listenedSeconds: 120, completed: false },
  ];

  const stats = computeListeningStats(history, now, 7);
  assert.equal(stats.totalPlays, 3);
  assert.equal(stats.totalSeconds, 500);
  assert.equal(stats.uniqueTracks, 2);
  assert.equal(stats.topArtists[0].name, 'Alpha');
  assert.equal(stats.topArtists[0].plays, 2);
  assert.equal(stats.topSongs[0].name, 'Track 1');
  assert.equal(stats.genres[0].name, 'Ambient');
  assert.equal(stats.daily.length, 7);
});

test('buildLocalRecommendations prioritizes matching artists and genres', () => {
  const history: HistoryEntry[] = [
    { id: 'h1', track: t1, playedAt: Date.now(), listenedSeconds: 180, completed: true },
  ];
  const recs = buildLocalRecommendations([t3, t2, t1], [t1], history, ['Alpha'], 3);
  assert.equal(recs[0].track.id, 't2');
});
