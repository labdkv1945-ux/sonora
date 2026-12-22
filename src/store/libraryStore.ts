import { create } from 'zustand';
import type {
  AlbumSummary,
  ArtistSummary,
  HistoryEntry,
  LocalPlaylist,
  OfflineCacheEntry,
  Track,
} from '../types/music';
import { libraryDb } from '../services/storage/db';

const SEARCH_HISTORY_KEY = 'sonora-search-history-v1';

function loadSearchHistory(): string[] {
  try {
    const raw = localStorage.getItem(SEARCH_HISTORY_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((s) => typeof s === 'string').slice(0, 15) : [];
  } catch {
    return [];
  }
}

function saveSearchHistory(list: string[]): void {
  try {
    localStorage.setItem(SEARCH_HISTORY_KEY, JSON.stringify(list.slice(0, 15)));
  } catch {
    // ignore storage quota errors
  }
}

interface LibraryState {
  hydrated: boolean;
  likes: Track[];
  albums: Array<AlbumSummary & { savedAt: number }>;
  artists: Array<ArtistSummary & { followedAt: number }>;
  playlists: LocalPlaylist[];
  history: HistoryEntry[];
  offlineCache: OfflineCacheEntry[];
  searchHistory: string[];

  hydrate: () => Promise<void>;
  isLiked: (trackId: string) => boolean;
  toggleLike: (track: Track) => Promise<boolean>;
  isAlbumSaved: (albumId: string) => boolean;
  toggleSaveAlbum: (album: AlbumSummary) => Promise<boolean>;
  isArtistFollowed: (artistId: string) => boolean;
  toggleFollowArtist: (artist: ArtistSummary) => Promise<boolean>;

  createPlaylist: (title: string, description?: string, initialTracks?: Track[]) => Promise<LocalPlaylist>;
  updatePlaylist: (id: string, patch: Partial<Pick<LocalPlaylist, 'title' | 'description' | 'thumbnail'>>) => Promise<void>;
  deletePlaylist: (id: string) => Promise<void>;
  addTrackToPlaylist: (playlistId: string, track: Track) => Promise<void>;
  removeTrackFromPlaylist: (playlistId: string, trackId: string) => Promise<void>;
  reorderPlaylistTracks: (playlistId: string, fromIdx: number, toIdx: number) => Promise<void>;
  importPlaylistJson: (raw: string) => Promise<LocalPlaylist | null>;

  recordHistory: (track: Track, listenedSeconds: number, completed: boolean) => Promise<void>;
  clearHistory: () => Promise<void>;

  saveOfflineEntry: (entry: Omit<OfflineCacheEntry, 'savedAt' | 'status'>) => Promise<void>;
  removeOfflineEntry: (id: string) => Promise<void>;
  clearOfflineCache: () => Promise<void>;

  addSearchQuery: (q: string) => void;
  removeSearchQuery: (q: string) => void;
  clearSearchHistory: () => void;

  exportLibraryJson: () => string;
  importLibraryJson: (raw: string) => Promise<boolean>;
  resetAllLibrary: () => Promise<void>;
}

export const useLibraryStore = create<LibraryState>((set, get) => ({
  hydrated: false,
  likes: [],
  albums: [],
  artists: [],
  playlists: [],
  history: [],
  offlineCache: [],
  searchHistory: loadSearchHistory(),

  hydrate: async () => {
    const data = await libraryDb.loadAll();
    set({ ...data, hydrated: true });
  },

  isLiked: (trackId) => get().likes.some((t) => t.id === trackId),
  toggleLike: async (track) => {
    const exists = get().likes.some((t) => t.id === track.id);
    if (exists) {
      set({ likes: get().likes.filter((t) => t.id !== track.id) });
      await libraryDb.deleteLike(track.id);
      return false;
    }
    const stored: Track = { ...track, addedAt: Date.now(), localSourceUrl: track.localSourceUrl?.startsWith('blob:') ? undefined : track.localSourceUrl };
    set({ likes: [stored, ...get().likes] });
    await libraryDb.putLike(stored);
    return true;
  },

  isAlbumSaved: (albumId) => get().albums.some((a) => a.id === albumId),
  toggleSaveAlbum: async (album) => {
    const exists = get().albums.some((a) => a.id === album.id);
    if (exists) {
      set({ albums: get().albums.filter((a) => a.id !== album.id) });
      await libraryDb.deleteAlbum(album.id);
      return false;
    }
    const stored = { ...album, savedAt: Date.now() };
    set({ albums: [stored, ...get().albums] });
    await libraryDb.putAlbum(stored);
    return true;
  },

  isArtistFollowed: (artistId) => get().artists.some((a) => a.id === artistId),
  toggleFollowArtist: async (artist) => {
    const exists = get().artists.some((a) => a.id === artist.id);
    if (exists) {
      set({ artists: get().artists.filter((a) => a.id !== artist.id) });
      await libraryDb.deleteArtist(artist.id);
      return false;
    }
    const stored = { ...artist, followedAt: Date.now() };
    set({ artists: [stored, ...get().artists] });
    await libraryDb.putArtist(stored);
    return true;
  },

  createPlaylist: async (title, description = '', initialTracks = []) => {
    const now = Date.now();
    const cleaned = initialTracks.map((t) => ({
      ...t,
      localSourceUrl: t.localSourceUrl?.startsWith('blob:') ? undefined : t.localSourceUrl,
    }));
    const pl: LocalPlaylist = {
      id: `pl-${now}-${Math.random().toString(36).slice(2, 7)}`,
      title: title.trim() || 'Untitled Playlist',
      description: description.trim(),
      thumbnail: cleaned[0]?.thumbnail,
      tracks: cleaned,
      createdAt: now,
      updatedAt: now,
    };
    set({ playlists: [pl, ...get().playlists] });
    await libraryDb.putPlaylist(pl);
    return pl;
  },

  updatePlaylist: async (id, patch) => {
    const existing = get().playlists.find((p) => p.id === id);
    if (!existing) return;
    const updated: LocalPlaylist = { ...existing, ...patch, updatedAt: Date.now() };
    set({ playlists: get().playlists.map((p) => (p.id === id ? updated : p)) });
    await libraryDb.putPlaylist(updated);
  },

  deletePlaylist: async (id) => {
    set({ playlists: get().playlists.filter((p) => p.id !== id) });
    await libraryDb.deletePlaylist(id);
  },

  addTrackToPlaylist: async (playlistId, track) => {
    const pl = get().playlists.find((p) => p.id === playlistId);
    if (!pl) return;
    if (pl.tracks.some((t) => t.id === track.id)) return;
    const cleaned: Track = {
      ...track,
      localSourceUrl: track.localSourceUrl?.startsWith('blob:') ? undefined : track.localSourceUrl,
    };
    const updated: LocalPlaylist = {
      ...pl,
      tracks: [...pl.tracks, cleaned],
      thumbnail: pl.thumbnail || cleaned.thumbnail,
      updatedAt: Date.now(),
    };
    set({ playlists: get().playlists.map((p) => (p.id === playlistId ? updated : p)) });
    await libraryDb.putPlaylist(updated);
  },

  removeTrackFromPlaylist: async (playlistId, trackId) => {
    const pl = get().playlists.find((p) => p.id === playlistId);
    if (!pl) return;
    const updated: LocalPlaylist = {
      ...pl,
      tracks: pl.tracks.filter((t) => t.id !== trackId),
      updatedAt: Date.now(),
    };
    set({ playlists: get().playlists.map((p) => (p.id === playlistId ? updated : p)) });
    await libraryDb.putPlaylist(updated);
  },

  reorderPlaylistTracks: async (playlistId, fromIdx, toIdx) => {
    const pl = get().playlists.find((p) => p.id === playlistId);
    if (!pl || fromIdx === toIdx) return;
    const nextTracks = [...pl.tracks];
    const [moved] = nextTracks.splice(fromIdx, 1);
    nextTracks.splice(toIdx, 0, moved);
    const updated: LocalPlaylist = { ...pl, tracks: nextTracks, updatedAt: Date.now() };
    set({ playlists: get().playlists.map((p) => (p.id === playlistId ? updated : p)) });
    await libraryDb.putPlaylist(updated);
  },

  importPlaylistJson: async (raw) => {
    try {
      const parsed = JSON.parse(raw) as Partial<LocalPlaylist>;
      if (!parsed || typeof parsed.title !== 'string' || !Array.isArray(parsed.tracks)) return null;
      const validTracks = parsed.tracks.filter(
        (t): t is Track => Boolean(t && typeof t.id === 'string' && typeof t.title === 'string' && Array.isArray(t.artists)),
      );
      return await get().createPlaylist(parsed.title, parsed.description || '', validTracks);
    } catch {
      return null;
    }
  },

  recordHistory: async (track, listenedSeconds, completed) => {
    const entry: HistoryEntry = {
      id: `h-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      track: {
        ...track,
        localSourceUrl: track.localSourceUrl?.startsWith('blob:') ? undefined : track.localSourceUrl,
      },
      playedAt: Date.now(),
      listenedSeconds: Math.max(0, Math.round(listenedSeconds)),
      completed,
    };
    const next = [entry, ...get().history].slice(0, 500);
    set({ history: next });
    await libraryDb.putHistory(entry);
  },

  clearHistory: async () => {
    set({ history: [] });
    await libraryDb.clearHistory();
  },

  saveOfflineEntry: async (entry) => {
    const pending: OfflineCacheEntry = { ...entry, savedAt: Date.now(), status: 'downloading' };
    set({ offlineCache: [pending, ...get().offlineCache.filter((c) => c.id !== entry.id)] });
    await libraryDb.putCacheEntry(pending);
    const sizeBytes = new Blob([JSON.stringify(entry.payload)]).size;
    const done: OfflineCacheEntry = { ...pending, status: 'completed', sizeBytes };
    set({ offlineCache: [done, ...get().offlineCache.filter((c) => c.id !== entry.id)] });
    await libraryDb.putCacheEntry(done);
  },

  removeOfflineEntry: async (id) => {
    set({ offlineCache: get().offlineCache.filter((c) => c.id !== id) });
    await libraryDb.deleteCacheEntry(id);
  },

  clearOfflineCache: async () => {
    set({ offlineCache: [] });
    await libraryDb.clearCache();
  },

  addSearchQuery: (q) => {
    const clean = q.trim();
    if (!clean) return;
    const next = [clean, ...get().searchHistory.filter((item) => item.toLowerCase() !== clean.toLowerCase())].slice(0, 15);
    set({ searchHistory: next });
    saveSearchHistory(next);
  },

  removeSearchQuery: (q) => {
    const next = get().searchHistory.filter((item) => item !== q);
    set({ searchHistory: next });
    saveSearchHistory(next);
  },

  clearSearchHistory: () => {
    set({ searchHistory: [] });
    saveSearchHistory([]);
  },

  exportLibraryJson: () => {
    const { likes, albums, artists, playlists, history } = get();
    return JSON.stringify(
      { version: 1, exportedAt: new Date().toISOString(), likes, albums, artists, playlists, history },
      null,
      2,
    );
  },

  importLibraryJson: async (raw) => {
    try {
      const data = JSON.parse(raw) as {
        likes?: Track[];
        albums?: Array<AlbumSummary & { savedAt: number }>;
        artists?: Array<ArtistSummary & { followedAt: number }>;
        playlists?: LocalPlaylist[];
        history?: HistoryEntry[];
      };
      if (!data || typeof data !== 'object') return false;
      if (Array.isArray(data.likes)) {
        for (const t of data.likes) if (t?.id && t?.title) await libraryDb.putLike(t);
      }
      if (Array.isArray(data.albums)) {
        for (const a of data.albums) if (a?.id && a?.title) await libraryDb.putAlbum({ ...a, savedAt: a.savedAt || Date.now() });
      }
      if (Array.isArray(data.artists)) {
        for (const ar of data.artists) if (ar?.id && ar?.name) await libraryDb.putArtist({ ...ar, followedAt: ar.followedAt || Date.now() });
      }
      if (Array.isArray(data.playlists)) {
        for (const p of data.playlists) if (p?.id && p?.title && Array.isArray(p.tracks)) await libraryDb.putPlaylist(p);
      }
      if (Array.isArray(data.history)) {
        for (const h of data.history) if (h?.id && h?.track?.id) await libraryDb.putHistory(h);
      }
      await get().hydrate();
      return true;
    } catch {
      return false;
    }
  },

  resetAllLibrary: async () => {
    await libraryDb.clearAll();
    set({ likes: [], albums: [], artists: [], playlists: [], history: [], offlineCache: [], searchHistory: [] });
    saveSearchHistory([]);
  },
}));
