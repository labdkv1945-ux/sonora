import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { RepeatMode, Track } from '../types/music';

interface QueueState {
  items: Track[];
  currentIndex: number;
  shuffle: boolean;
  repeat: RepeatMode;
  originalOrder: Track[] | null;

  setQueue: (tracks: Track[], startIndex?: number) => void;
  addToQueue: (track: Track) => void;
  playNext: (track: Track) => void;
  removeAt: (index: number) => void;
  reorder: (fromIndex: number, toIndex: number) => void;
  clearQueue: () => void;
  setCurrentIndex: (index: number) => void;
  toggleShuffle: () => void;
  cycleRepeat: () => void;
  getNextIndex: (manual?: boolean) => number;
  getPrevIndex: () => number;
}

function fisherYates<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export const useQueueStore = create<QueueState>()(
  persist(
    (set, get) => ({
      items: [],
      currentIndex: -1,
      shuffle: false,
      repeat: 'off',
      originalOrder: null,

      setQueue: (tracks, startIndex = 0) => {
        const safeIdx = tracks.length > 0 ? Math.max(0, Math.min(tracks.length - 1, startIndex)) : -1;
        set({ items: tracks, currentIndex: safeIdx, originalOrder: null });
      },

      addToQueue: (track) => {
        const { items, currentIndex } = get();
        const next = [...items, track];
        set({ items: next, currentIndex: currentIndex === -1 ? 0 : currentIndex });
      },

      playNext: (track) => {
        const { items, currentIndex } = get();
        if (items.length === 0) {
          set({ items: [track], currentIndex: 0 });
          return;
        }
        const insertAt = Math.max(0, currentIndex + 1);
        const next = [...items.slice(0, insertAt), track, ...items.slice(insertAt)];
        set({ items: next });
      },

      removeAt: (index) => {
        const { items, currentIndex } = get();
        if (index < 0 || index >= items.length) return;
        const next = items.filter((_, i) => i !== index);
        let nextIndex = currentIndex;
        if (next.length === 0) nextIndex = -1;
        else if (index < currentIndex) nextIndex = currentIndex - 1;
        else if (index === currentIndex) nextIndex = Math.min(currentIndex, next.length - 1);
        set({ items: next, currentIndex: nextIndex });
      },

      reorder: (fromIndex, toIndex) => {
        const { items, currentIndex } = get();
        if (fromIndex === toIndex || fromIndex < 0 || toIndex < 0 || fromIndex >= items.length || toIndex >= items.length) return;
        const next = [...items];
        const [moved] = next.splice(fromIndex, 1);
        next.splice(toIndex, 0, moved);

        let nextIndex = currentIndex;
        if (currentIndex === fromIndex) nextIndex = toIndex;
        else if (fromIndex < currentIndex && toIndex >= currentIndex) nextIndex = currentIndex - 1;
        else if (fromIndex > currentIndex && toIndex <= currentIndex) nextIndex = currentIndex + 1;

        set({ items: next, currentIndex: nextIndex });
      },

      clearQueue: () => set({ items: [], currentIndex: -1, originalOrder: null }),

      setCurrentIndex: (index) => {
        const { items } = get();
        if (index >= 0 && index < items.length) set({ currentIndex: index });
      },

      toggleShuffle: () => {
        const { shuffle, items, currentIndex, originalOrder } = get();
        if (!shuffle) {
          const current = items[currentIndex];
          const rest = items.filter((_, i) => i !== currentIndex);
          const shuffled = current ? [current, ...fisherYates(rest)] : fisherYates(items);
          set({ shuffle: true, originalOrder: items, items: shuffled, currentIndex: current ? 0 : currentIndex });
        } else {
          if (originalOrder) {
            const current = items[currentIndex];
            const restoredIdx = current ? originalOrder.findIndex((t) => t.id === current.id) : 0;
            set({ shuffle: false, items: originalOrder, currentIndex: Math.max(0, restoredIdx), originalOrder: null });
          } else {
            set({ shuffle: false });
          }
        }
      },

      cycleRepeat: () => {
        const { repeat } = get();
        const next: RepeatMode = repeat === 'off' ? 'all' : repeat === 'all' ? 'one' : 'off';
        set({ repeat: next });
      },

      getNextIndex: (manual = false) => {
        const { items, currentIndex, repeat } = get();
        if (items.length === 0) return -1;
        if (!manual && repeat === 'one') return currentIndex;
        if (currentIndex + 1 < items.length) return currentIndex + 1;
        if (repeat === 'all' || manual) return 0;
        return -1;
      },

      getPrevIndex: () => {
        const { items, currentIndex, repeat } = get();
        if (items.length === 0) return -1;
        if (currentIndex - 1 >= 0) return currentIndex - 1;
        if (repeat === 'all') return items.length - 1;
        return 0;
      },
    }),
    {
      name: 'sonora-queue-v1',
      // Strip ephemeral blob: URLs on persistence
      partialize: (state) => ({
        items: state.items.filter((t) => !t.localSourceUrl?.startsWith('blob:')),
        currentIndex: state.currentIndex,
        shuffle: state.shuffle,
        repeat: state.repeat,
      }),
    },
  ),
);
