import {
  ChevronLeft,
  ChevronRight,
  Compass,
  Disc3,
  Download,
  Heart,
  History,
  Home,
  Library,
  ListMusic,
  Menu,
  Mic2,
  Search,
  Settings,
  Upload,
  X,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useUIStore } from '../../store/uiStore';
import { AudioVisualizer } from '../audio/AudioVisualizer';
import { EqualizerPanel } from '../audio/Equalizer';
import { LyricsPanel } from '../lyrics/LyricsPanel';
import { ExpandedPlayer } from '../player/ExpandedPlayer';
import { MusicPlayer } from '../player/MusicPlayer';
import { QueuePanel } from '../player/QueuePanel';
import { AddToPlaylistModal, SearchCommandModal, SourceLoaderModal } from '../ui/Modals';
import { OfflineBanner, PWAInstallButton } from '../ui/PWAInstallButton';
import { ToastHost } from '../ui/States';

const NAV_MAIN = [
  { to: '/', label: 'Home', icon: Home, end: true },
  { to: '/explore', label: 'Explore', icon: Compass },
  { to: '/search', label: 'Search', icon: Search },
];

const NAV_LIBRARY = [
  { to: '/library', label: 'Library', icon: Library, end: true },
  { to: '/library/playlists', label: 'Playlists', icon: ListMusic },
  { to: '/library/albums', label: 'Albums', icon: Disc3 },
  { to: '/library/artists', label: 'Artists', icon: Mic2 },
  { to: '/library/favorites', label: 'Favorites', icon: Heart },
  { to: '/history', label: 'History', icon: History },
  { to: '/downloads', label: 'Downloads', icon: Download },
];

const MOBILE_TABS = [
  { to: '/', label: 'Home', icon: Home, end: true },
  { to: '/explore', label: 'Explore', icon: Compass },
  { to: '/search', label: 'Search', icon: Search },
  { to: '/library', label: 'Library', icon: Library },
  { to: '/settings', label: 'Settings', icon: Settings },
];

