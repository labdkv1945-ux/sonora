import test from 'node:test';
import assert from 'node:assert/strict';
import { findActiveLyricsIndex, parseLrc } from './lrcParser';

test('parseLrc extracts sorted timestamped lines including multi-timestamp lines', () => {
  const raw = `
[00:15.50]Second line
[00:05.00][00:25.00]Chorus line
[00:10.2]First verse
`;
  const lines = parseLrc(raw);
  assert.equal(lines.length, 4);
  assert.equal(lines[0].timeMs, 5000);
  assert.equal(lines[0].text, 'Chorus line');
  assert.equal(lines[1].timeMs, 10200);
  assert.equal(lines[1].text, 'First verse');
  assert.equal(lines[2].timeMs, 15500);
  assert.equal(lines[3].timeMs, 25000);
});

test('findActiveLyricsIndex locates the active line via binary search', () => {
  const lines = [
    { timeMs: 1000, text: 'a' },
    { timeMs: 5000, text: 'b' },
    { timeMs: 10000, text: 'c' },
  ];
  assert.equal(findActiveLyricsIndex(lines, 500), -1);
  assert.equal(findActiveLyricsIndex(lines, 1000), 0);
  assert.equal(findActiveLyricsIndex(lines, 4999), 0);
  assert.equal(findActiveLyricsIndex(lines, 5000), 1);
  assert.equal(findActiveLyricsIndex(lines, 99999), 2);
});
