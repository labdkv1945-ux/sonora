import { useEffect } from 'react';
import { usePlayerStore } from '../store/playerStore';
import { useQueueStore } from '../store/queueStore';
import { useSettingsStore } from '../store/settingsStore';
import { useUIStore } from '../store/uiStore';

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
}

export function useKeyboardShortcuts() {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      // Ctrl/Cmd + K always toggles quick search
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        const ui = useUIStore.getState();
        ui.setSearchModalOpen(!ui.searchModalOpen);
        return;
      }

      if (e.key === 'Escape') {
        const ui = useUIStore.getState();
        if (ui.searchModalOpen) ui.setSearchModalOpen(false);
        else if (ui.addToPlaylistTrack) ui.setAddToPlaylistTrack(null);
        else if (ui.sourceLoaderOpen) ui.setSourceLoaderOpen(false);
        else if (ui.expandedPlayerOpen) ui.setExpandedPlayerOpen(false);
        else if (ui.mobileMenuOpen) ui.setMobileMenuOpen(false);
        return;
      }

      if (isEditableTarget(e.target) || e.ctrlKey || e.metaKey || e.altKey) return;

      const player = usePlayerStore.getState();
      const settings = useSettingsStore.getState();
      const queue = useQueueStore.getState();

      switch (e.key) {
        case ' ':
          e.preventDefault();
          void player.togglePlayPause();
          break;
        case 'ArrowRight':
          if (player.currentTrack) {
            e.preventDefault();
            player.seek(player.currentTime + 10);
          }
          break;
        case 'ArrowLeft':
          if (player.currentTrack) {
            e.preventDefault();
            player.seek(Math.max(0, player.currentTime - 10));
          }
          break;
        case 'ArrowUp':
          e.preventDefault();
          settings.setVolume(Math.min(1, settings.volume + 0.05));
          break;
        case 'ArrowDown':
          e.preventDefault();
          settings.setVolume(Math.max(0, settings.volume - 0.05));
          break;
        case 'n':
        case 'N':
          void player.playNext(true);
          break;
        case 'p':
        case 'P':
          void player.playPrev();
          break;
        case 's':
        case 'S':
          queue.toggleShuffle();
          useUIStore.getState().toast(useQueueStore.getState().shuffle ? 'Shuffle enabled' : 'Shuffle disabled');
          break;
        case 'r':
        case 'R': {
          queue.cycleRepeat();
          const mode = useQueueStore.getState().repeat;
          useUIStore.getState().toast(mode === 'off' ? 'Repeat off' : mode === 'all' ? 'Repeat all' : 'Repeat one');
          break;
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);
}
