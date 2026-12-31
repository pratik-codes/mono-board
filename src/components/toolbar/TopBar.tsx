import React, { useState } from 'react';
import {
  ChevronDown,
  Download,
  Home,
  Maximize2,
  Redo2,
  Search,
  Settings,
  LogOut,
  Share2,
  Undo2,
} from 'lucide-react';
import { logout } from '../../auth/api';
import { isDatabaseMode } from '../../config/features';
import { useBoardlyStore } from '../../store/useBoardlyStore';
import { computeFitViewport, getCardBounds } from '../../utils/geometry';
import { boardToMarkdown } from '../../utils/markdown';
import { Button, IconButton, MonoBoardMark } from '../ui/primitives';

const ZOOM_PRESETS = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 2, 3, 4];

export const TopBar: React.FC = () => {
  const currentBoardId = useBoardlyStore((s) => s.currentBoardId);
  const boards = useBoardlyStore((s) => s.boards);
  const cards = useBoardlyStore((s) => s.cards);
  const saving = useBoardlyStore((s) => s.saving);
  const pastLen = useBoardlyStore((s) => s.past.length);
  const futureLen = useBoardlyStore((s) => s.future.length);

  const openBoard = useBoardlyStore((s) => s.openBoard);
  const getBreadcrumbs = useBoardlyStore((s) => s.getBreadcrumbs);
  const updateBoard = useBoardlyStore((s) => s.updateBoard);
  const updateBoardViewport = useBoardlyStore((s) => s.updateBoardViewport);
  const undo = useBoardlyStore((s) => s.undo);
  const redo = useBoardlyStore((s) => s.redo);
  const setSearchOpen = useBoardlyStore((s) => s.setSearchOpen);
  const setSettingsOpen = useBoardlyStore((s) => s.setSettingsOpen);
  const setExportOpen = useBoardlyStore((s) => s.setExportOpen);
  const toast = useBoardlyStore((s) => s.toast);

  const [zoomOpen, setZoomOpen] = useState(false);
  const [editingTitle, setEditingTitle] = useState(false);

  const currentBoard = currentBoardId ? boards[currentBoardId] : null;
  const breadcrumbs = getBreadcrumbs(currentBoardId);

  const setZoom = (zoom: number) => {
    if (!currentBoard) return;
    const canvasEl = document.querySelector('[data-canvas-root="true"]');
    const rect = canvasEl?.getBoundingClientRect();
    const cx = rect ? rect.width / 2 : 500;
    const cy = rect ? rect.height / 2 : 350;
    const vp = currentBoard.viewport;
    const wx = (cx - vp.x) / vp.zoom;
    const wy = (cy - vp.y) / vp.zoom;
    updateBoardViewport(currentBoard.id, {
      x: cx - wx * zoom,
      y: cy - wy * zoom,
      zoom,
    });
    setZoomOpen(false);
  };

  const fitToContent = () => {
    if (!currentBoard) return;
    const canvasEl = document.querySelector('[data-canvas-root="true"]');
    const rect = canvasEl?.getBoundingClientRect();
    const boardCards = Object.values(cards).filter(
      (c) => c.boardId === currentBoard.id && c.deletedAt == null && !c.parentColumnId
    );
    const bounds = getCardBounds(boardCards);
    if (!bounds || !rect) {
      updateBoardViewport(currentBoard.id, { x: 100, y: 80, zoom: 1 });
    } else {
      updateBoardViewport(currentBoard.id, computeFitViewport(bounds, rect.width, rect.height, 80));
    }
    setZoomOpen(false);
  };

  const handleLogout = async () => {
    try {
      await logout();
    } finally {
      window.location.assign('/auth');
    }
  };

  const handleShare = async () => {
    if (!currentBoard) {
      toast('Open a board to copy its Markdown summary', 'info');
      return;
    }
    const md = boardToMarkdown(currentBoard, Object.values(cards), boards);
    try {
      await navigator.clipboard.writeText(md);
      toast('Copied board as Markdown', 'success');
    } catch {
      toast('Use Export to download a JSON or Markdown backup', 'info');
    }
  };

  return (
    <header className="mb-glass relative z-30 flex h-12 w-full shrink-0 items-center justify-between gap-3 border-b border-border px-3 [transform:none]">
      {/* Left: Brand mark + Breadcrumbs */}
      <div className="flex min-w-0 items-center gap-2">
        <button
          type="button"
          onClick={() => openBoard(null)}
          className="flex h-8 shrink-0 items-center rounded-md px-1.5 transition-colors duration-micro hover:bg-surface-hover"
          title="All boards (Home)"
          aria-label="mono/board Home"
        >
          <span className="hidden sm:inline-flex">
            <MonoBoardMark />
          </span>
          <span className="inline-flex sm:hidden">
            <MonoBoardMark compact />
          </span>
        </button>

        <span className="h-4 w-px shrink-0 bg-border-strong" aria-hidden="true" />

        <nav className="flex min-w-0 items-center gap-0.5 text-[13px]" aria-label="Breadcrumb">
          <button
            type="button"
            onClick={() => openBoard(null)}
            className={`flex h-7 shrink-0 items-center gap-1 rounded-sm px-1.5 transition-colors duration-micro ${
              currentBoardId === null
                ? 'bg-surface-hover font-medium text-text-primary'
                : 'text-text-secondary hover:bg-surface-hover hover:text-text-primary'
            }`}
          >
            <Home size={13} strokeWidth={1.7} />
            <span className="hidden md:inline">Boards</span>
          </button>

          {breadcrumbs.map((b, idx) => {
            const isLast = idx === breadcrumbs.length - 1;
            return (
              <React.Fragment key={b.id}>
                <span className="select-none px-0.5 text-text-tertiary">/</span>
                {isLast && editingTitle ? (
                  <input
                    type="text"
                    value={b.title}
                    autoFocus
                    onBlur={() => setEditingTitle(false)}
                    onChange={(e) => updateBoard(b.id, { title: e.target.value }, true)}
                    onKeyDown={(e) => {
                      e.stopPropagation();
                      if (e.key === 'Enter' || e.key === 'Escape') setEditingTitle(false);
                    }}
                    className="h-7 w-44 rounded-sm border border-accent bg-surface px-2 text-[13px] font-medium text-text-primary focus:outline-none"
                  />
                ) : (
                  <button
                    type="button"
                    onClick={() => (isLast ? setEditingTitle(true) : openBoard(b.id))}
                    className={`h-7 max-w-[180px] truncate rounded-sm px-1.5 transition-colors duration-micro ${
                      isLast
                        ? 'font-medium text-text-primary hover:bg-surface-hover'
                        : 'text-text-secondary hover:bg-surface-hover hover:text-text-primary'
                    }`}
                    title={isLast ? 'Click to rename' : `Open ${b.title}`}
                  >
                    {b.title}
                  </button>
                )}
              </React.Fragment>
            );
          })}
        </nav>

        {saving && (
          <span className="ml-1 hidden items-center gap-1.5 text-[11px] text-text-tertiary lg:inline-flex">
            <span className="h-1.5 w-1.5 rounded-full bg-text-tertiary opacity-70" />
            Saving
          </span>
        )}
      </div>

      {/* Right: Grouped controls */}
      <div className="flex shrink-0 items-center gap-1">
        <div className="hidden items-center gap-0.5 sm:flex">
          <IconButton onClick={undo} disabled={pastLen === 0} title="Undo (Cmd+Z)" aria-label="Undo">
            <Undo2 size={15} strokeWidth={1.6} />
          </IconButton>
          <IconButton onClick={redo} disabled={futureLen === 0} title="Redo (Shift+Cmd+Z)" aria-label="Redo">
            <Redo2 size={15} strokeWidth={1.6} />
          </IconButton>
        </div>

        <span className="mx-1 hidden h-4 w-px bg-border sm:block" aria-hidden="true" />

        <button
          type="button"
          onClick={() => setSearchOpen(true)}
          title="Search (Cmd+K)"
          className="flex h-7 items-center gap-2 rounded-sm border border-border bg-surface-hover px-2 text-[12px] text-text-secondary transition-colors duration-micro hover:border-border-strong hover:text-text-primary"
        >
          <Search size={13} strokeWidth={1.7} />
          <span className="hidden lg:inline">Search</span>
          <kbd className="hidden font-mono text-[10px] text-text-tertiary lg:inline">⌘K</kbd>
        </button>

        <IconButton onClick={() => setSettingsOpen(true)} title="Settings" aria-label="Settings">
          <Settings size={15} strokeWidth={1.6} />
        </IconButton>

        <IconButton onClick={() => void handleShare()} title="Copy board as Markdown" aria-label="Share">
          <Share2 size={14} strokeWidth={1.6} />
        </IconButton>

        {currentBoard && (
          <div className="relative">
            <button
              type="button"
              onClick={() => setZoomOpen((v) => !v)}
              className="flex h-7 min-w-[58px] items-center justify-center gap-0.5 rounded-sm border border-border bg-surface-hover px-1.5 font-mono text-[11px] font-medium text-text-primary transition-colors duration-micro hover:border-border-strong"
              title="Zoom level"
              aria-label="Zoom level"
            >
              <span>{Math.round(currentBoard.viewport.zoom * 100)}%</span>
              <ChevronDown size={11} className="text-text-tertiary" />
            </button>

            {zoomOpen && (
              <>
                <div className="fixed inset-0 z-40" onClick={() => setZoomOpen(false)} />
                <div className="mb-popover-glass animate-mb-dialog absolute right-0 top-9 z-50 w-40 rounded-lg border border-border p-1 text-[12px] text-text-primary">
                  <button
                    type="button"
                    onClick={fitToContent}
                    className="flex w-full items-center gap-2 rounded-sm px-2.5 py-1.5 text-left transition-colors hover:bg-surface-hover"
                  >
                    <Maximize2 size={13} strokeWidth={1.6} className="text-text-tertiary" />
                    Fit to content
                  </button>
                  <div className="my-1 border-t border-border" />
                  {ZOOM_PRESETS.map((z) => {
                    const active = Math.abs(currentBoard.viewport.zoom - z) < 0.02;
                    return (
                      <button
                        key={z}
                        type="button"
                        onClick={() => setZoom(z)}
                        className={`flex w-full items-center justify-between rounded-sm px-2.5 py-1 font-mono text-[11.5px] transition-colors ${
                          active
                            ? 'bg-accent-soft font-medium text-accent'
                            : 'text-text-secondary hover:bg-surface-hover hover:text-text-primary'
                        }`}
                      >
                        <span>{Math.round(z * 100)}%</span>
                      </button>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        )}

        <Button variant="primary" size="sm" onClick={() => setExportOpen(true)} className="ml-0.5">
          <Download size={13} strokeWidth={1.8} />
          <span className="hidden sm:inline">Export</span>
        </Button>

        {isDatabaseMode() && (
          <IconButton onClick={() => void handleLogout()} title="Sign out" aria-label="Sign out">
            <LogOut size={14} strokeWidth={1.6} />
          </IconButton>
        )}
      </div>
    </header>
  );
};
