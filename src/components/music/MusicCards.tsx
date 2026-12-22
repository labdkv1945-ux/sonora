import { Heart, ListPlus, MoreHorizontal, Pause, Play, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import type { AlbumSummary, ArtistSummary, PlaylistSummary, Track } from '../../types/music';
import { useLibraryStore } from '../../store/libraryStore';
import { usePlayerStore } from '../../store/playerStore';
import { useQueueStore } from '../../store/queueStore';
import { useUIStore } from '../../store/uiStore';
import { formatArtists, formatDuration } from '../../utils/format';
import { ArtworkImage } from '../ui/ArtworkImage';

function TrackActionMenu({
  track,
  onClose,
  onRemove,
  removeLabel,
}: {
  track: Track;
  onClose: () => void;
  onRemove?: () => void;
  removeLabel?: string;
}) {
  const addToQueue = useQueueStore((s) => s.addToQueue);
  const playNext = useQueueStore((s) => s.playNext);
  const toggleLike = useLibraryStore((s) => s.toggleLike);
  const isLiked = useLibraryStore((s) => s.isLiked(track.id));
  const setAddToPlaylistTrack = useUIStore((s) => s.setAddToPlaylistTrack);
  const toast = useUIStore((s) => s.toast);

  return (
    <div
      className="fixed inset-0 z-[70]"
      onClick={onClose}
    >
      <div
        role="menu"
        onClick={(e) => e.stopPropagation()}
        className="absolute right-4 top-1/2 -translate-y-1/2 sm:fixed sm:right-6 sm:bottom-24 sm:top-auto sm:translate-y-0 w-56 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface-elevated)] p-1.5 shadow-2xl"
      >
        <div className="px-3 py-2 border-b border-[var(--border-subtle)] mb-1">
          <p className="text-xs font-semibold text-[var(--text-main)] truncate">{track.title}</p>
          <p className="text-[11px] text-[var(--text-secondary)] truncate">{formatArtists(track.artists)}</p>
        </div>
        <button
          type="button"
          role="menuitem"
          onClick={() => {
            playNext(track);
            toast(`Playing "${track.title}" next`);
            onClose();
          }}
          className="w-full flex items-center gap-2.5 px-3 py-2 text-xs text-[var(--text-main)] hover:bg-[var(--bg-surface-hover)] rounded-lg transition-colors text-left"
        >
          <Play className="w-3.5 h-3.5" /> Play next
        </button>
        <button
          type="button"
          role="menuitem"
          onClick={() => {
            addToQueue(track);
            toast(`Added "${track.title}" to queue`);
            onClose();
          }}
          className="w-full flex items-center gap-2.5 px-3 py-2 text-xs text-[var(--text-main)] hover:bg-[var(--bg-surface-hover)] rounded-lg transition-colors text-left"
        >
          <Plus className="w-3.5 h-3.5" /> Add to queue
        </button>
        <button
          type="button"
          role="menuitem"
          onClick={() => {
            setAddToPlaylistTrack(track);
            onClose();
          }}
          className="w-full flex items-center gap-2.5 px-3 py-2 text-xs text-[var(--text-main)] hover:bg-[var(--bg-surface-hover)] rounded-lg transition-colors text-left"
        >
          <ListPlus className="w-3.5 h-3.5" /> Add to playlist
        </button>
        <button
          type="button"
          role="menuitem"
          onClick={async () => {
            const added = await toggleLike(track);
            toast(added ? 'Saved to favorites' : 'Removed from favorites');
            onClose();
          }}
          className="w-full flex items-center gap-2.5 px-3 py-2 text-xs text-[var(--text-main)] hover:bg-[var(--bg-surface-hover)] rounded-lg transition-colors text-left"
        >
          <Heart className={`w-3.5 h-3.5 ${isLiked ? 'fill-[var(--accent-primary)] text-[var(--accent-primary)]' : ''}`} />
          {isLiked ? 'Remove from favorites' : 'Add to favorites'}
        </button>
        {onRemove && (
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              onRemove();
              onClose();
            }}
            className="w-full flex items-center gap-2.5 px-3 py-2 text-xs text-rose-400 hover:bg-rose-500/10 rounded-lg transition-colors text-left mt-1 border-t border-[var(--border-subtle)] pt-2"
          >
            <Trash2 className="w-3.5 h-3.5" /> {removeLabel || 'Remove'}
          </button>
        )}
      </div>
    </div>
  );
}

