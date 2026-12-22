import { GripVertical, ListMusic, Save, Shuffle, Trash2, X } from 'lucide-react';
import { useState } from 'react';
import { useLibraryStore } from '../../store/libraryStore';
import { usePlayerStore } from '../../store/playerStore';
import { useQueueStore } from '../../store/queueStore';
import { useUIStore } from '../../store/uiStore';
import { formatArtists } from '../../utils/format';
import { ArtworkImage } from '../ui/ArtworkImage';

export function QueuePanel() {
  const items = useQueueStore((s) => s.items);
  const currentIndex = useQueueStore((s) => s.currentIndex);
  const shuffle = useQueueStore((s) => s.shuffle);
  const toggleShuffle = useQueueStore((s) => s.toggleShuffle);
  const clearQueue = useQueueStore((s) => s.clearQueue);
  const removeAt = useQueueStore((s) => s.removeAt);
  const reorder = useQueueStore((s) => s.reorder);
  const setCurrentIndex = useQueueStore((s) => s.setCurrentIndex);
  const playTrack = usePlayerStore((s) => s.playTrack);
  const createPlaylist = useLibraryStore((s) => s.createPlaylist);
  const toast = useUIStore((s) => s.toast);

  const [dragIdx, setDragIdx] = useState<number | null>(null);

  const handleSaveAsPlaylist = async () => {
    if (items.length === 0) return;
    await createPlaylist(`Queue (${new Date().toLocaleDateString()})`, 'Saved from playback queue', items);
    toast('Queue saved as a new local playlist.', 'success');
  };

  if (items.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-14 px-4 text-center">
        <ListMusic className="w-8 h-8 text-[var(--text-muted)] mb-2" />
        <p className="text-sm font-medium text-[var(--text-main)]">Queue is empty</p>
        <p className="text-xs text-[var(--text-secondary)] mt-1">Play any track or add songs to build your up-next list.</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center justify-between gap-2 pb-3 mb-2 border-b border-[var(--border-subtle)] shrink-0">
        <span className="text-xs text-[var(--text-secondary)] tabular-nums">
          {items.length} {items.length === 1 ? 'track' : 'tracks'}
        </span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={toggleShuffle}
            aria-label="Shuffle queue"
            className={`p-1.5 rounded-lg transition-colors ${
              shuffle ? 'text-[var(--accent-primary)] bg-[var(--accent-primary)]/12' : 'text-[var(--text-secondary)] hover:text-[var(--text-main)]'
            }`}
          >
            <Shuffle className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => void handleSaveAsPlaylist()}
            aria-label="Save queue as playlist"
            className="p-1.5 rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-main)]"
          >
            <Save className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={clearQueue}
            aria-label="Clear queue"
            className="p-1.5 rounded-lg text-[var(--text-secondary)] hover:text-rose-400"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto custom-scroll space-y-1 pr-1">
        {items.map((track, idx) => {
          const isCurrent = idx === currentIndex;
          return (
            <div
              key={`${track.id}-${idx}`}
              draggable
              onDragStart={() => setDragIdx(idx)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => {
                if (dragIdx !== null && dragIdx !== idx) {
                  reorder(dragIdx, idx);
                }
                setDragIdx(null);
              }}
              onDragEnd={() => setDragIdx(null)}
              className={`group flex items-center gap-2 p-2 rounded-xl transition-colors ${
                isCurrent ? 'bg-[var(--accent-primary)]/14' : 'hover:bg-[var(--bg-surface-elevated)]/70'
              }`}
            >
              <span className="text-[var(--text-muted)] cursor-grab active:cursor-grabbing shrink-0" aria-hidden="true">
                <GripVertical className="w-3.5 h-3.5" />
              </span>
              <button
                type="button"
                onClick={() => {
                  setCurrentIndex(idx);
                  void playTrack(track);
                }}
                className="flex items-center gap-2.5 flex-1 min-w-0 text-left"
              >
                <ArtworkImage src={track.thumbnail} alt={track.title} rounded="rounded-md" className="w-9 h-9 shrink-0" />
                <div className="min-w-0 flex-1">
                  <p className={`text-xs font-medium truncate ${isCurrent ? 'text-[var(--accent-primary)]' : 'text-[var(--text-main)]'}`}>
                    {track.title}
                  </p>
                  <p className="text-[11px] text-[var(--text-secondary)] truncate">{formatArtists(track.artists)}</p>
                </div>
              </button>
              <button
                type="button"
                onClick={() => removeAt(idx)}
                aria-label={`Remove ${track.title} from queue`}
                className="p-1.5 rounded-lg text-[var(--text-muted)] opacity-0 group-hover:opacity-100 focus-visible:opacity-100 hover:text-rose-400 transition-opacity"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
