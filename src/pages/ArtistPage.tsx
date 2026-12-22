import { useEffect, useState } from 'react';
import { Check, Play, Shuffle, UserPlus } from 'lucide-react';
import { useParams } from 'react-router-dom';
import type { ArtistDetail } from '../types/music';
import { fetchArtistDetail } from '../services/innertube/api';
import { useLibraryStore } from '../store/libraryStore';
import { usePlayerStore } from '../store/playerStore';
import { useQueueStore } from '../store/queueStore';
import { useUIStore } from '../store/uiStore';
import { AlbumCard, ArtistCard, SongRow } from '../components/music/MusicCards';
import { ArtworkImage } from '../components/ui/ArtworkImage';
import { ErrorState, ListSkeleton } from '../components/ui/States';

export function ArtistPage() {
  const { id = '' } = useParams();
  const [artist, setArtist] = useState<ArtistDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const isFollowed = useLibraryStore((s) => s.isArtistFollowed(id));
  const toggleFollow = useLibraryStore((s) => s.toggleFollowArtist);
  const playTrack = usePlayerStore((s) => s.playTrack);
  const toast = useUIStore((s) => s.toast);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    fetchArtistDetail(id)
      .then((data) => {
        if (active) setArtist(data);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load artist.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id]);

  if (loading) return <ListSkeleton rows={8} />;
  if (error || !artist) {
    return <ErrorState title="Artist unavailable" message={error || 'Artist not found.'} />;
  }

  const handlePlayAll = (shuffleMode = false) => {
    if (artist.topSongs.length === 0) return;
    const list = shuffleMode ? [...artist.topSongs].sort(() => Math.random() - 0.5) : artist.topSongs;
    if (shuffleMode && !useQueueStore.getState().shuffle) useQueueStore.getState().toggleShuffle();
    void playTrack(list[0], list, 0);
  };

  return (
    <div className="space-y-10">
      <section className="flex flex-col sm:flex-row items-start sm:items-end gap-6 pb-6 border-b border-[var(--border-subtle)]">
        <div className="w-32 h-32 sm:w-44 sm:h-44 rounded-full overflow-hidden shrink-0 shadow-xl">
          <ArtworkImage src={artist.thumbnail} alt={artist.name} isArtist rounded="rounded-full" className="w-full h-full" />
        </div>
        <div className="space-y-3 min-w-0">
          <div>
            <p className="text-xs font-medium text-[var(--text-secondary)]">Artist{artist.subscribers ? ` · ${artist.subscribers}` : ''}</p>
            <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-[var(--text-main)] mt-1">{artist.name}</h1>
          </div>
          {artist.description && (
            <p className="text-sm text-[var(--text-secondary)] max-w-2xl line-clamp-3">{artist.description}</p>
          )}
          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            {artist.topSongs.length > 0 && (
              <>
                <button
                  type="button"
                  onClick={() => handlePlayAll(false)}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[var(--accent-primary)] text-[var(--accent-contrast)] text-xs font-semibold hover:opacity-90"
                >
                  <Play className="w-4 h-4 fill-current" />
                  Play all
                </button>
                <button
                  type="button"
                  onClick={() => handlePlayAll(true)}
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
                const now = await toggleFollow({ id: artist.id, name: artist.name, thumbnail: artist.thumbnail, subscribers: artist.subscribers });
                toast(now ? `Following ${artist.name}` : `Unfollowed ${artist.name}`);
              }}
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border text-xs font-medium transition-colors ${
                isFollowed
                  ? 'border-[var(--accent-primary)]/40 bg-[var(--accent-primary)]/12 text-[var(--accent-primary)]'
                  : 'border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-main)] hover:bg-[var(--bg-surface-elevated)]'
              }`}
            >
              {isFollowed ? <Check className="w-4 h-4" /> : <UserPlus className="w-4 h-4" />}
              {isFollowed ? 'Following' : 'Follow'}
            </button>
          </div>
        </div>
      </section>

      {artist.topSongs.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-xl font-bold text-[var(--text-main)]">Popular songs</h2>
          <div className="space-y-0.5">
            {artist.topSongs.map((track, idx) => (
              <SongRow key={`${track.id}-${idx}`} track={track} index={idx} queue={artist.topSongs} />
            ))}
          </div>
        </section>
      )}

      {artist.albums.length > 0 && (
        <section className="space-y-4">
          <h2 className="text-xl font-bold text-[var(--text-main)]">Albums</h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6 gap-4">
            {artist.albums.map((a) => <AlbumCard key={a.id} album={a} />)}
          </div>
        </section>
      )}

      {artist.singles.length > 0 && (
        <section className="space-y-4">
          <h2 className="text-xl font-bold text-[var(--text-main)]">Singles & EPs</h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6 gap-4">
            {artist.singles.map((a) => <AlbumCard key={a.id} album={a} />)}
          </div>
        </section>
      )}

      {artist.relatedArtists.length > 0 && (
        <section className="space-y-4">
          <h2 className="text-xl font-bold text-[var(--text-main)]">Related artists</h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6 gap-4">
            {artist.relatedArtists.map((ar) => <ArtistCard key={ar.id} artist={ar} />)}
          </div>
        </section>
      )}
    </div>
  );
}
