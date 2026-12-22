import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type {
  AlbumSummary,
  ArtistSummary,
  HistoryEntry,
  LocalPlaylist,
  OfflineCacheEntry,
  Track,
} from '../../types/music';

interface SonoraDB extends DBSchema {
  likes: { key: string; value: Track };
  albums: { key: string; value: AlbumSummary & { savedAt: number } };
  artists: { key: string; value: ArtistSummary & { followedAt: number } };
  playlists: { key: string; value: LocalPlaylist };
  history: { key: string; value: HistoryEntry };
  offlineCache: { key: string; value: OfflineCacheEntry };
}

let dbPromise: Promise<IDBPDatabase<SonoraDB>> | null = null;

function getDb(): Promise<IDBPDatabase<SonoraDB>> {
  if (!dbPromise) {
    dbPromise = openDB<SonoraDB>('sonora-pro-db', 1, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('likes')) db.createObjectStore('likes', { keyPath: 'id' });
        if (!db.objectStoreNames.contains('albums')) db.createObjectStore('albums', { keyPath: 'id' });
        if (!db.objectStoreNames.contains('artists')) db.createObjectStore('artists', { keyPath: 'id' });
        if (!db.objectStoreNames.contains('playlists')) db.createObjectStore('playlists', { keyPath: 'id' });
        if (!db.objectStoreNames.contains('history')) db.createObjectStore('history', { keyPath: 'id' });
        if (!db.objectStoreNames.contains('offlineCache')) db.createObjectStore('offlineCache', { keyPath: 'id' });
      },
    });
  }
  return dbPromise;
}

export const libraryDb = {
  async loadAll() {
    try {
      const db = await getDb();
      const [likes, albums, artists, playlists, history, offlineCache] = await Promise.all([
        db.getAll('likes'),
        db.getAll('albums'),
        db.getAll('artists'),
        db.getAll('playlists'),
        db.getAll('history'),
        db.getAll('offlineCache'),
      ]);
      likes.sort((a, b) => (b.addedAt || 0) - (a.addedAt || 0));
      playlists.sort((a, b) => b.updatedAt - a.updatedAt);
      history.sort((a, b) => b.playedAt - a.playedAt);
      offlineCache.sort((a, b) => b.savedAt - a.savedAt);
      return { likes, albums, artists, playlists, history: history.slice(0, 500), offlineCache };
    } catch {
      return { likes: [], albums: [], artists: [], playlists: [], history: [], offlineCache: [] };
    }
  },
  async putLike(track: Track) {
    const db = await getDb();
    await db.put('likes', track);
  },
  async deleteLike(id: string) {
    const db = await getDb();
    await db.delete('likes', id);
  },
  async putAlbum(album: AlbumSummary & { savedAt: number }) {
    const db = await getDb();
    await db.put('albums', album);
  },
  async deleteAlbum(id: string) {
    const db = await getDb();
    await db.delete('albums', id);
  },
  async putArtist(artist: ArtistSummary & { followedAt: number }) {
    const db = await getDb();
    await db.put('artists', artist);
  },
  async deleteArtist(id: string) {
    const db = await getDb();
    await db.delete('artists', id);
  },
  async putPlaylist(playlist: LocalPlaylist) {
    const db = await getDb();
    await db.put('playlists', playlist);
  },
  async deletePlaylist(id: string) {
    const db = await getDb();
    await db.delete('playlists', id);
  },
  async putHistory(entry: HistoryEntry) {
    const db = await getDb();
    await db.put('history', entry);
  },
  async clearHistory() {
    const db = await getDb();
    await db.clear('history');
  },
  async putCacheEntry(entry: OfflineCacheEntry) {
    const db = await getDb();
    await db.put('offlineCache', entry);
  },
  async deleteCacheEntry(id: string) {
    const db = await getDb();
    await db.delete('offlineCache', id);
  },
  async clearCache() {
    const db = await getDb();
    await db.clear('offlineCache');
  },
  async clearAll() {
    const db = await getDb();
    await Promise.all([
      db.clear('likes'),
      db.clear('albums'),
      db.clear('artists'),
      db.clear('playlists'),
      db.clear('history'),
      db.clear('offlineCache'),
    ]);
  },
};
