import { useEffect, useMemo, useRef, useState } from 'react';
import { AlignLeft, Edit3, Minus, Plus } from 'lucide-react';
import { findActiveLyricsIndex } from '../../services/lyrics/lrcParser';
import { usePlayerStore } from '../../store/playerStore';
import { useSettingsStore } from '../../store/settingsStore';

const FONT_SIZE_CLASS = {
  sm: 'text-sm leading-relaxed',
  md: 'text-base leading-relaxed',
  lg: 'text-xl sm:text-2xl leading-snug',
  xl: 'text-2xl sm:text-3xl leading-snug',
};

const FONT_ORDER: Array<'sm' | 'md' | 'lg' | 'xl'> = ['sm', 'md', 'lg', 'xl'];

export function LyricsPanel({ fullscreen = false }: { fullscreen?: boolean }) {
  const track = usePlayerStore((s) => s.currentTrack);
  const lyrics = usePlayerStore((s) => s.lyrics);
  const loading = usePlayerStore((s) => s.lyricsLoading);
  const currentTime = usePlayerStore((s) => s.currentTime);
  const seek = usePlayerStore((s) => s.seek);
  const attachCustomLyrics = usePlayerStore((s) => s.attachCustomLyrics);
  const fontSize = useSettingsStore((s) => s.lyricsFontSize);
  const setFontSize = useSettingsStore((s) => s.setLyricsFontSize);

  const [autoScroll, setAutoScroll] = useState(true);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const activeRef = useRef<HTMLButtonElement | null>(null);

  const activeIdx = useMemo(() => {
    if (!lyrics?.lines?.length) return -1;
    return findActiveLyricsIndex(lyrics.lines, currentTime * 1000);
  }, [lyrics?.lines, currentTime]);

  useEffect(() => {
    if (autoScroll && activeRef.current) {
      activeRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [activeIdx, autoScroll]);

  const cycleSize = (delta: number) => {
    const idx = FONT_ORDER.indexOf(fontSize);
    const next = FONT_ORDER[Math.max(0, Math.min(FONT_ORDER.length - 1, idx + delta))];
    setFontSize(next);
  };

  if (!track) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-center text-[var(--text-secondary)]">
        <AlignLeft className="w-7 h-7 mb-2 opacity-50" />
        <p className="text-sm">Play a track to view lyrics.</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center justify-between gap-2 pb-3 mb-3 border-b border-[var(--border-subtle)] shrink-0">
        <div className="min-w-0">
          <p className="text-xs font-medium text-[var(--text-secondary)] truncate">
            {lyrics?.source ? `Source: ${lyrics.source}` : lyrics?.instrumental ? 'Instrumental' : 'Lyrics'}
          </p>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          {lyrics?.lines && lyrics.lines.length > 0 && (
            <button
              type="button"
              onClick={() => setAutoScroll((v) => !v)}
              className={`px-2 py-1 text-[11px] rounded-md transition-colors ${
                autoScroll
                  ? 'bg-[var(--accent-primary)]/15 text-[var(--accent-primary)]'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
              }`}
            >
              Auto-scroll
            </button>
          )}
          <button
            type="button"
            onClick={() => cycleSize(-1)}
            aria-label="Decrease lyrics font size"
            className="p-1.5 rounded-md text-[var(--text-secondary)] hover:text-[var(--text-main)] hover:bg-[var(--bg-surface-elevated)]"
          >
            <Minus className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => cycleSize(1)}
            aria-label="Increase lyrics font size"
            className="p-1.5 rounded-md text-[var(--text-secondary)] hover:text-[var(--text-main)] hover:bg-[var(--bg-surface-elevated)]"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              setDraft(track.customLyrics || lyrics?.syncedLyrics || lyrics?.plainLyrics || '');
              setEditing((v) => !v);
            }}
            aria-label="Edit or paste custom lyrics"
            className="p-1.5 rounded-md text-[var(--text-secondary)] hover:text-[var(--text-main)] hover:bg-[var(--bg-surface-elevated)]"
          >
            <Edit3 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {editing ? (
        <div className="flex flex-col gap-3 flex-1">
          <p className="text-xs text-[var(--text-secondary)]">
            Paste plain text or timestamped LRC lines (e.g. <span className="font-mono-num">[00:12.50] First line</span>).
          </p>
          <textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            rows={10}
            className="flex-1 w-full p-3 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] text-xs font-mono-num text-[var(--text-main)] resize-none"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setEditing(false)}
              className="px-3.5 py-2 rounded-lg text-xs text-[var(--text-secondary)] hover:text-[var(--text-main)]"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                attachCustomLyrics(draft);
                setEditing(false);
              }}
              className="px-4 py-2 rounded-lg bg-[var(--accent-primary)] text-[var(--accent-contrast)] text-xs font-medium"
            >
              Save lyrics
            </button>
          </div>
        </div>
      ) : loading ? (
        <div className="space-y-4 py-4 animate-pulse">
          {Array.from({ length: 7 }).map((_, i) => (
            <div key={i} className="h-5 rounded bg-[var(--bg-surface-elevated)]" style={{ width: `${55 + ((i * 13) % 38)}%` }} />
          ))}
        </div>
      ) : lyrics?.instrumental ? (
        <div className="flex-1 flex flex-col items-center justify-center text-center py-12">
          <p className="text-base font-medium text-[var(--text-main)]">Instrumental track</p>
          <p className="text-xs text-[var(--text-secondary)] mt-1">No vocals detected for this release.</p>
        </div>
      ) : lyrics?.lines && lyrics.lines.length > 0 ? (
        <div
          className={`flex-1 overflow-y-auto custom-scroll space-y-4 pr-2 ${fullscreen ? 'py-10 text-center' : 'py-2'}`}
        >
          {lyrics.lines.map((line, i) => {
            const isActive = i === activeIdx;
            const isPast = i < activeIdx;
            return (
              <button
                key={`${line.timeMs}-${i}`}
                ref={isActive ? activeRef : undefined}
                type="button"
                onClick={() => seek(line.timeMs / 1000)}
                className={`block w-full transition-all duration-200 ${fullscreen ? 'text-center' : 'text-left'} ${FONT_SIZE_CLASS[fontSize]} ${
                  isActive
                    ? 'text-[var(--text-main)] font-semibold scale-[1.01] origin-left'
                    : isPast
                      ? 'text-[var(--text-muted)] hover:text-[var(--text-secondary)]'
                      : 'text-[var(--text-secondary)]/75 hover:text-[var(--text-main)]'
                }`}
              >
                {line.text}
              </button>
            );
          })}
        </div>
      ) : lyrics?.plainLyrics ? (
        <div className={`flex-1 overflow-y-auto custom-scroll whitespace-pre-wrap text-[var(--text-secondary)] pr-2 ${FONT_SIZE_CLASS[fontSize]}`}>
          {lyrics.plainLyrics}
        </div>
      ) : (
        <div className="flex-1 flex flex-col items-center justify-center text-center py-12 px-4">
          <AlignLeft className="w-7 h-7 text-[var(--text-muted)] mb-2" />
          <p className="text-sm font-medium text-[var(--text-main)]">Lyrics unavailable</p>
          <p className="text-xs text-[var(--text-secondary)] mt-1 max-w-xs">
            {lyrics?.message || 'No synchronized or plain lyrics were returned for this track.'}
          </p>
          <button
            type="button"
            onClick={() => setEditing(true)}
            className="mt-4 px-3.5 py-2 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface-elevated)] text-xs font-medium text-[var(--text-main)] hover:bg-[var(--bg-surface-hover)]"
          >
            Add custom LRC lyrics
          </button>
        </div>
      )}
    </div>
  );
}
