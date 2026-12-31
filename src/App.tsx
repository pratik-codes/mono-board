import React, { useEffect } from 'react';
import { useBoardlyStore } from './store/useBoardlyStore';
import { applyAppFont } from './utils/appFonts';
import { useKeyboardShortcuts } from './hooks/useKeyboardShortcuts';
import { TopBar } from './components/toolbar/TopBar';
import { LeftToolbar } from './components/toolbar/LeftToolbar';
import { InfiniteCanvas } from './components/canvas/InfiniteCanvas';
import { HomeView } from './components/home/HomeView';
import { AuthGate } from './components/auth/AuthGate';
import { MonoBoardMark } from './components/ui/primitives';
import { isDatabaseMode } from './config/features';
import { useWorkspaceRouting } from './hooks/useWorkspaceRouting';
import {
  ExportModal,
  SearchModal,
  SettingsModal,
  ToastContainer,
  TrashDrawer,
} from './components/toolbar/Overlays';

const WorkspaceApp: React.FC = () => {
  const initialized = useBoardlyStore((s) => s.initialized);
  const initError = useBoardlyStore((s) => s.initError);
  const init = useBoardlyStore((s) => s.init);
  const currentBoardId = useBoardlyStore((s) => s.currentBoardId);
  const boards = useBoardlyStore((s) => s.boards);
  const theme = useBoardlyStore((s) => s.settings.theme);
  const fontId = useBoardlyStore((s) => s.settings.fontId);
  const databaseMode = isDatabaseMode();

  useKeyboardShortcuts();
  useWorkspaceRouting(initialized);

  useEffect(() => {
    void init();
  }, [init]);

  // Sync theme class on <html> so portals, scrollbars, and color-scheme stay consistent
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') root.classList.add('dark');
    else root.classList.remove('dark');
  }, [theme]);

  useEffect(() => {
    applyAppFont(fontId);
  }, [fontId]);

  // Keep chrome (navbar + sidebar) at a fixed size. Trackpad pinch / Ctrl-scroll
  // must not trigger browser page zoom; only the canvas should scale.
  useEffect(() => {
    const preventBrowserZoom = (e: WheelEvent) => {
      if (e.ctrlKey || e.metaKey) e.preventDefault();
    };
    const preventGesture = (e: Event) => {
      e.preventDefault();
    };
    window.addEventListener('wheel', preventBrowserZoom, { passive: false });
    document.addEventListener('gesturestart', preventGesture);
    document.addEventListener('gesturechange', preventGesture);
    document.addEventListener('gestureend', preventGesture);
    return () => {
      window.removeEventListener('wheel', preventBrowserZoom);
      document.removeEventListener('gesturestart', preventGesture);
      document.removeEventListener('gesturechange', preventGesture);
      document.removeEventListener('gestureend', preventGesture);
    };
  }, []);

  const currentBoard = currentBoardId ? boards[currentBoardId] : null;

  if (!initialized) {
    return (
      <div className="flex h-full w-full items-center justify-center bg-bg text-text-primary">
        <div className="flex max-w-sm flex-col items-center gap-3 px-6 text-center">
          <MonoBoardMark />
          {initError ? (
            <>
              <p className="text-[14px] font-medium">Could not open the workspace</p>
              <p className="text-[12.5px] text-text-secondary">{initError}</p>
              <button
                type="button"
                className="rounded-md bg-ink px-3 py-1.5 text-[12.5px] font-medium text-ink-contrast"
                onClick={() => window.location.reload()}
              >
                Try again
              </button>
            </>
          ) : (
            <div className="text-[12px] text-text-tertiary">
              {databaseMode ? 'Opening workspace…' : 'Opening local workspace…'}
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-full w-full flex-col overflow-hidden bg-bg text-text-primary">
      <TopBar />

      <div className="relative flex min-h-0 flex-1 overflow-hidden">
        {currentBoard ? (
          <>
            <LeftToolbar />
            <main className="relative min-w-0 flex-1 overflow-hidden">
              <InfiniteCanvas board={currentBoard} />
            </main>
          </>
        ) : (
          <main className="relative min-w-0 flex-1 overflow-hidden">
            <HomeView />
          </main>
        )}
      </div>

      <SearchModal />
      <TrashDrawer />
      <ExportModal />
      <SettingsModal />
      <ToastContainer />
    </div>
  );
};

export const App: React.FC = () => {
  if (!isDatabaseMode()) return <WorkspaceApp />;
  return (
    <AuthGate>
      <WorkspaceApp />
    </AuthGate>
  );
};

export default App;
