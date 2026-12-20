import { useEffect } from 'react';
import { useBoardlyStore } from '../store/useBoardlyStore';

function isTyping(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return (
    target.tagName === 'INPUT' ||
    target.tagName === 'TEXTAREA' ||
    target.isContentEditable ||
    Boolean(target.closest('[contenteditable="true"]'))
  );
}

/**
 * Global keyboard shortcuts for mono/board.
 */
export function useKeyboardShortcuts() {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const state = useBoardlyStore.getState();
      const mod = e.metaKey || e.ctrlKey;

      // Global Cmd+K search
      if (mod && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        state.setSearchOpen(!state.searchOpen);
        return;
      }

      if (e.key === 'Escape') {
        if (state.searchOpen) {
          state.setSearchOpen(false);
          return;
        }
        if (state.trashOpen) {
          state.setTrashOpen(false);
          return;
        }
        if (state.exportOpen) {
          state.setExportOpen(false);
          return;
        }
        if (state.settingsOpen) {
          state.setSettingsOpen(false);
          return;
        }
        if (state.activeTool !== 'select') {
          state.setActiveTool('select');
          return;
        }
        if (state.editingCardId) {
          state.setEditingCardId(null);
          return;
        }
        state.clearSelection();
        return;
      }

      if (isTyping(e.target) || state.editingCardId) return;

      // Undo / Redo
      if (mod && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) state.redo();
        else state.undo();
        return;
      }

      // Duplicate selected cards
      if (mod && e.key.toLowerCase() === 'd') {
        if (state.selectedCardIds.length > 0) {
          e.preventDefault();
          state.duplicateCards(state.selectedCardIds);
        }
        return;
      }

      // Select all on active board
      if (mod && e.key.toLowerCase() === 'a') {
        if (state.currentBoardId) {
          e.preventDefault();
          state.selectAllOnBoard(state.currentBoardId);
        }
        return;
      }

      // Delete / Backspace moves selected cards/lines to Trash
      if (e.key === 'Delete' || e.key === 'Backspace') {
        if (state.selectedCardIds.length > 0) {
          e.preventDefault();
          state.deleteCards(state.selectedCardIds);
        } else if (state.selectedConnectionIds.length > 0) {
          e.preventDefault();
          state.deleteConnections(state.selectedConnectionIds);
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);
}
