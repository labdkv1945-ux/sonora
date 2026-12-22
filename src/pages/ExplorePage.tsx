import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import type { HomeSection, MoodCategory, Track } from '../types/music';
import { fetchExploreFeed } from '../services/innertube/api';
import { APP_IMAGES } from '../utils/constants';
import { AlbumCard, ArtistCard, PlaylistCard, SongCard, SongRow } from '../components/music/MusicCards';
import { ErrorState, GridSkeleton } from '../components/ui/States';

const FALLBACK_MOODS = [
  'Ambient', 'Lo-Fi Beats', 'Jazz', 'Classical', 'Electronic', 'Indie Rock',
  'Acoustic', 'Synthwave', 'Deep Focus', 'Chillout', 'Hip-Hop', 'Soul',
];

export function ExplorePage() {
  const [sections, setSections] = useState<HomeSection[]>([]);
  const [moods, setMoods] = useState<MoodCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchExploreFeed();
      setSections(data.sections);
      setMoods(data.moods);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load Explore catalog.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const displayedMoods: MoodCategory[] =
    moods.length > 0 ? moods : FALLBACK_MOODS.map((title) => ({ title }));

  return (
    <div className="space-y-10">
      <section className="relative overflow-hidden rounded-3xl border border-[var(--border-subtle)] min-h-[200px] flex items-end">
        <img
          src={APP_IMAGES.listeningRoom}
          alt="Listening lounge"
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#09090D] via-[#09090D]/60 to-transparent" />
        <div className="relative z-10 p-6 sm:p-8">
          <h1 className="text-3xl font-bold text-white tracking-tight">Explore</h1>
          <p className="text-sm text-zinc-300 mt-1 max-w-lg">
            New releases, trending charts, moods, and genres sourced directly from YouTube Music InnerTube.
          </p>
        </div>
      </section>

      {/* Moods & Genres */}
      <section className="space-y-4">
        <h2 className="text-xl font-bold text-[var(--text-main)]">Moods & genres</h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6 gap-2.5">
          {displayedMoods.slice(0, 18).map((mood) => (
            <Link
              key={mood.title}
              to={`/search?q=${encodeURIComponent(mood.title)}`}
              className="flex items-center px-4 py-3.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-elevated)] hover:border-[var(--border-strong)] transition-colors text-sm font-medium text-[var(--text-main)] truncate"
            >
              {mood.title}
            </Link>
          ))}
        </div>
      </section>

      {loading ? (
        <div className="space-y-4">
          <h2 className="text-xl font-bold text-[var(--text-main)]">Charts & new releases</h2>
          <GridSkeleton count={6} />
        </div>
      ) : error ? (
        <ErrorState
          title="Explore feed unavailable"
          message={error}
          onRetry={() => void load()}
        />
      ) : (
        sections.map((section) => {
          const trackList = section.items.filter((i): i is { kind: 'track'; item: Track } => i.kind === 'track').map((i) => i.item);
          return (
            <section key={section.id} className="space-y-4">
              <h2 className="text-xl font-bold text-[var(--text-main)]">{section.title}</h2>
              {section.layout === 'quick-picks' && trackList.length > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-x-4 gap-y-1">
                  {trackList.slice(0, 12).map((track, idx) => (
                    <SongRow key={`${track.id}-${idx}`} track={track} queue={trackList} />
                  ))}
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6 gap-4">
                  {section.items.slice(0, 12).map((entry, idx) => {
                    if (entry.kind === 'track') return <SongCard key={`${entry.item.id}-${idx}`} track={entry.item} queue={trackList} />;
                    if (entry.kind === 'album') return <AlbumCard key={`${entry.item.id}-${idx}`} album={entry.item} />;
                    if (entry.kind === 'artist') return <ArtistCard key={`${entry.item.id}-${idx}`} artist={entry.item} />;
                    return <PlaylistCard key={`${entry.item.id}-${idx}`} playlist={entry.item} />;
                  })}
                </div>
              )}
            </section>
          );
        })
      )}
    </div>
  );
}
