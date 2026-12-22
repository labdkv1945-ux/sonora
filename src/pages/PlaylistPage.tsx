import { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Download,
  Edit3,
  Play,
  Save,
  Shuffle,
  Trash2,
} from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import type { PlaylistDetail } from '../types/music';
import { fetchPlaylistDetail } from '../services/innertube/api';
import { useLibraryStore } from '../store/libraryStore';
import { usePlayerStore } from '../store/playerStore';
import { useUIStore } from '../store/uiStore';
import { formatDuration, sanitizeFileName, totalPlaylistDuration } from '../utils/format';
import { SongRow } from '../components/music/MusicCards';
import { ArtworkImage } from '../components/ui/ArtworkImage';
import { EmptyState, ErrorState, ListSkeleton } from '../components/ui/States';

export function PlaylistPage({ isLocal = false }: { isLocal?: boolean }) {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const localPlaylist = useLibraryStore((s) => s.playlists.find((p) => p.id === id));
  const updatePlaylist = useLibraryStore((s) => s.updatePlaylist);
  const deletePlaylist = useLibraryStore((s) => s.deletePlaylist);
  const removeTrackFromPlaylist = useLibraryStore((s) => s.removeTrackFromPlaylist);
  const reorderPlaylistTracks = useLibraryStore((s) => s.reorderPlaylistTracks);
  const saveOfflineEntry = useLibraryStore((s) => s.saveOfflineEntry);
  const playTrack = usePlayerStore((s) => s.playTrack);
  const toast = useUIStore((s) => s.toast);

  const [remote, setRemote] = useState<PlaylistDetail | null>(null);
  const [loading, setLoading] = useState(!isLocal);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [titleDraft, setTitleDraft] = useState('');
  const [descDraft, setDescDraft] = useState('');

  useEffect(() => {
    if (isLocal) {
      setLoading(false);
      return;
    }
    let active = true;
    setLoading(true);
    setError(null);
    fetchPlaylistDetail(id)
      .then((d) => {
        if (active) setRemote(d);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load playlist.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id, isLocal]);

  if (loading) return <ListSkeleton rows={8} />;

  if (isLocal && !localPlaylist) {
    return (
      <EmptyState
        title="Local playlist not found"
        description="This playlist may have been deleted from your browser storage."
      />
    );
  }

  if (!isLocal && (error || !remote)) {
    return <ErrorState title="Playlist unavailable" message={error || 'Playlist could not be loaded.'} />;
  }

  const title = isLocal ? localPlaylist!.title : remote!.title;
  const description = isLocal ? localPlaylist!.description : remote!.description;
  const thumbnail = isLocal ? localPlaylist!.thumbnail || localPlaylist!.tracks[0]?.thumbnail : remote!.thumbnail;
  const tracks = isLocal ? localPlaylist!.tracks : remote!.tracks;
  const author = isLocal ? 'Local playlist' : remote!.author || 'YouTube Music playlist';
  const totalSec = totalPlaylistDuration(tracks);

  const handleExport = () => {
    const payload = { title, description, tracks, exportedAt: new Date().toISOString() };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${sanitizeFileName(title)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast('Playlist exported as JSON.', 'success');
  };

  return (
    <div className="space-y-8">
      <section className="flex flex-col sm:flex-row items-start sm:items-end gap-6 pb-6 border-b border-[var(--border-subtle)]">
        <div className="w-40 h-40 sm:w-52 sm:h-52 rounded-2xl overflow-hidden shrink-0 shadow-2xl">
          <ArtworkImage src={thumbnail} alt={title} rounded="rounded-2xl" className="w-full h-full" />
        </div>
        <div className="space-y-3 min-w-0 flex-1">
          <p className="text-xs font-medium text-[var(--text-secondary)]">
            {author} · {tracks.length} {tracks.length === 1 ? 'track' : 'tracks'}
            {totalSec > 0 ? ` · ${formatDuration(totalSec)}` : ''}
          </p>

          {editing && isLocal ? (
            <div className="space-y-2.5 max-w-lg">
              <input
                type="text"
                value={titleDraft}
                onChange={(e) => setTitleDraft(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] text-lg font-bold text-[var(--text-main)]"
              />
              <input
                type="text"
                value={descDraft}
                onChange={(e) => setDescDraft(e.target.value)}
                placeholder="Playlist description"
                className="w-full px-3.5 py-2 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] text-xs text-[var(--text-main)]"
              />
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    await updatePlaylist(id, { title: titleDraft.trim() || title, description: descDraft });
                    setEditing(false);
                    toast('Playlist updated.', 'success');
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[var(--accent-primary)] text-[var(--accent-contrast)] text-xs font-semibold"
                >
                  <Save className="w-3.5 h-3.5" /> Save
                </button>
                <button
                  type="button"
                  onClick={() => setEditing(false)}
                  className="px-3 py-2 text-xs text-[var(--text-secondary)]"
                >
                  Cancel
                </button>
              </div>
            </div>
          ) : (
            <>
              <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-[var(--text-main)]">{title}</h1>
              {description && <p className="text-sm text-[var(--text-secondary)] max-w-2xl">{description}</p>}
            </>
          )}

          <div className="flex flex-wrap items-center gap-2 pt-1">
            {tracks.length > 0 && (
              <>
                <button
                  type="button"
                  onClick={() => void playTrack(tracks[0], tracks, 0)}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[var(--accent-primary)] text-[var(--accent-contrast)] text-xs font-semibold hover:opacity-90"
                >
                  <Play className="w-4 h-4 fill-current" /> Play
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const sh = [...tracks].sort(() => Math.random() - 0.5);
                    void playTrack(sh[0], sh, 0);
                  }}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] text-xs font-medium text-[var(--text-main)] hover:bg-[var(--bg-surface-elevated)]"
                >
                  <Shuffle className="w-4 h-4" /> Shuffle
                </button>
              </>
            )}

            <button
              type="button"
              onClick={handleExport}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-main)]"
            >
              <Download className="w-4 h-4" /> Export JSON
            </button>

            {!isLocal && remote && (
              <button
                type="button"
                onClick={async () => {
                  await saveOfflineEntry({
                    id: `pl-${remote.id}`,
                    kind: 'playlist',
                    title: remote.title,
                    subtitle: `${remote.tracks.length} tracks`,
                    thumbnail: remote.thumbnail,
                    payload: remote,
                  });
                  toast('Playlist metadata cached offline.', 'success');
                }}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-main)]"
              >
                <Save className="w-4 h-4" /> Cache offline
              </button>
            )}

            {isLocal && !editing && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setTitleDraft(title);
                    setDescDraft(description || '');
                    setEditing(true);
                  }}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-main)]"
                >
                  <Edit3 className="w-4 h-4" /> Edit
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await deletePlaylist(id);
                    toast('Playlist deleted.');
                    navigate('/library/playlists');
                  }}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-rose-500/25 bg-rose-500/10 text-xs font-medium text-rose-400 hover:bg-rose-500/20"
                >
                  <Trash2 className="w-4 h-4" /> Delete
                </button>
              </>
            )}
          </div>
        </div>
      </section>

      {tracks.length === 0 ? (
        <EmptyState
          title="No tracks in this playlist"
          description="Add tracks from Search, Explore, or your Favorites using the more options menu."
        />
      ) : (
        <div className="space-y-0.5">
          {tracks.map((track, idx) => (
            <div key={`${track.id}-${idx}`} className="flex items-center gap-1">
              {isLocal && (
                <div className="hidden sm:flex flex-col shrink-0">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => void reorderPlaylistTracks(id, idx, idx - 1)}
                    aria-label={`Move ${track.title} up`}
                    className="p-0.5 text-[var(--text-muted)] hover:text-[var(--text-main)] disabled:opacity-25"
                  >
                    <ArrowUp className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === tracks.length - 1}
                    onClick={() => void reorderPlaylistTracks(id, idx, idx + 1)}
                    aria-label={`Move ${track.title} down`}
                    className="p-0.5 text-[var(--text-muted)] hover:text-[var(--text-main)] disabled:opacity-25"
                  >
                    <ArrowDown className="w-3 h-3" />
                  </button>
                </div>
              )}
              <div className="flex-1 min-w-0">
                <SongRow
                  track={track}
                  index={idx}
                  queue={tracks}
                  onRemove={isLocal ? () => void removeTrackFromPlaylist(id, track.id) : undefined}
                  removeLabel="Remove from playlist"
                />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