function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const setSourceLoaderOpen = useUIStore((s) => s.setSourceLoaderOpen);

  const linkClass = ({ isActive }: { isActive: boolean }) =>
    `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors whitespace-nowrap ${
      isActive
        ? 'bg-[var(--accent-primary)]/14 text-[var(--accent-primary)]'
        : 'text-[var(--text-secondary)] hover:text-[var(--text-main)] hover:bg-[var(--bg-surface)]'
    }`;

  return (
    <div className="flex flex-col h-full">
      <div className="px-4 py-5 flex items-center justify-between">
        <Link to="/" onClick={onNavigate} className="font-display text-lg font-bold tracking-tight text-[var(--text-main)] whitespace-nowrap">
          SONORA PRO
        </Link>
        {onNavigate && (
          <button
            type="button"
            onClick={onNavigate}
            aria-label="Close navigation menu"
            className="p-1.5 text-[var(--text-muted)] hover:text-[var(--text-main)]"
          >
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      <nav aria-label="Primary navigation" className="flex-1 overflow-y-auto custom-scroll px-3 space-y-6">
        <div className="space-y-0.5">
          {NAV_MAIN.map(({ to, label, icon: Icon, end }) => (
            <NavLink key={to} to={to} end={end} onClick={onNavigate} className={linkClass}>
              <Icon className="w-4 h-4 shrink-0" />
              <span>{label}</span>
            </NavLink>
          ))}
        </div>

        <div className="space-y-0.5">
          <p className="px-3 pb-1.5 text-xs font-medium text-[var(--text-muted)]">Your collection</p>
          {NAV_LIBRARY.map(({ to, label, icon: Icon, end }) => (
            <NavLink key={to} to={to} end={end} onClick={onNavigate} className={linkClass}>
              <Icon className="w-4 h-4 shrink-0" />
              <span>{label}</span>
            </NavLink>
          ))}
        </div>

        <div className="space-y-0.5 pt-2 border-t border-[var(--border-subtle)]">
          <NavLink to="/settings" onClick={onNavigate} className={linkClass}>
            <Settings className="w-4 h-4 shrink-0" />
            <span>Settings</span>
          </NavLink>
        </div>
      </nav>

      <div className="p-3 space-y-2 border-t border-[var(--border-subtle)]">
        <button
          type="button"
          onClick={() => {
            setSourceLoaderOpen(true);
            onNavigate?.();
          }}
          className="w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] text-xs font-medium text-[var(--text-main)] hover:bg-[var(--bg-surface-elevated)] transition-colors whitespace-nowrap"
        >
          <Upload className="w-3.5 h-3.5" />
          Load Audio File
        </button>
        <PWAInstallButton />
      </div>
    </div>
  );
}

export function AppLayout({ children }: { children: ReactNode }) {
  const navigate = useNavigate();
  const rightPanelTab = useUIStore((s) => s.rightPanelTab);
  const setRightPanelTab = useUIStore((s) => s.setRightPanelTab);
  const setSearchModalOpen = useUIStore((s) => s.setSearchModalOpen);
  const mobileMenuOpen = useUIStore((s) => s.mobileMenuOpen);
  const setMobileMenuOpen = useUIStore((s) => s.setMobileMenuOpen);

  return (
    <div className="min-h-screen bg-[var(--bg-app)] text-[var(--text-main)] flex">
      <OfflineBanner />

      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex flex-col w-[248px] shrink-0 bg-[var(--bg-sidebar)] border-r border-[var(--border-subtle)] fixed top-0 bottom-[var(--player-height)] left-0 z-30">
        <SidebarContent />
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-[70] lg:hidden bg-black/60 backdrop-blur-sm" onClick={() => setMobileMenuOpen(false)}>
          <aside
            className="w-[268px] h-full bg-[var(--bg-sidebar)] border-r border-[var(--border-subtle)] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <SidebarContent onNavigate={() => setMobileMenuOpen(false)} />
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div
        className={`flex-1 flex flex-col min-w-0 lg:pl-[248px] ${
          rightPanelTab ? 'xl:pr-[340px]' : ''
        } pb-[138px] lg:pb-[var(--player-height)]`}
      >
        {/* Slim Sticky Header */}
        <header className="sticky top-0 z-20 h-14 lg:h-16 surface-glass border-b border-[var(--border-subtle)] px-4 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 -ml-1 rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-main)]"
            >
              <Menu className="w-5 h-5" />
            </button>
            <Link to="/" className="lg:hidden font-display text-base font-bold tracking-tight text-[var(--text-main)] whitespace-nowrap">
              SONORA PRO
            </Link>
            <div className="hidden lg:flex items-center gap-1">
              <button
                type="button"
                onClick={() => navigate(-1)}
                aria-label="Go back"
                className="p-2 rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-main)] hover:bg-[var(--bg-surface)] transition-colors"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => navigate(1)}
                aria-label="Go forward"
                className="p-2 rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-main)] hover:bg-[var(--bg-surface)] transition-colors"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setSearchModalOpen(true)}
            className="flex-1 min-w-0 max-w-md flex items-center justify-between gap-2 px-3 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs text-[var(--text-muted)] hover:border-[var(--border-strong)] transition-colors"
          >
            <span className="flex items-center gap-2 min-w-0 truncate">
              <Search className="w-3.5 h-3.5 shrink-0" />
              <span className="sm:hidden truncate">Search...</span>
              <span className="hidden sm:inline truncate">Search songs, artists, albums...</span>
            </span>
            <kbd className="hidden sm:inline font-mono-num text-[10px] text-[var(--text-muted)] border border-[var(--border-subtle)] rounded px-1.5 py-0.5 shrink-0">
              Ctrl K
            </kbd>
          </button>

          <div className="hidden sm:flex items-center gap-2 shrink-0">
            <PWAInstallButton compact />
          </div>
        </header>

        <main className="flex-1 w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-6">
          {children}
        </main>
      </div>

      {/* Optional Right Panel */}
      {rightPanelTab && (
        <aside className="hidden xl:flex flex-col w-[340px] fixed top-0 right-0 bottom-[var(--player-height)] z-25 bg-[var(--bg-sidebar)] border-l border-[var(--border-subtle)] p-4 overflow-hidden">
          <div className="flex items-center justify-between gap-2 pb-3 mb-3 border-b border-[var(--border-subtle)] shrink-0">
            <div className="flex items-center gap-1 p-1 rounded-lg bg-[var(--bg-surface)]">
              {(['queue', 'lyrics', 'audio'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setRightPanelTab(tab)}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium capitalize transition-colors ${
                    rightPanelTab === tab
                      ? 'bg-[var(--bg-surface-elevated)] text-[var(--text-main)]'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setRightPanelTab(null)}
              aria-label="Close side panel"
              className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-main)]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="flex-1 min-h-0 overflow-y-auto custom-scroll">
            {rightPanelTab === 'queue' && <QueuePanel />}
            {rightPanelTab === 'lyrics' && <LyricsPanel />}
            {rightPanelTab === 'audio' && (
              <div className="space-y-5">
                <AudioVisualizer height={150} compact />
                <EqualizerPanel compact />
              </div>
            )}
          </div>
        </aside>
      )}

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 h-[var(--mobile-nav-height)] pb-safe surface-glass border-t border-[var(--border-subtle)] grid grid-cols-5 items-center"
      >
        {MOBILE_TABS.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              `flex flex-col items-center justify-center gap-0.5 min-h-[44px] text-[10px] font-medium transition-colors ${
                isActive ? 'text-[var(--accent-primary)]' : 'text-[var(--text-muted)]'
              }`
            }
          >
            <Icon className="w-5 h-5" />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>

      {/* Persistent Player & Overlays */}
      <MusicPlayer />
      <ExpandedPlayer />
      <SearchCommandModal />
      <AddToPlaylistModal />
      <SourceLoaderModal />
      <ToastHost />
    </div>
  );
}
