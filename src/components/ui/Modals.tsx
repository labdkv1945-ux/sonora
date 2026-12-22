import { useEffect, useRef, useState } from 'react';
import { FolderOpen, Link2, ListPlus, Plus, Search, X } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { fetchSuggestions } from '../../services/innertube/api';
import { useLibraryStore } from '../../store/libraryStore';
import { usePlayerStore } from '../../store/playerStore';
import { useUIStore } from '../../store/uiStore';
import { POPULAR_SEARCHES } from '../../utils/constants';

export function SearchCommandModal() {
  const open = useUIStore((s) => s.searchModalOpen);
  const setOpen = useUIStore((s) => s.setSearchModalOpen);
  const searchHistory = useLibraryStore((s) => s.searchHistory);
  const addSearchQuery = useLibraryStore((s) => s.addSearchQuery);
  const navigate = useNavigate();

  const [query, setQuery] = useState('');
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open) {
      setTimeout(() => inputRef.current?.focus(), 40);
    } else {
      setQuery('');
      setSuggestions([]);
    }
  }, [open]);

  useEffect(() => {
    if (!open || !query.trim()) {
      setSuggestions([]);
      return;
    }
    const timer = setTimeout(() => {
      void fetchSuggestions(query).then(setSuggestions);
    }, 220);
    return () => clearTimeout(timer);
  }, [query, open]);

  if (!open) return null;

  const submit = (q: string) => {
    const clean = q.trim();
    if (!clean) return;
    addSearchQuery(clean);
    setOpen(false);
    navigate(`/search?q=${encodeURIComponent(clean)}`);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Quick search"
      className="fixed inset-0 z-[75] flex items-start justify-center bg-black/60 backdrop-blur-sm pt-[12vh] px-4"
      onClick={() => setOpen(false)}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] shadow-2xl overflow-hidden"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            submit(query);
          }}
          className="flex items-center gap-3 px-4 py-3.5 border-b border-[var(--border-subtle)]"
        >
          <Search className="w-5 h-5 text-[var(--text-muted)] shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search songs, artists, albums, playlists..."
            className="flex-1 bg-transparent text-sm text-[var(--text-main)] placeholder:text-[var(--text-muted)] focus:outline-none"
          />
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label="Close search"
            className="p-1 text-[var(--text-muted)] hover:text-[var(--text-main)]"
          >
            <X className="w-4 h-4" />
          </button>
        </form>

        <div className="p-3 max-h-[55vh] overflow-y-auto custom-scroll space-y-4">
          {suggestions.length > 0 && (
            <div>
              <p className="px-2 pb-1.5 text-xs font-medium text-[var(--text-muted)]">Suggestions</p>
              {suggestions.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => submit(s)}
                  className="w-full flex items-center gap-2.5 px-3 py-2 text-sm text-left text-[var(--text-main)] rounded-lg hover:bg-[var(--bg-surface-elevated)]"
                >
                  <Search className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                  <span>{s}</span>
                </button>
              ))}
            </div>
          )}

          {suggestions.length === 0 && searchHistory.length > 0 && (
            <div>
              <p className="px-2 pb-1.5 text-xs font-medium text-[var(--text-muted)]">Recent searches</p>
              {searchHistory.slice(0, 6).map((h) => (
                <button
                  key={h}
                  type="button"
                  onClick={() => submit(h)}
                  className="w-full flex items-center justify-between px-3 py-2 text-sm text-left text-[var(--text-main)] rounded-lg hover:bg-[var(--bg-surface-elevated)]"
                >
                  <span>{h}</span>
                </button>
              ))}
            </div>
          )}

          {suggestions.length === 0 && (
            <div>
              <p className="px-2 pb-2 text-xs font-medium text-[var(--text-muted)]">Popular searches</p>
              <div className="flex flex-wrap gap-1.5 px-1">
                {POPULAR_SEARCHES.slice(0, 8).map((term) => (
                  <button
                    key={term}
                    type="button"
                    onClick={() => submit(term)}
                    className="px-3 py-1.5 rounded-lg text-xs font-medium bg-[var(--bg-surface-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-main)] hover:bg-[var(--bg-surface-hover)] transition-colors"
                  >
                    {term}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function AddToPlaylistModal() {
  const track = useUIStore((s) => s.addToPlaylistTrack);
  const setTrack = useUIStore((s) => s.setAddToPlaylistTrack);
  const toast = useUIStore((s) => s.toast);
  const playlists = useLibraryStore((s) => s.playlists);
  const createPlaylist = useLibraryStore((s) => s.createPlaylist);
  const addTrackToPlaylist = useLibraryStore((s) => s.addTrackToPlaylist);

  const [newName, setNewName] = useState('');

  if (!track) return null;

  const handleCreate = async () => {
    const clean = newName.trim();
    if (!clean) return;
    await createPlaylist(clean, '', [track]);
    setNewName('');
    toast(`Created "${clean}" with "${track.title}"`, 'success');
    setTrack(null);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Add to playlist"
      className="fixed inset-0 z-[75] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
      onClick={() => setTrack(null)}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-5 shadow-2xl space-y-4"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ListPlus className="w-4 h-4 text-[var(--accent-primary)]" />
            <h3 className="text-base font-semibold text-[var(--text-main)]">Add to playlist</h3>
          </div>
          <button
            type="button"
            onClick={() => setTrack(null)}
            aria-label="Close modal"
            className="p-1 text-[var(--text-muted)] hover:text-[var(--text-main)]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-xs text-[var(--text-secondary)] truncate">{track.title}</p>

        <div className="max-h-56 overflow-y-auto custom-scroll space-y-1">
          {playlists.length === 0 ? (
            <p className="text-xs text-[var(--text-muted)] py-4 text-center">No local playlists yet. Create one below.</p>
          ) : (
            playlists.map((pl) => {
              const hasTrack = pl.tracks.some((t) => t.id === track.id);
              return (
                <button
                  key={pl.id}
                  type="button"
                  disabled={hasTrack}
                  onClick={async () => {
                    await addTrackToPlaylist(pl.id, track);
                    toast(`Added to "${pl.title}"`, 'success');
                    setTrack(null);
                  }}
                  className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl hover:bg-[var(--bg-surface-elevated)] text-left disabled:opacity-50"
                >
                  <span className="text-sm font-medium text-[var(--text-main)] truncate">{pl.title}</span>
                  <span className="text-xs text-[var(--text-muted)] tabular-nums shrink-0">
                    {hasTrack ? 'Added' : `${pl.tracks.length} tracks`}
                  </span>
                </button>
              );
            })
          )}
        </div>

        <div className="flex items-center gap-2 pt-3 border-t border-[var(--border-subtle)]">
          <input
            type="text"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="New playlist name..."
            className="flex-1 px-3 py-2 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface-elevated)] text-xs text-[var(--text-main)] placeholder:text-[var(--text-muted)]"
          />
          <button
            type="button"
            onClick={() => void handleCreate()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[var(--accent-primary)] text-[var(--accent-contrast)] text-xs font-medium whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            Create
          </button>
        </div>
      </div>
    </div>
  );
}

export function SourceLoaderModal() {
  const open = useUIStore((s) => s.sourceLoaderOpen);
  const setOpen = useUIStore((s) => s.setSourceLoaderOpen);
  const toast = useUIStore((s) => s.toast);
  const loadLocalFiles = usePlayerStore((s) => s.loadLocalFiles);
  const loadDirectUrlTrack = usePlayerStore((s) => s.loadDirectUrlTrack);

  const [title, setTitle] = useState('');
  const [artist, setArtist] = useState('');
  const [url, setUrl] = useState('');
  const [lyrics, setLyrics] = useState('');
  const fileRef = useRef<HTMLInputElement | null>(null);

  if (!open) return null;

  const handleSubmitUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!url.trim()) {
      toast('Enter an authorized direct audio URL (https://...).', 'warning');
      return;
    }
    try {
      const parsed = new URL(url.trim());
      if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') throw new Error('Invalid protocol');
    } catch {
      toast('Please enter a valid http(s) audio URL.', 'error');
      return;
    }
    await loadDirectUrlTrack({ title, artist, url, customLyrics: lyrics });
    setTitle('');
    setArtist('');
    setUrl('');
    setLyrics('');
    setOpen(false);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Load audio source"
      className="fixed inset-0 z-[75] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
      onClick={() => setOpen(false)}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-6 shadow-2xl space-y-5"
      >
        <div className="flex items-center justify-between">
          <h3 className="text-base font-semibold text-[var(--text-main)]">Load Audio Source</h3>
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label="Close modal"
            className="p-1 text-[var(--text-muted)] hover:text-[var(--text-main)]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
          Play local audio files from your device with full Web Audio 10-band EQ and real-time visualization, or open an authorized direct audio stream URL.
        </p>

        <div className="p-4 rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface-elevated)]/40 text-center">
          <input
            ref={fileRef}
            type="file"
            accept="audio/*"
            multiple
            className="hidden"
            onChange={async (e) => {
              if (e.target.files?.length) {
                await loadLocalFiles(e.target.files);
                setOpen(false);
              }
            }}
          />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[var(--accent-primary)] text-[var(--accent-contrast)] text-xs font-semibold hover:opacity-90"
          >
            <FolderOpen className="w-4 h-4" />
            Choose local audio files
          </button>
          <p className="text-[11px] text-[var(--text-muted)] mt-2">MP3, FLAC, WAV, M4A, OGG, Opus — processed entirely in your browser</p>
        </div>

        <form onSubmit={(e) => void handleSubmitUrl(e)} className="space-y-3 pt-2 border-t border-[var(--border-subtle)]">
          <div className="flex items-center gap-2 text-xs font-semibold text-[var(--text-main)]">
            <Link2 className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
            Direct Stream URL
          </div>
          <input
            type="url"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://example.com/audio.mp3"
            className="w-full px-3 py-2 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface-elevated)] text-xs text-[var(--text-main)] placeholder:text-[var(--text-muted)]"
          />
          <div className="grid grid-cols-2 gap-2.5">
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Track title"
              className="px-3 py-2 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface-elevated)] text-xs text-[var(--text-main)] placeholder:text-[var(--text-muted)]"
            />
            <input
              type="text"
              value={artist}
              onChange={(e) => setArtist(e.target.value)}
              placeholder="Artist name"
              className="px-3 py-2 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface-elevated)] text-xs text-[var(--text-main)] placeholder:text-[var(--text-muted)]"
            />
          </div>
          <textarea
            value={lyrics}
            onChange={(e) => setLyrics(e.target.value)}
            rows={3}
            placeholder="Optional LRC synchronized lyrics..."
            className="w-full px-3 py-2 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface-elevated)] text-xs font-mono-num text-[var(--text-main)] placeholder:text-[var(--text-muted)] resize-none"
          />
          <div className="flex justify-end">
            <button
              type="submit"
              className="px-4 py-2 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface-elevated)] hover:bg-[var(--bg-surface-hover)] text-xs font-medium text-[var(--text-main)]"
            >
              Load & play stream
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