export function SongCard({ track, queue }: { track: Track; queue?: Track[] }) {
  const playTrack = usePlayerStore((s) => s.playTrack);
  const currentId = usePlayerStore((s) => s.currentTrack?.id);
  const isPlaying = usePlayerStore((s) => s.isPlaying);
  const togglePlayPause = usePlayerStore((s) => s.togglePlayPause);
  const isLiked = useLibraryStore((s) => s.isLiked(track.id));
  const toggleLike = useLibraryStore((s) => s.toggleLike);
  const toast = useUIStore((s) => s.toast);
  const [menuOpen, setMenuOpen] = useState(false);

  const isCurrent = currentId === track.id;

  const handlePlay = () => {
    if (isCurrent) void togglePlayPause();
    else void playTrack(track, queue);
  };

  return (
    <article className="group flex flex-col gap-2.5 p-3 rounded-2xl bg-[var(--bg-surface)]/70 hover:bg-[var(--bg-surface)] border border-transparent hover:border-[var(--border-subtle)] transition-all">
      <div className="relative aspect-square w-full overflow-hidden rounded-xl">
        <ArtworkImage src={track.thumbnail} alt={track.title} className="w-full h-full transition-transform duration-300 group-hover:scale-[1.03]" />
        <button
          type="button"
          onClick={handlePlay}
          aria-label={isCurrent && isPlaying ? `Pause ${track.title}` : `Play ${track.title}`}
          className={`absolute bottom-2.5 right-2.5 w-10 h-10 rounded-full flex items-center justify-center bg-[var(--accent-primary)] text-[var(--accent-contrast)] shadow-lg transition-all ${
            isCurrent ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-2 group-hover:opacity-100 group-hover:translate-y-0 focus-visible:opacity-100 focus-visible:translate-y-0'
          }`}
        >
          {isCurrent && isPlaying ? <Pause className="w-4 h-4 fill-current" /> : <Play className="w-4 h-4 fill-current ml-0.5" />}
        </button>
      </div>

      <div className="min-w-0 flex-1">
        <button
          type="button"
          onClick={handlePlay}
          className={`text-left text-sm font-semibold truncate block w-full hover:underline ${
            isCurrent ? 'text-[var(--accent-primary)]' : 'text-[var(--text-main)]'
          }`}
        >
          {track.title}
        </button>
        <p className="text-xs text-[var(--text-secondary)] truncate mt-0.5">
          {formatArtists(track.artists)}
          {track.durationText ? ` · ${track.durationText}` : ''}
        </p>
      </div>

      <div className="flex items-center justify-between pt-0.5">
        <button
          type="button"
          onClick={async () => {
            const liked = await toggleLike(track);
            toast(liked ? 'Added to favorites' : 'Removed from favorites');
          }}
          aria-label={isLiked ? `Remove ${track.title} from favorites` : `Add ${track.title} to favorites`}
          className={`p-1.5 rounded-lg transition-colors ${
            isLiked ? 'text-[var(--accent-primary)]' : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
          }`}
        >
          <Heart className={`w-4 h-4 ${isLiked ? 'fill-current' : ''}`} />
        </button>
        <button
          type="button"
          onClick={() => setMenuOpen(true)}
          aria-label={`More options for ${track.title}`}
          className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-main)] transition-colors"
        >
          <MoreHorizontal className="w-4 h-4" />
        </button>
      </div>
      {menuOpen && <TrackActionMenu track={track} onClose={() => setMenuOpen(false)} />}
    </article>
  );
}

