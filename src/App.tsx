import React, { useEffect } from 'react';
import { useBoardlyStore } from './store/useBoardlyStore';
import { applyAppFont } from './utils/appFonts';
import { useKeyboardShortcuts } from './hooks/useKeyboardShortcuts';
import { TopBar } from './components/toolbar/TopBar';
import { LeftToolbar } from './components/toolbar/LeftToolbar';
import { InfiniteCanvas } from './components/canvas/InfiniteCanvas';
import { HomeView } from './components/home/HomeView';
import { MonoBoardMark } from './components/ui/primitives';
import {
  ExportModal,
  SearchModal,
  SettingsModal,
  ToastContainer,
  TrashDrawer,
} from './components/toolbar/Overlays';

export const App: React.FC = () => {
  const initialized = useBoardlyStore((s) => s.initialized);
  const init = useBoardlyStore((s) => s.init);
  const currentBoardId = useBoardlyStore((s) => s.currentBoardId);
  const boards = useBoardlyStore((s) => s.boards);
  const theme = useBoardlyStore((s) => s.settings.theme);
  const fontId = useBoardlyStore((s) => s.settings.fontId);

  useKeyboardShortcuts();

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

  const currentBoard = currentBoardId ? boards[currentBoardId] : null;

  if (!initialized) {
    return (
      <div className="flex h-full w-full items-center justify-center bg-bg text-text-primary">
        <div className="flex flex-col items-center gap-3">
          <MonoBoardMark />
          <div className="text-[12px] text-text-tertiary">Opening local workspace…</div>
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

export default App;
