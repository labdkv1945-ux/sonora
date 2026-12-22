import { useEffect, useState } from 'react';
import { Bookmark, Check, Download, Play, Shuffle } from 'lucide-react';
import { useParams } from 'react-router-dom';
import type { AlbumDetail } from '../types/music';
import { fetchAlbumDetail } from '../services/innertube/api';
import { useLibraryStore } from '../store/libraryStore';
import { usePlayerStore } from '../store/playerStore';
import { useUIStore } from '../store/uiStore';
import { formatArtists, formatDuration, totalPlaylistDuration } from '../utils/format';
import { SongRow } from '../components/music/MusicCards';
import { ArtworkImage } from '../components/ui/ArtworkImage';
import { ErrorState, ListSkeleton } from '../components/ui/States';

export function AlbumPage() {
  const { id = '' } = useParams();
  const [album, setAlbum] = useState<AlbumDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const isSaved = useLibraryStore((s) => s.isAlbumSaved(id));
  const toggleSaveAlbum = useLibraryStore((s) => s.toggleSaveAlbum);
  const saveOfflineEntry = useLibraryStore((s) => s.saveOfflineEntry);
  const playTrack = usePlayerStore((s) => s.playTrack);
  const toast = useUIStore((s) => s.toast);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    fetchAlbumDetail(id)
      .then((data) => {
        if (active) setAlbum(data);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load album.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id]);

  if (loading) return <ListSkeleton rows={8} />;
  if (error || !album) {
    return <ErrorState title="Album unavailable" message={error || 'Album not found.'} />;
  }

  const totalSec = totalPlaylistDuration(album.tracks);

  return (
    <div className="space-y-8">
      <section className="flex flex-col sm:flex-row items-start sm:items-end gap-6 pb-6 border-b border-[var(--border-subtle)]">
        <div className="w-40 h-40 sm:w-52 sm:h-52 rounded-2xl overflow-hidden shrink-0 shadow-2xl">
          <ArtworkImage src={album.thumbnail} alt={album.title} rounded="rounded-2xl" className="w-full h-full" />
        </div>
        <div className="space-y-3 min-w-0">
          <p className="text-xs font-medium text-[var(--text-secondary)]">
            Album · {formatArtists(album.artists)}
            {album.year ? ` · ${album.year}` : ''}
            {` · ${album.trackCount} tracks`}
            {totalSec > 0 ? ` · ${formatDuration(totalSec)}` : ''}
          </p>
          <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-[var(--text-main)]">{album.title}</h1>
          {album.description && (
            <p className="text-sm text-[var(--text-secondary)] max-w-2xl line-clamp-3">{album.description}</p>
          )}
          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            {album.tracks.length > 0 && (
              <>
                <button
                  type="button"
                  onClick={() => void playTrack(album.tracks[0], album.tracks, 0)}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[var(--accent-primary)] text-[var(--accent-contrast)] text-xs font-semibold hover:opacity-90"
                >
                  <Play className="w-4 h-4 fill-current" />
                  Play album
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const shuffled = [...album.tracks].sort(() => Math.random() - 0.5);
                    void playTrack(shuffled[0], shuffled, 0);
                  }}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] text-xs font-medium text-[var(--text-main)] hover:bg-[var(--bg-surface-elevated)]"
                >
                  <Shuffle className="w-4 h-4" />
                  Shuffle
                </button>
              </>
            )}
            <button
              type="button"
              onClick={async () => {
                const now = await toggleSaveAlbum({
                  id: album.id,
                  title: album.title,
                  artists: album.artists,
                  year: album.year,
                  thumbnail: album.thumbnail,
                  trackCount: album.trackCount,
                });
                toast(now ? 'Album saved to library' : 'Removed from saved albums');
              }}
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border text-xs font-medium transition-colors ${
                isSaved
                  ? 'border-[var(--accent-primary)]/40 bg-[var(--accent-primary)]/12 text-[var(--accent-primary)]'
                  : 'border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-main)] hover:bg-[var(--bg-surface-elevated)]'
              }`}
            >
              {isSaved ? <Check className="w-4 h-4" /> : <Bookmark className="w-4 h-4" />}
              {isSaved ? 'Saved' : 'Save album'}
            </button>
            <button
              type="button"
              onClick={async () => {
                await saveOfflineEntry({
                  id: `album-${album.id}`,
                  kind: 'album',
                  title: album.title,
                  subtitle: formatArtists(album.artists),
                  thumbnail: album.thumbnail,
                  payload: album,
                });
                toast('Album metadata cached for offline browsing.', 'success');
              }}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-main)]"
            >
              <Download className="w-4 h-4" />
              Cache metadata
            </button>
          </div>
        </div>
      </section>

      <div className="space-y-0.5">
        {album.tracks.map((track, idx) => (
          <SongRow key={`${track.id}-${idx}`} track={track} index={idx} queue={album.tracks} />
        ))}
      </div>
    </div>
  );
}
