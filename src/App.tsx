import { Component, type ErrorInfo, type ReactNode, useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppLayout } from './components/layout/AppLayout';
import { useKeyboardShortcuts } from './hooks/useKeyboardShortcuts';
import { AlbumPage } from './pages/AlbumPage';
import { ArtistPage } from './pages/ArtistPage';
import { DownloadsPage } from './pages/DownloadsPage';
import { ExplorePage } from './pages/ExplorePage';
import { HistoryPage } from './pages/HistoryPage';
import { HomePage } from './pages/HomePage';
import { LibraryPage } from './pages/LibraryPage';
import { PlaylistPage } from './pages/PlaylistPage';
import { SearchPage } from './pages/SearchPage';
import { SettingsPage } from './pages/SettingsPage';
import { useLibraryStore } from './store/libraryStore';
import { usePlayerStore } from './store/playerStore';
import { useSettingsStore } from './store/settingsStore';

class ErrorBoundary extends Component<{ children: ReactNode }, { hasError: boolean; message: string }> {
  state = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error.message };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('SONORA PRO render error:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex flex-col items-center justify-center bg-[var(--bg-app)] text-[var(--text-main)] p-6 text-center">
          <h1 className="text-2xl font-bold mb-2">Something went wrong</h1>
          <p className="text-sm text-[var(--text-secondary)] max-w-md mb-5">{this.state.message}</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="px-4 py-2 rounded-xl bg-[var(--accent-primary)] text-[var(--accent-contrast)] text-sm font-medium"
          >
            Reload application
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

function AppShell() {
  useKeyboardShortcuts();

  useEffect(() => {
    useSettingsStore.getState().applyDomTheme();
    void useLibraryStore.getState().hydrate();
    const cleanup = usePlayerStore.getState().initEngine();

    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onScheme = () => {
      if (useSettingsStore.getState().theme === 'system') {
        useSettingsStore.getState().applyDomTheme();
      }
    };
    mq.addEventListener('change', onScheme);
    return () => {
      cleanup();
      mq.removeEventListener('change', onScheme);
    };
  }, []);

  return (
    <AppLayout>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/explore" element={<ExplorePage />} />
        <Route path="/search" element={<SearchPage />} />
        <Route path="/library" element={<LibraryPage />} />
        <Route path="/library/playlists" element={<LibraryPage />} />
        <Route path="/library/albums" element={<LibraryPage />} />
        <Route path="/library/artists" element={<LibraryPage />} />
        <Route path="/library/favorites" element={<LibraryPage />} />
        <Route path="/playlist/local/:id" element={<PlaylistPage isLocal />} />
        <Route path="/playlist/:id" element={<PlaylistPage />} />
        <Route path="/album/:id" element={<AlbumPage />} />
        <Route path="/artist/:id" element={<ArtistPage />} />
        <Route path="/history" element={<HistoryPage />} />
        <Route path="/downloads" element={<DownloadsPage />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AppLayout>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <BrowserRouter>
        <AppShell />
      </BrowserRouter>
    </ErrorBoundary>
  );
}
