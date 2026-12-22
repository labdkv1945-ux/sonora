import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatArtists,
  formatDuration,
  formatListeningTime,
  parseDurationText,
  safeExternalUrl,
  sanitizeFileName,
  totalPlaylistDuration,
} from './format';

test('formatDuration handles seconds, minutes, hours, and invalid inputs', () => {
  assert.equal(formatDuration(0), '0:00');
  assert.equal(formatDuration(65), '1:05');
  assert.equal(formatDuration(3661), '1:01:01');
  assert.equal(formatDuration(-10), '0:00');
  assert.equal(formatDuration(undefined), '0:00');
});

test('parseDurationText parses mm:ss and hh:mm:ss', () => {
  assert.equal(parseDurationText('3:45'), 225);
  assert.equal(parseDurationText('1:02:03'), 3723);
  assert.equal(parseDurationText('invalid'), undefined);
});

test('formatArtists joins names with fallback', () => {
  assert.equal(formatArtists([{ name: 'A' }, { name: 'B' }]), 'A, B');
  assert.equal(formatArtists([]), 'Unknown artist');
});

test('formatListeningTime formats minutes and hours', () => {
  assert.equal(formatListeningTime(0), '0 min');
  assert.equal(formatListeningTime(900), '15 min');
  assert.equal(formatListeningTime(5400), '1h 30m');
  assert.equal(formatListeningTime(7200), '2h');
});

test('safeExternalUrl blocks javascript and data schemes', () => {
  assert.equal(safeExternalUrl('https://example.com/song.mp3'), 'https://example.com/song.mp3');
  assert.equal(safeExternalUrl('blob:https://app.local/123'), 'blob:https://app.local/123');
  assert.equal(safeExternalUrl('/local/file.mp3'), '/local/file.mp3');
  assert.equal(safeExternalUrl('javascript:alert(1)'), undefined);
  assert.equal(safeExternalUrl('data:text/html,hi'), undefined);
});

test('totalPlaylistDuration sums numeric and text durations', () => {
  const total = totalPlaylistDuration([
    { id: '1', title: 'A', artists: [], thumbnail: '', type: 'song', durationSeconds: 120 },
    { id: '2', title: 'B', artists: [], thumbnail: '', type: 'song', durationText: '3:00' },
  ]);
  assert.equal(total, 300);
});

test('sanitizeFileName removes unsafe characters', () => {
  assert.equal(sanitizeFileName('My Mix / 2026!'), 'My_Mix_2026');
});