export function SongRow({
  track,
  index,
  queue,
  onRemove,
  removeLabel,
  selected,
  onToggleSelect,
}: {
  track: Track;
  index?: number;
  queue?: Track[];
  onRemove?: () => void;
  removeLabel?: string;
  selected?: boolean;
  onToggleSelect?: () => void;
}) {
  const playTrack = usePlayerStore((s) => s.playTrack);
  const currentId = usePlayerStore((s) => s.currentTrack?.id);
  const isPlaying = usePlayerStore((s) => s.isPlaying);
  const togglePlayPause = usePlayerStore((s) => s.togglePlayPause);
  const isLiked = useLibraryStore((s) => s.isLiked(track.id));
  const toggleLike = useLibraryStore((s) => s.toggleLike);
  const toast = useUIStore((s) => s.toast);
  const [menuOpen, setMenuOpen] = useState(false);

  const isCurrent = currentId === track.id;

  const handlePlay = () => {
    if (isCurrent) void togglePlayPause();
    else void playTrack(track, queue, index);
  };

  return (
    <div
      className={`group flex items-center gap-3 px-2.5 rounded-xl transition-colors min-h-[var(--row-height)] ${
        selected
          ? 'bg-[var(--accent-primary)]/12'
          : isCurrent
            ? 'bg-[var(--bg-surface-elevated)]/80'
            : 'hover:bg-[var(--bg-surface)]'
      }`}
    >
      {onToggleSelect && (
        <input
          type="checkbox"
          checked={Boolean(selected)}
          onChange={onToggleSelect}
          aria-label={`Select ${track.title}`}
          className="w-4 h-4 accent-[var(--accent-primary)] shrink-0"
        />
      )}

      {typeof index === 'number' && !onToggleSelect && (
        <span className="hidden sm:inline-block w-6 text-center text-xs font-mono-num text-[var(--text-muted)] shrink-0">
          {index + 1}
        </span>
      )}

      <button
        type="button"
        onClick={handlePlay}
        aria-label={isCurrent && isPlaying ? `Pause ${track.title}` : `Play ${track.title}`}
        className="relative w-10 h-10 rounded-lg overflow-hidden shrink-0"
      >
        <ArtworkImage src={track.thumbnail} alt={track.title} rounded="rounded-lg" className="w-full h-full" />
        <span
          className={`absolute inset-0 flex items-center justify-center bg-black/55 text-white transition-opacity ${
            isCurrent ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
          }`}
        >
          {isCurrent && isPlaying ? <Pause className="w-4 h-4 fill-current" /> : <Play className="w-4 h-4 fill-current ml-0.5" />}
        </span>
      </button>

      <div className="min-w-0 flex-1">
        <button
          type="button"
          onClick={handlePlay}
          className={`text-left text-sm font-medium truncate block max-w-full hover:underline ${
            isCurrent ? 'text-[var(--accent-primary)]' : 'text-[var(--text-main)]'
          }`}
        >
          {track.title}
        </button>
        <div className="flex items-center gap-1.5 text-xs text-[var(--text-secondary)] truncate mt-0.5">
          {track.artists.map((a, i) => (
            <span key={`${a.name}-${i}`} className="truncate">
              {i > 0 && ', '}
              {a.id ? (
                <Link to={`/artist/${encodeURIComponent(a.id)}`} className="hover:text-[var(--text-main)] hover:underline">
                  {a.name}
                </Link>
              ) : (
                a.name
              )}
            </span>
          ))}
          {track.album?.name && (
            <>
              <span aria-hidden="true">·</span>
              {track.album.id ? (
                <Link to={`/album/${encodeURIComponent(track.album.id)}`} className="hidden md:inline truncate hover:text-[var(--text-main)] hover:underline">
                  {track.album.name}
                </Link>
              ) : (
                <span className="hidden md:inline truncate">{track.album.name}</span>
              )}
            </>
          )}
        </div>
      </div>

      <span className="hidden sm:inline text-xs font-mono-num text-[var(--text-muted)] shrink-0 w-12 text-right">
        {track.durationText || (track.durationSeconds ? formatDuration(track.durationSeconds) : '—')}
      </span>

      <button
        type="button"
        onClick={async () => {
          const liked = await toggleLike(track);
          toast(liked ? 'Added to favorites' : 'Removed from favorites');
        }}
        aria-label={isLiked ? `Remove ${track.title} from favorites` : `Add ${track.title} to favorites`}
        className={`p-2 rounded-lg transition-colors shrink-0 ${
          isLiked ? 'text-[var(--accent-primary)]' : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
        }`}
      >
        <Heart className={`w-4 h-4 ${isLiked ? 'fill-current' : ''}`} />
      </button>

      <button
        type="button"
        onClick={() => setMenuOpen(true)}
        aria-label={`More options for ${track.title}`}
        className="p-2 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-main)] transition-colors shrink-0"
      >
        <MoreHorizontal className="w-4 h-4" />
      </button>

      {menuOpen && (
        <TrackActionMenu
          track={track}
          onClose={() => setMenuOpen(false)}
          onRemove={onRemove}
          removeLabel={removeLabel}
        />
      )}
    </div>
  );
}

