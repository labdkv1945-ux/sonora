import { useMemo } from 'react';
import { BarChart3, Download, History, Trash2 } from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useLibraryStore } from '../store/libraryStore';
import { useUIStore } from '../store/uiStore';
import { formatListeningTime, formatRelativeDate } from '../utils/format';
import { computeListeningStats } from '../utils/stats';
import { SongRow } from '../components/music/MusicCards';
import { EmptyState } from '../components/ui/States';

export function HistoryPage() {
  const history = useLibraryStore((s) => s.history);
  const clearHistory = useLibraryStore((s) => s.clearHistory);
  const toast = useUIStore((s) => s.toast);

  const stats = useMemo(() => computeListeningStats(history, Date.now(), 14), [history]);

  const handleExport = () => {
    const blob = new Blob([JSON.stringify({ exportedAt: new Date().toISOString(), stats, history }, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'sonora_listening_stats.json';
    a.click();
    URL.revokeObjectURL(url);
    toast('Listening statistics exported.', 'success');
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-[var(--text-main)]">History & Statistics</h1>
          <p className="text-sm text-[var(--text-secondary)] mt-1">
            Calculated solely from your actual recorded listening sessions
          </p>
        </div>
        {history.length > 0 && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleExport}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] text-xs font-medium text-[var(--text-main)] hover:bg-[var(--bg-surface-elevated)]"
            >
              <Download className="w-3.5 h-3.5" /> Export stats
            </button>
            <button
              type="button"
              onClick={async () => {
                await clearHistory();
                toast('Listening history cleared.');
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-rose-500/25 bg-rose-500/10 text-xs font-medium text-rose-400 hover:bg-rose-500/20"
            >
              <Trash2 className="w-3.5 h-3.5" /> Clear history
            </button>
          </div>
        )}
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { label: 'Total listening time', value: formatListeningTime(stats.totalSeconds) },
          { label: 'Total plays', value: String(stats.totalPlays) },
          { label: 'This week', value: `${stats.weeklyMinutes} min` },
          { label: 'Unique tracks', value: String(stats.uniqueTracks) },
        ].map((item) => (
          <div key={item.label} className="p-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
            <p className="text-xs text-[var(--text-secondary)]">{item.label}</p>
            <p className="text-2xl font-bold font-mono-num text-[var(--text-main)] mt-1">{item.value}</p>
          </div>
        ))}
      </div>

      {history.length === 0 ? (
        <EmptyState
          icon={<BarChart3 className="w-8 h-8" />}
          title="No listening activity recorded yet"
          description="Play tracks via a configured playback resolver or local audio files to build your personal listening charts and top artists."
        />
      ) : (
        <>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Timeline */}
            <div className="p-5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] space-y-4">
              <div>
                <h2 className="text-base font-semibold text-[var(--text-main)]">Daily listening time</h2>
                <p className="text-xs text-[var(--text-secondary)]">Last 14 days (minutes)</p>
              </div>
              <div className="h-60 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={stats.daily}>
                    <defs>
                      <linearGradient id="sonoraArea" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="var(--accent-primary)" stopOpacity={0.35} />
                        <stop offset="100%" stopColor="var(--accent-primary)" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(161,161,170,0.12)" />
                    <XAxis dataKey="label" tick={{ fill: '#A1A1AA', fontSize: 11 }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fill: '#A1A1AA', fontSize: 11 }} axisLine={false} tickLine={false} width={32} />
                    <Tooltip
                      contentStyle={{
                        background: 'var(--bg-surface-elevated)',
                        border: '1px solid var(--border-strong)',
                        borderRadius: '12px',
                        fontSize: '12px',
                        color: 'var(--text-main)',
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey="minutes"
                      stroke="var(--accent-primary)"
                      strokeWidth={2}
                      fill="url(#sonoraArea)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Top Artists Bar Chart */}
            <div className="p-5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] space-y-4">
              <div>
                <h2 className="text-base font-semibold text-[var(--text-main)]">Top artists</h2>
                <p className="text-xs text-[var(--text-secondary)]">By play count</p>
              </div>
              <div className="h-60 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={stats.topArtists.slice(0, 6)} layout="vertical">
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(161,161,170,0.12)" horizontal={false} />
                    <XAxis type="number" tick={{ fill: '#A1A1AA', fontSize: 11 }} axisLine={false} tickLine={false} />
                    <YAxis
                      type="category"
                      dataKey="name"
                      width={110}
                      tick={{ fill: '#A1A1AA', fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      contentStyle={{
                        background: 'var(--bg-surface-elevated)',
                        border: '1px solid var(--border-strong)',
                        borderRadius: '12px',
                        fontSize: '12px',
                        color: 'var(--text-main)',
                      }}
                    />
                    <Bar dataKey="plays" fill="var(--accent-primary)" radius={[0, 6, 6, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Top Songs */}
          {stats.topSongs.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-lg font-semibold text-[var(--text-main)]">Most played songs</h2>
              <div className="divide-y divide-[var(--border-subtle)] rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
                {stats.topSongs.map((s, idx) => (
                  <div key={s.id} className="flex items-center justify-between gap-4 px-4 py-3 text-sm">
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="w-5 text-xs font-mono-num text-[var(--text-muted)]">{idx + 1}</span>
                      <div className="min-w-0">
                        <p className="font-medium text-[var(--text-main)] truncate">{s.name}</p>
                        <p className="text-xs text-[var(--text-secondary)] truncate">{s.subtitle}</p>
                      </div>
                    </div>
                    <span className="text-xs font-mono-num text-[var(--text-secondary)] shrink-0">
                      {s.plays} {s.plays === 1 ? 'play' : 'plays'}
                    </span>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Chronological log */}
          <section className="space-y-3">
            <div className="flex items-center gap-2">
              <History className="w-4 h-4 text-[var(--text-muted)]" />
              <h2 className="text-lg font-semibold text-[var(--text-main)]">Recent plays</h2>
            </div>
            <div className="space-y-0.5">
              {history.slice(0, 40).map((entry) => (
                <div key={entry.id} className="flex items-center gap-3">
                  <div className="flex-1 min-w-0">
                    <SongRow track={entry.track} />
                  </div>
                  <span className="hidden md:inline text-xs font-mono-num text-[var(--text-muted)] w-20 text-right shrink-0">
                    {formatRelativeDate(entry.playedAt)}
                  </span>
                </div>
              ))}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
