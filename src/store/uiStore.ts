import { create } from 'zustand';
import type { Track } from '../types/music';

export interface ToastItem {
  id: string;
  message: string;
  tone: 'default' | 'success' | 'warning' | 'error';
}

export type RightPanelTab = 'queue' | 'lyrics' | 'audio' | null;

interface UIState {
  searchModalOpen: boolean;
  expandedPlayerOpen: boolean;
  rightPanelTab: RightPanelTab;
  mobileMenuOpen: boolean;
  addToPlaylistTrack: Track | null;
  sourceLoaderOpen: boolean;
  toasts: ToastItem[];

  setSearchModalOpen: (open: boolean) => void;
  setExpandedPlayerOpen: (open: boolean) => void;
  setRightPanelTab: (tab: RightPanelTab) => void;
  toggleRightPanelTab: (tab: Exclude<RightPanelTab, null>) => void;
  setMobileMenuOpen: (open: boolean) => void;
  setAddToPlaylistTrack: (track: Track | null) => void;
  setSourceLoaderOpen: (open: boolean) => void;
  toast: (message: string, tone?: ToastItem['tone']) => void;
  dismissToast: (id: string) => void;
}

export const useUIStore = create<UIState>((set, get) => ({
  searchModalOpen: false,
  expandedPlayerOpen: false,
  rightPanelTab: null,
  mobileMenuOpen: false,
  addToPlaylistTrack: null,
  sourceLoaderOpen: false,
  toasts: [],

  setSearchModalOpen: (searchModalOpen) => set({ searchModalOpen }),
  setExpandedPlayerOpen: (expandedPlayerOpen) => set({ expandedPlayerOpen }),
  setRightPanelTab: (rightPanelTab) => set({ rightPanelTab }),
  toggleRightPanelTab: (tab) =>
    set({ rightPanelTab: get().rightPanelTab === tab ? null : tab }),
  setMobileMenuOpen: (mobileMenuOpen) => set({ mobileMenuOpen }),
  setAddToPlaylistTrack: (addToPlaylistTrack) => set({ addToPlaylistTrack }),
  setSourceLoaderOpen: (sourceLoaderOpen) => set({ sourceLoaderOpen }),

  toast: (message, tone = 'default') => {
    const id = `t-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
    set({ toasts: [...get().toasts.slice(-3), { id, message, tone }] });
    setTimeout(() => {
      set({ toasts: get().toasts.filter((t) => t.id !== id) });
    }, 3600);
  },

  dismissToast: (id) => set({ toasts: get().toasts.filter((t) => t.id !== id) }),
}));
