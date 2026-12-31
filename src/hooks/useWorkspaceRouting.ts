import { useEffect } from 'react';
import { useBoardlyStore } from '../store/useBoardlyStore';
import { boardPath, HOME_PATH, navigate, parsePath } from '../routing/paths';

export function useWorkspaceRouting(initialized: boolean) {
  const currentBoardId = useBoardlyStore((s) => s.currentBoardId);
  const boards = useBoardlyStore((s) => s.boards);
  const openBoard = useBoardlyStore((s) => s.openBoard);

  useEffect(() => {
    if (!initialized) return;

    const applyRoute = () => {
      const route = parsePath();
      if (route.kind === 'board') {
        const board = boards[route.id];
        if (board && board.deletedAt == null) {
          if (useBoardlyStore.getState().currentBoardId !== route.id) openBoard(route.id);
          return;
        }
        navigate(HOME_PATH, true);
        if (useBoardlyStore.getState().currentBoardId !== null) openBoard(null);
        return;
      }

      if (useBoardlyStore.getState().currentBoardId !== null) openBoard(null);
      if (window.location.pathname !== HOME_PATH) navigate(HOME_PATH, true);
    };

    applyRoute();
    window.addEventListener('popstate', applyRoute);
    return () => window.removeEventListener('popstate', applyRoute);
  }, [initialized, boards, openBoard]);

  useEffect(() => {
    if (!initialized) return;
    const next = currentBoardId ? boardPath(currentBoardId) : HOME_PATH;
    if (window.location.pathname !== next) navigate(next);
  }, [initialized, currentBoardId]);
}