export function AlbumCard({ album }: { album: AlbumSummary }) {
  return (
    <Link
      to={`/album/${encodeURIComponent(album.id)}`}
      className="group flex flex-col gap-2.5 p-3 rounded-2xl bg-[var(--bg-surface)]/70 hover:bg-[var(--bg-surface)] border border-transparent hover:border-[var(--border-subtle)] transition-all"
    >
      <div className="aspect-square w-full overflow-hidden rounded-xl">
        <ArtworkImage src={album.thumbnail} alt={album.title} className="w-full h-full transition-transform duration-300 group-hover:scale-[1.03]" />
      </div>
      <div className="min-w-0">
        <p className="text-sm font-semibold text-[var(--text-main)] truncate">{album.title}</p>
        <p className="text-xs text-[var(--text-secondary)] truncate mt-0.5">
          {album.type || 'Album'} · {formatArtists(album.artists)}
          {album.year ? ` · ${album.year}` : ''}
        </p>
      </div>
    </Link>
  );
}

export function ArtistCard({ artist }: { artist: ArtistSummary }) {
  return (
    <Link
      to={`/artist/${encodeURIComponent(artist.id)}`}
      className="group flex flex-col items-center text-center gap-2.5 p-3 rounded-2xl bg-[var(--bg-surface)]/70 hover:bg-[var(--bg-surface)] border border-transparent hover:border-[var(--border-subtle)] transition-all"
    >
      <div className="aspect-square w-full max-w-[160px] overflow-hidden rounded-full">
        <ArtworkImage
          src={artist.thumbnail}
          alt={artist.name}
          isArtist
          rounded="rounded-full"
          className="w-full h-full transition-transform duration-300 group-hover:scale-[1.04]"
        />
      </div>
      <div className="min-w-0 w-full">
        <p className="text-sm font-semibold text-[var(--text-main)] truncate">{artist.name}</p>
        <p className="text-xs text-[var(--text-secondary)] truncate mt-0.5">{artist.subscribers || 'Artist'}</p>
      </div>
    </Link>
  );
}

export function PlaylistCard({ playlist }: { playlist: PlaylistSummary }) {
  const to = playlist.isLocal ? `/playlist/local/${encodeURIComponent(playlist.id)}` : `/playlist/${encodeURIComponent(playlist.id)}`;
  return (
    <Link
      to={to}
      className="group flex flex-col gap-2.5 p-3 rounded-2xl bg-[var(--bg-surface)]/70 hover:bg-[var(--bg-surface)] border border-transparent hover:border-[var(--border-subtle)] transition-all"
    >
      <div className="aspect-square w-full overflow-hidden rounded-xl">
        <ArtworkImage src={playlist.thumbnail} alt={playlist.title} className="w-full h-full transition-transform duration-300 group-hover:scale-[1.03]" />
      </div>
      <div className="min-w-0">
        <p className="text-sm font-semibold text-[var(--text-main)] truncate">{playlist.title}</p>
        <p className="text-xs text-[var(--text-secondary)] truncate mt-0.5">
          {playlist.isLocal ? 'Local playlist' : playlist.author || 'Playlist'}
          {playlist.itemCount ? ` · ${playlist.itemCount}` : ''}
        </p>
      </div>
    </Link>
  );
}
