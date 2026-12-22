import { useMemo, useRef, useState } from 'react';
import {
  Disc3,
  Grid,
  Heart,
  List,
  ListMusic,
  Mic2,
  Play,
  Plus,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useLibraryStore } from '../store/libraryStore';
import { usePlayerStore } from '../store/playerStore';
import { useQueueStore } from '../store/queueStore';
import { useUIStore } from '../store/uiStore';
import { formatArtists } from '../utils/format';
import { AlbumCard, ArtistCard, PlaylistCard, SongCard, SongRow } from '../components/music/MusicCards';
import { EmptyState } from '../components/ui/States';

type LibTab = 'overview' | 'favorites' | 'playlists' | 'albums' | 'artists';

function getTabFromPath(pathname: string): LibTab {
  if (pathname.endsWith('/favorites')) return 'favorites';
  if (pathname.endsWith('/playlists')) return 'playlists';
  if (pathname.endsWith('/albums')) return 'albums';
  if (pathname.endsWith('/artists')) return 'artists';
  return 'overview';
}

export function LibraryPage() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const tab = getTabFromPath(pathname);

  const likes = useLibraryStore((s) => s.likes);
  const albums = useLibraryStore((s) => s.albums);
  const artists = useLibraryStore((s) => s.artists);
  const playlists = useLibraryStore((s) => s.playlists);
  const createPlaylist = useLibraryStore((s) => s.createPlaylist);
  const importPlaylistJson = useLibraryStore((s) => s.importPlaylistJson);
  const toggleLike = useLibraryStore((s) => s.toggleLike);
  const playTrack = usePlayerStore((s) => s.playTrack);
  const addToQueue = useQueueStore((s) => s.addToQueue);
  const toast = useUIStore((s) => s.toast);

  const [query, setQuery] = useState('');
  const [viewMode, setViewMode] = useState<'list' | 'grid'>('list');
  const [sortBy, setSortBy] = useState<'recent' | 'title' | 'artist'>('recent');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [creating, setCreating] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const importRef = useRef<HTMLInputElement | null>(null);

  const filteredLikes = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = likes.filter(
      (t) => !q || t.title.toLowerCase().includes(q) || formatArtists(t.artists).toLowerCase().includes(q),
    );
    if (sortBy === 'title') return [...list].sort((a, b) => a.title.localeCompare(b.title));
    if (sortBy === 'artist') return [...list].sort((a, b) => formatArtists(a.artists).localeCompare(formatArtists(b.artists)));
    return list;
  }, [likes, query, sortBy]);

  const filteredPlaylists = useMemo(() => {
    const q = query.trim().toLowerCase();
    return playlists.filter((p) => !q || p.title.toLowerCase().includes(q));
  }, [playlists, query]);

  const filteredAlbums = useMemo(() => {
    const q = query.trim().toLowerCase();
    return albums.filter((a) => !q || a.title.toLowerCase().includes(q) || formatArtists(a.artists).toLowerCase().includes(q));
  }, [albums, query]);

  const filteredArtists = useMemo(() => {
    const q = query.trim().toLowerCase();
    return artists.filter((a) => !q || a.name.toLowerCase().includes(q));
  }, [artists, query]);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleCreatePlaylist = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) {
      toast('Enter a playlist title.', 'warning');
      return;
    }
    const created = await createPlaylist(newTitle, newDesc);
    setNewTitle('');
    setNewDesc('');
    setCreating(false);
    toast(`Created "${created.title}"`, 'success');
    navigate(`/playlist/local/${encodeURIComponent(created.id)}`);
  };

  const handleBatchQueue = () => {
    const chosen = filteredLikes.filter((t) => selectedIds.includes(t.id));
    chosen.forEach((t) => addToQueue(t));
    toast(`Added ${chosen.length} tracks to queue`, 'success');
    setSelectedIds([]);
  };

  const handleBatchUnlike = async () => {
    const chosen = filteredLikes.filter((t) => selectedIds.includes(t.id));
    for (const t of chosen) await toggleLike(t);
    toast(`Removed ${chosen.length} tracks from favorites`);
    setSelectedIds([]);
  };

  const TABS: Array<{ id: LibTab; label: string; to: string }> = [
    { id: 'overview', label: 'Overview', to: '/library' },
    { id: 'favorites', label: `Favorites (${likes.length})`, to: '/library/favorites' },
    { id: 'playlists', label: `Playlists (${playlists.length})`, to: '/library/playlists' },
    { id: 'albums', label: `Albums (${albums.length})`, to: '/library/albums' },
    { id: 'artists', label: `Artists (${artists.length})`, to: '/library/artists' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-[var(--text-main)]">Library</h1>
          <p className="text-sm text-[var(--text-secondary)] mt-1">Stored locally in your browser using IndexedDB</p>
        </div>
        <div className="flex items-center gap-2">
          <input
            ref={importRef}
            type="file"
            accept="application/json"
            className="hidden"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              const text = await file.text();
              const res = await importPlaylistJson(text);
              if (res) toast(`Imported playlist "${res.title}"`, 'success');
              else toast('Could not import playlist JSON.', 'error');
              e.target.value = '';
            }}
          />
          <button
            type="button"
            onClick={() => importRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] text-xs font-medium text-[var(--text-main)] hover:bg-[var(--bg-surface-elevated)] whitespace-nowrap"
          >
            <Upload className="w-3.5 h-3.5" />
            Import JSON
          </button>
          <button
            type="button"
            onClick={() => setCreating((v) => !v)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[var(--accent-primary)] text-[var(--accent-contrast)] text-xs font-semibold hover:opacity-90 whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            New playlist
          </button>
        </div>
      </div>

      {/* Create playlist inline form */}
      {creating && (
        <form
          onSubmit={(e) => void handleCreatePlaylist(e)}
          className="p-5 rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] space-y-3"
        >
          <h2 className="text-sm font-semibold text-[var(--text-main)]">Create local playlist</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="Playlist title"
              className="px-3.5 py-2.5 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface-elevated)] text-sm text-[var(--text-main)] placeholder:text-[var(--text-muted)]"
            />
            <input
              type="text"
              value={newDesc}
              onChange={(e) => setNewDesc(e.target.value)}
              placeholder="Optional description"
              className="px-3.5 py-2.5 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface-elevated)] text-sm text-[var(--text-main)] placeholder:text-[var(--text-muted)]"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setCreating(false)}
              className="px-3.5 py-2 text-xs text-[var(--text-secondary)] hover:text-[var(--text-main)]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-[var(--accent-primary)] text-[var(--accent-contrast)] text-xs font-semibold"
            >
              Create playlist
            </button>
          </div>
        </form>
      )}

      {/* Navigation Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
        {TABS.map((t) => (
          <Link
            key={t.id}
            to={t.to}
            className={`px-3.5 py-2 rounded-lg text-xs font-medium whitespace-nowrap transition-colors shrink-0 ${
              tab === t.id
                ? 'bg-[var(--accent-primary)] text-[var(--accent-contrast)]'
                : 'bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-main)]'
            }`}
          >
            {t.label}
          </Link>
        ))}
      </div>

      {/* Filter & View Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter your library..."
            aria-label="Filter library"
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs text-[var(--text-main)] placeholder:text-[var(--text-muted)]"
          />
        </div>
        <div className="flex items-center gap-2">
          {tab === 'favorites' && (
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as 'recent' | 'title' | 'artist')}
              aria-label="Sort tracks"
              className="px-3 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs text-[var(--text-main)]"
            >
              <option value="recent">Recently added</option>
              <option value="title">Title A–Z</option>
              <option value="artist">Artist A–Z</option>
            </select>
          )}
          <div className="flex items-center p-0.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
            <button
              type="button"
              onClick={() => setViewMode('list')}
              aria-label="List view"
              className={`p-1.5 rounded-md ${viewMode === 'list' ? 'bg-[var(--bg-surface-elevated)] text-[var(--text-main)]' : 'text-[var(--text-muted)]'}`}
            >
              <List className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              aria-label="Grid view"
              className={`p-1.5 rounded-md ${viewMode === 'grid' ? 'bg-[var(--bg-surface-elevated)] text-[var(--text-main)]' : 'text-[var(--text-muted)]'}`}
            >
              <Grid className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Batch action bar */}
      {selectedIds.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-xl border border-[var(--accent-primary)]/30 bg-[var(--accent-primary)]/10 text-xs">
          <span className="font-medium text-[var(--text-main)] tabular-nums">{selectedIds.length} selected</span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleBatchQueue}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--bg-surface-elevated)] text-[var(--text-main)] font-medium"
            >
              <Play className="w-3 h-3" /> Add to queue
            </button>
            <button
              type="button"
              onClick={() => void handleBatchUnlike()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-500/15 text-rose-400 font-medium"
            >
              <Trash2 className="w-3 h-3" /> Remove
            </button>
            <button
              type="button"
              onClick={() => setSelectedIds([])}
              className="px-2 py-1 text-[var(--text-secondary)] hover:text-[var(--text-main)]"
            >
              Clear
            </button>
          </div>
        </div>
      )}

      {/* Overview */}
      {tab === 'overview' && (
        <div className="space-y-8">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {[
              { label: 'Liked songs', count: likes.length, to: '/library/favorites', icon: Heart },
              { label: 'Playlists', count: playlists.length, to: '/library/playlists', icon: ListMusic },
              { label: 'Saved albums', count: albums.length, to: '/library/albums', icon: Disc3 },
              { label: 'Followed artists', count: artists.length, to: '/library/artists', icon: Mic2 },
            ].map(({ label, count, to, icon: Icon }) => (
              <Link
                key={label}
                to={to}
                className="p-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-elevated)] transition-colors space-y-2"
              >
                <Icon className="w-4 h-4 text-[var(--accent-primary)]" />
                <div>
                  <p className="text-2xl font-bold font-mono-num text-[var(--text-main)]">{count}</p>
                  <p className="text-xs text-[var(--text-secondary)]">{label}</p>
                </div>
              </Link>
            ))}
          </div>

          {filteredPlaylists.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-lg font-semibold text-[var(--text-main)]">Your playlists</h2>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6 gap-4">
                {filteredPlaylists.map((p) => (
                  <PlaylistCard
                    key={p.id}
                    playlist={{
                      id: p.id,
                      title: p.title,
                      itemCount: `${p.tracks.length} tracks`,
                      thumbnail: p.thumbnail || '',
                      isLocal: true,
                    }}
                  />
                ))}
              </div>
            </section>
          )}

          {filteredLikes.length > 0 && (
            <section className="space-y-2">
              <h2 className="text-lg font-semibold text-[var(--text-main)]">Recent favorites</h2>
              {filteredLikes.slice(0, 6).map((t, idx) => (
                <SongRow key={t.id} track={t} index={idx} queue={filteredLikes} />
              ))}
            </section>
          )}

          {likes.length === 0 && playlists.length === 0 && albums.length === 0 && artists.length === 0 && (
            <EmptyState
              icon={<Heart className="w-8 h-8" />}
              title="Your library is empty"
              description="Like songs, follow artists, save albums, or create playlists. Everything stays saved locally in this browser."
              action={
                <Link
                  to="/search"
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[var(--accent-primary)] text-[var(--accent-contrast)] text-xs font-semibold"
                >
                  Search music
                </Link>
              }
            />
          )}
        </div>
      )}

      {/* Favorites */}
      {tab === 'favorites' &&
        (filteredLikes.length === 0 ? (
          <EmptyState
            icon={<Heart className="w-8 h-8" />}
            title="No liked songs yet"
            description="Tap the heart icon on any track to save it here."
          />
        ) : (
          <div className="space-y-3">
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => void playTrack(filteredLikes[0], filteredLikes, 0)}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[var(--accent-primary)] text-[var(--accent-contrast)] text-xs font-semibold"
              >
                <Play className="w-3.5 h-3.5 fill-current" /> Play all
              </button>
            </div>
            {viewMode === 'grid' ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6 gap-4">
                {filteredLikes.map((t) => <SongCard key={t.id} track={t} queue={filteredLikes} />)}
              </div>
            ) : (
              <div className="space-y-0.5">
                {filteredLikes.map((t, idx) => (
                  <SongRow
                    key={t.id}
                    track={t}
                    index={idx}
                    queue={filteredLikes}
                    selected={selectedIds.includes(t.id)}
                    onToggleSelect={() => toggleSelect(t.id)}
                  />
                ))}
              </div>
            )}
          </div>
        ))}

      {/* Playlists */}
      {tab === 'playlists' &&
        (filteredPlaylists.length === 0 ? (
          <EmptyState
            icon={<ListMusic className="w-8 h-8" />}
            title="No local playlists yet"
            description="Create a playlist or import one from JSON to organize your favorite tracks."
          />
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6 gap-4">
            {filteredPlaylists.map((p) => (
              <PlaylistCard
                key={p.id}
                playlist={{
                  id: p.id,
                  title: p.title,
                  itemCount: `${p.tracks.length} tracks`,
                  thumbnail: p.thumbnail || '',
                  isLocal: true,
                }}
              />
            ))}
          </div>
        ))}

      {/* Albums */}
      {tab === 'albums' &&
        (filteredAlbums.length === 0 ? (
          <EmptyState
            icon={<Disc3 className="w-8 h-8" />}
            title="No saved albums yet"
            description="Save albums from Search or Explore to access them here."
          />
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6 gap-4">
            {filteredAlbums.map((a) => <AlbumCard key={a.id} album={a} />)}
          </div>
        ))}

      {/* Artists */}
      {tab === 'artists' &&
        (filteredArtists.length === 0 ? (
          <EmptyState
            icon={<Mic2 className="w-8 h-8" />}
            title="No followed artists yet"
            description="Follow artists to keep them pinned in your library and tailor local recommendations."
          />
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6 gap-4">
            {filteredArtists.map((ar) => <ArtistCard key={ar.id} artist={ar} />)}
          </div>
        ))}
    </div>
  );
}
