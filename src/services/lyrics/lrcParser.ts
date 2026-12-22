import type { LyricsLine } from '../../types/music.ts';

const LRC_TIMESTAMP_RE = /\[(\d{1,2}):(\d{2})(?:\.(\d{1,3}))?\]/g;

export function parseLrc(lrcText?: string): LyricsLine[] {
  if (!lrcText || typeof lrcText !== 'string') return [];
  const results: LyricsLine[] = [];
  const lines = lrcText.split(/\r?\n/);

  for (const rawLine of lines) {
    const timestamps: number[] = [];
    LRC_TIMESTAMP_RE.lastIndex = 0;
    let match: RegExpExecArray | null;
    while ((match = LRC_TIMESTAMP_RE.exec(rawLine)) !== null) {
      const mins = Number(match[1]);
      const secs = Number(match[2]);
      const fracRaw = match[3] ?? '0';
      const ms = fracRaw.length === 1 ? Number(fracRaw) * 100 : fracRaw.length === 2 ? Number(fracRaw) * 10 : Number(fracRaw);
      timestamps.push(mins * 60_000 + secs * 1000 + ms);
    }
    if (timestamps.length === 0) continue;
    const text = rawLine.replace(LRC_TIMESTAMP_RE, '').trim();
    for (const timeMs of timestamps) {
      results.push({ timeMs, text: text || '♪' });
    }
  }

  results.sort((a, b) => a.timeMs - b.timeMs);
  return results;
}

export function findActiveLyricsIndex(lines: LyricsLine[], currentTimeMs: number): number {
  if (lines.length === 0 || currentTimeMs < lines[0].timeMs) return -1;
  let lo = 0;
  let hi = lines.length - 1;
  let ans = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (lines[mid].timeMs <= currentTimeMs) {
      ans = mid;
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }
  return ans;
}
