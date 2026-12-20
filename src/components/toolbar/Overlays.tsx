import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  CheckSquare,
  ChevronDown,
  CornerDownLeft,
  Download,
  FileJson,
  FileText,
  FolderKanban,
  Grid3x3,
  Image as ImageIcon,
  Moon,
  RotateCcw,
  Search,
  Sun,
  Trash2,
  Type,
  Upload,
  X,
} from 'lucide-react';
import { toPng } from 'html-to-image';
import { useBoardlyStore } from '../../store/useBoardlyStore';
import { storageAdapter } from '../../storage/DexieStorageAdapter';
import { boardToMarkdown, cardToSearchText } from '../../utils/markdown';
import { downloadBlob, formatRelativeTime, sanitizeFilename } from '../../utils/format';
import { Button, Dialog, IconButton, Kbd, Toggle } from '../ui/primitives';
import { APP_FONTS, fontStack, getAppFont } from '../../utils/appFonts';

/* ----------------------------- Command Palette / Search ----------------------------- */
export const SearchModal: React.FC = () => {
  const open = useBoardlyStore((s) => s.searchOpen);
  const setOpen = useBoardlyStore((s) => s.setSearchOpen);
  const boards = useBoardlyStore((s) => s.boards);
  const cards = useBoardlyStore((s) => s.cards);
  const openBoard = useBoardlyStore((s) => s.openBoard);
  const setSelection = useBoardlyStore((s) => s.setSelection);
  const updateBoardViewport = useBoardlyStore((s) => s.updateBoardViewport);

  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setActiveIndex(0);
      window.setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    const matchedBoards = Object.values(boards)
      .filter((b) => b.deletedAt == null && (!q || b.title.toLowerCase().includes(q)))
      .slice(0, 8);

    const matchedCards = q
      ? Object.values(cards)
          .filter((c) => c.deletedAt == null && cardToSearchText(c).includes(q))
          .slice(0, 14)
      : [];

    return { boards: matchedBoards, cards: matchedCards };
  }, [boards, cards, query]);

  const flatItems = useMemo(
    () => [
      ...results.boards.map((b) => ({ kind: 'board' as const, id: b.id, item: b })),
      ...results.cards.map((c) => ({ kind: 'card' as const, id: c.id, item: c })),
    ],
    [results]
  );

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  if (!open) return null;

  const activate = (entry: (typeof flatItems)[number]) => {
    if (entry.kind === 'board') {
      openBoard(entry.item.id);
    } else {
      const c = entry.item;
      openBoard(c.boardId);
      setSelection([c.id]);
      if (!c.parentColumnId && boards[c.boardId]) {
        const canvasEl = document.querySelector('[data-canvas-root="true"]');
        const r = canvasEl?.getBoundingClientRect();
        const cw = r ? r.width : 1000;
        const ch = r ? r.height : 700;
        updateBoardViewport(c.boardId, {
          x: cw / 2 - (c.x + c.width / 2),
          y: ch / 2 - (c.y + c.height / 2),
          zoom: 1,
        });
      }
    }
    setOpen(false);
  };

  return (
    <div
      className="animate-mb-fade fixed inset-0 z-[9800] flex items-start justify-center bg-black/40 px-4 pt-[14vh] backdrop-blur-[2px]"
      onClick={() => setOpen(false)}
      role="dialog"
      aria-modal="true"
      aria-label="Search boards and cards"
    >
      <div
        className="mb-popover-glass animate-mb-dialog w-full max-w-[540px] overflow-hidden rounded-xl border border-border text-text-primary shadow-dialog"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 border-b border-border px-4 py-3">
          <Search size={16} strokeWidth={1.7} className="shrink-0 text-text-tertiary" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              e.stopPropagation();
              if (e.key === 'Escape') setOpen(false);
              else if (e.key === 'ArrowDown' && flatItems.length) {
                e.preventDefault();
                setActiveIndex((i) => (i + 1) % flatItems.length);
              } else if (e.key === 'ArrowUp' && flatItems.length) {
                e.preventDefault();
                setActiveIndex((i) => (i - 1 + flatItems.length) % flatItems.length);
              } else if (e.key === 'Enter' && flatItems[activeIndex]) {
                e.preventDefault();
                activate(flatItems[activeIndex]);
              }
            }}
            placeholder="Jump to board or search cards…"
            className="min-w-0 flex-1 bg-transparent text-[14px] text-text-primary placeholder:text-text-tertiary focus:outline-none"
          />
          <Kbd>Esc</Kbd>
        </div>

        <div className="max-h-[360px] overflow-y-auto p-1.5">
          {results.boards.length > 0 && (
            <div className="mb-1">
              <div className="px-2.5 pb-1 pt-1.5 text-[10.5px] font-semibold uppercase tracking-wider text-text-tertiary">
                Boards
              </div>
              {results.boards.map((b, idx) => {
                const selected = idx === activeIndex;
                return (
                  <button
                    key={b.id}
                    type="button"
                    onMouseEnter={() => setActiveIndex(idx)}
                    onClick={() => activate({ kind: 'board', id: b.id, item: b })}
                    className={`flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-left text-[13px] transition-colors ${
                      selected ? 'bg-accent-soft text-text-primary' : 'text-text-primary hover:bg-surface-hover'
                    }`}
                  >
                    <FolderKanban size={15} strokeWidth={1.7} style={{ color: b.color || 'var(--color-text-secondary)' }} />
                    <span className="flex-1 truncate font-medium">{b.title}</span>
                    <span className="text-[11px] text-text-tertiary">{formatRelativeTime(b.updatedAt)}</span>
                    {selected && <CornerDownLeft size={12} className="text-accent" />}
                  </button>
                );
              })}
            </div>
          )}

          {results.cards.length > 0 && (
            <div>
              <div className="px-2.5 pb-1 pt-1.5 text-[10.5px] font-semibold uppercase tracking-wider text-text-tertiary">
                Cards
              </div>
              {results.cards.map((c, rawIdx) => {
                const idx = results.boards.length + rawIdx;
                const selected = idx === activeIndex;
                const parentBoard = boards[c.boardId];
                const preview = c.title || cardToSearchText(c).slice(0, 64) || c.type;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onMouseEnter={() => setActiveIndex(idx)}
                    onClick={() => activate({ kind: 'card', id: c.id, item: c })}
                    className={`flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-left text-[13px] transition-colors ${
                      selected ? 'bg-accent-soft text-text-primary' : 'text-text-primary hover:bg-surface-hover'
                    }`}
                  >
                    <span className="rounded-xs border border-border bg-surface-hover px-1.5 py-0.5 font-mono text-[10px] uppercase text-text-secondary">
                      {c.type}
                    </span>
                    <span className="min-w-0 flex-1 truncate">{preview}</span>
                    <span className="shrink-0 text-[11px] text-text-tertiary">
                      {parentBoard?.title ?? 'Board'}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {flatItems.length === 0 && (
            <div className="py-12 text-center text-[13px] text-text-tertiary">
              No boards or cards match “{query}”
            </div>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-border bg-surface-hover/50 px-3.5 py-2 text-[11px] text-text-tertiary">
          <div className="flex items-center gap-3">
            <span className="flex items-center gap-1"><Kbd>↑↓</Kbd> Navigate</span>
            <span className="flex items-center gap-1"><Kbd>↵</Kbd> Open</span>
          </div>
          <span className="font-mono text-[10.5px]">mono/board</span>
        </div>
      </div>
    </div>
  );
};

/* ----------------------------- Trash Drawer ----------------------------- */
export const TrashDrawer: React.FC = () => {
  const open = useBoardlyStore((s) => s.trashOpen);
  const setOpen = useBoardlyStore((s) => s.setTrashOpen);
  const boards = useBoardlyStore((s) => s.boards);
  const cards = useBoardlyStore((s) => s.cards);
  const restoreBoardCascade = useBoardlyStore((s) => s.restoreBoardCascade);
  const purgeBoardCascade = useBoardlyStore((s) => s.purgeBoardCascade);
  const restoreCards = useBoardlyStore((s) => s.restoreCards);
  const purgeCards = useBoardlyStore((s) => s.purgeCards);
  const emptyTrash = useBoardlyStore((s) => s.emptyTrash);

  if (!open) return null;

  const deletedBoards = Object.values(boards)
    .filter((b) => b.deletedAt != null)
    .filter((b) => !b.parentBoardId || boards[b.parentBoardId]?.deletedAt == null)
    .sort((a, b) => (b.deletedAt ?? 0) - (a.deletedAt ?? 0));

  const deletedBoardIds = new Set(
    Object.values(boards).filter((b) => b.deletedAt != null).map((b) => b.id)
  );
  const deletedCards = Object.values(cards)
    .filter((c) => c.deletedAt != null && !deletedBoardIds.has(c.boardId) && c.type !== 'board')
    .sort((a, b) => (b.deletedAt ?? 0) - (a.deletedAt ?? 0));

  const hasItems = deletedBoards.length > 0 || deletedCards.length > 0;

  return (
    <div
      className="animate-mb-fade fixed inset-0 z-[9800] flex justify-end bg-black/35 backdrop-blur-[1px]"
      onClick={() => setOpen(false)}
      role="dialog"
      aria-modal="true"
      aria-label="Trash"
    >
      <div
        className="animate-mb-drawer flex h-full w-full max-w-[380px] flex-col border-l border-border bg-surface-elevated text-text-primary shadow-dialog"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-border px-4 py-3.5">
          <div className="flex items-center gap-2">
            <Trash2 size={15} strokeWidth={1.7} className="text-danger" />
            <h2 className="text-[15px] font-semibold tracking-[-0.015em]">Trash</h2>
          </div>
          <div className="flex items-center gap-1.5">
            {hasItems && (
              <Button
                variant="danger"
                size="sm"
                onClick={() => {
                  if (window.confirm('Permanently delete all items in Trash? This cannot be undone.')) {
                    void emptyTrash();
                  }
                }}
              >
                Empty
              </Button>
            )}
            <IconButton onClick={() => setOpen(false)} aria-label="Close Trash">
              <X size={15} />
            </IconButton>
          </div>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto p-4">
          {deletedBoards.length > 0 && (
            <section>
              <h3 className="mb-2 text-[10.5px] font-semibold uppercase tracking-wider text-text-tertiary">
                Boards · {deletedBoards.length}
              </h3>
              <div className="space-y-2">
                {deletedBoards.map((b) => (
                  <div
                    key={b.id}
                    className="flex items-center justify-between gap-2 rounded-lg border border-border bg-surface p-3"
                  >
                    <div className="min-w-0">
                      <div className="truncate text-[13px] font-medium text-text-primary">{b.title}</div>
                      <div className="text-[11px] text-text-tertiary">
                        Deleted {formatRelativeTime(b.deletedAt ?? b.updatedAt)}
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-0.5">
                      <IconButton
                        title="Restore board & contents"
                        aria-label={`Restore ${b.title}`}
                        onClick={() => restoreBoardCascade(b.id)}
                        className="hover:bg-success-soft hover:text-success"
                      >
                        <RotateCcw size={13} strokeWidth={1.7} />
                      </IconButton>
                      <IconButton
                        danger
                        title="Delete permanently"
                        aria-label={`Permanently delete ${b.title}`}
                        onClick={() => void purgeBoardCascade(b.id)}
                      >
                        <Trash2 size={13} strokeWidth={1.7} />
                      </IconButton>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {deletedCards.length > 0 && (
            <section>
              <h3 className="mb-2 text-[10.5px] font-semibold uppercase tracking-wider text-text-tertiary">
                Cards · {deletedCards.length}
              </h3>
              <div className="space-y-2">
                {deletedCards.map((c) => (
                  <div
                    key={c.id}
                    className="flex items-center justify-between gap-2 rounded-lg border border-border bg-surface p-3"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="rounded-xs border border-border bg-surface-hover px-1.5 py-0.5 font-mono text-[9.5px] uppercase text-text-secondary">
                          {c.type}
                        </span>
                        <span className="truncate text-[13px] font-medium text-text-primary">
                          {c.title || cardToSearchText(c).slice(0, 32) || 'Untitled card'}
                        </span>
                      </div>
                      <div className="mt-0.5 text-[11px] text-text-tertiary">
                        {boards[c.boardId]?.title ?? 'Board'} · {formatRelativeTime(c.deletedAt ?? c.updatedAt)}
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-0.5">
                      <IconButton
                        title="Restore card"
                        aria-label="Restore card"
                        onClick={() => restoreCards([c.id])}
                        className="hover:bg-success-soft hover:text-success"
                      >
                        <RotateCcw size={13} strokeWidth={1.7} />
                      </IconButton>
                      <IconButton
                        danger
                        title="Delete permanently"
                        aria-label="Permanently delete card"
                        onClick={() => void purgeCards([c.id])}
                      >
                        <Trash2 size={13} strokeWidth={1.7} />
                      </IconButton>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {!hasItems && (
            <div className="flex flex-col items-center justify-center py-24 text-center">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-surface-hover text-text-tertiary">
                <Trash2 size={18} strokeWidth={1.5} />
              </div>
              <p className="mt-3 text-[13.5px] font-medium text-text-primary">Trash is empty</p>
              <p className="mt-1 max-w-[220px] text-[12px] text-text-tertiary">
                Deleted boards and cards appear here until you restore or permanently remove them.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

/* ----------------------------- Export / Import Modal ----------------------------- */
export const ExportModal: React.FC = () => {
  const open = useBoardlyStore((s) => s.exportOpen);
  const setOpen = useBoardlyStore((s) => s.setExportOpen);
  const currentBoardId = useBoardlyStore((s) => s.currentBoardId);
  const boards = useBoardlyStore((s) => s.boards);
  const cards = useBoardlyStore((s) => s.cards);
  const theme = useBoardlyStore((s) => s.settings.theme);
  const flushSave = useBoardlyStore((s) => s.flushSave);
  const importBoardFile = useBoardlyStore((s) => s.importBoardFile);
  const toast = useBoardlyStore((s) => s.toast);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  const currentBoard = currentBoardId ? boards[currentBoardId] : null;
  const baseName = sanitizeFilename(currentBoard?.title ?? 'mono-board-workspace');

  const exportJson = async (scopeBoardId?: string) => {
    setBusy(true);
    try {
      await flushSave();
      const snapshot = await storageAdapter.exportSnapshot(scopeBoardId);
      const blob = new Blob([JSON.stringify(snapshot, null, 2)], { type: 'application/json' });
      downloadBlob(blob, `${scopeBoardId ? baseName : 'mono-board-full-backup'}.json`);
      toast('JSON backup downloaded', 'success');
    } catch (err) {
      console.error(err);
      toast('Export failed', 'error');
    } finally {
      setBusy(false);
    }
  };

  const exportMarkdown = () => {
    if (!currentBoard) return;
    const md = boardToMarkdown(currentBoard, Object.values(cards), boards);
    downloadBlob(new Blob([md], { type: 'text/markdown;charset=utf-8' }), `${baseName}.md`);
    toast('Markdown exported', 'success');
  };

  const exportPng = async () => {
    const el = document.querySelector('[data-canvas-root="true"]') as HTMLElement | null;
    if (!el) return;
    setBusy(true);
    try {
      const dataUrl = await toPng(el, {
        cacheBust: true,
        backgroundColor: theme === 'dark' ? '#161618' : '#f2f2f4',
        pixelRatio: 2,
      });
      const res = await fetch(dataUrl);
      const blob = await res.blob();
      downloadBlob(blob, `${baseName}.png`);
      toast('PNG exported', 'success');
    } catch (err) {
      console.error(err);
      toast('PNG export failed (external images may block canvas capture)', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBusy(true);
    try {
      await importBoardFile(file);
      setOpen(false);
    } catch (err) {
      console.error(err);
      toast('Could not import that JSON or Markdown file', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={() => setOpen(false)}
      title="Export & Import"
      description="Create portable local backups, restore JSON, or turn a Markdown file into a board."
    >
      <div className="space-y-1.5">
        {currentBoard && (
          <>
            <ExportRow
              icon={<FileJson size={16} strokeWidth={1.6} />}
              title="Current board as JSON"
              desc={`Includes "${currentBoard.title}", nested boards & files`}
              disabled={busy}
              onClick={() => void exportJson(currentBoard.id)}
            />
            <ExportRow
              icon={<FileText size={16} strokeWidth={1.6} />}
              title="Current board as Markdown"
              desc="Hierarchical .md export of notes, lists, tables & links"
              disabled={busy}
              onClick={exportMarkdown}
            />
            <ExportRow
              icon={<ImageIcon size={16} strokeWidth={1.6} />}
              title="Current view as PNG"
              desc="High-resolution raster image of the canvas"
              disabled={busy}
              onClick={() => void exportPng()}
            />
          </>
        )}
        <ExportRow
          icon={<Download size={16} strokeWidth={1.6} />}
          title="Full workspace backup"
          desc="All boards, cards, lines, and embedded assets (.json)"
          disabled={busy}
          onClick={() => void exportJson(undefined)}
        />
        <div className="my-2 border-t border-border" />
        <ExportRow
          icon={<Upload size={16} strokeWidth={1.6} />}
          title="Import JSON backup"
          desc="Restore boards and cards from a mono/board export"
          disabled={busy}
          accent
          onClick={() => fileInputRef.current?.click()}
        />
        <ExportRow
          icon={<FileText size={16} strokeWidth={1.6} />}
          title="Import Markdown"
          desc="Create a board and list every heading, note, link, image, and checklist"
          disabled={busy}
          accent
          onClick={() => fileInputRef.current?.click()}
        />
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept="application/json,.json,text/markdown,.md,.markdown,text/plain,.txt"
        className="hidden"
        onChange={(e) => void handleImport(e)}
      />
    </Dialog>
  );
};

const ExportRow: React.FC<{
  icon: React.ReactNode;
  title: string;
  desc: string;
  disabled?: boolean;
  accent?: boolean;
  onClick: () => void;
}> = ({ icon, title, desc, disabled, accent, onClick }) => (
  <button
    type="button"
    disabled={disabled}
    onClick={onClick}
    className="flex w-full items-center gap-3 rounded-lg border border-transparent bg-surface-hover/50 px-3 py-2.5 text-left transition-all duration-micro ease-apple hover:border-border hover:bg-surface-hover active:scale-[0.995] disabled:opacity-50"
  >
    <span
      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-border bg-surface ${
        accent ? 'text-accent' : 'text-text-secondary'
      }`}
    >
      {icon}
    </span>
    <span className="min-w-0">
      <span className="block text-[13px] font-medium text-text-primary">{title}</span>
      <span className="block truncate text-[11.5px] text-text-secondary">{desc}</span>
    </span>
  </button>
);

/* ----------------------------- Settings Modal ----------------------------- */
export const SettingsModal: React.FC = () => {
  const open = useBoardlyStore((s) => s.settingsOpen);
  const setOpen = useBoardlyStore((s) => s.setSettingsOpen);
  const settings = useBoardlyStore((s) => s.settings);
  const updateSettings = useBoardlyStore((s) => s.updateSettings);

  return (
    <Dialog
      open={open}
      onClose={() => setOpen(false)}
      title="Settings"
      description="Customize canvas appearance and keyboard workflow."
    >
      <div className="max-h-[min(72vh,620px)] space-y-4 overflow-y-auto pr-0.5">
        <div className="flex items-center justify-between gap-4">
          <div>
            <div className="text-[13px] font-medium text-text-primary">Appearance</div>
            <div className="text-[12px] text-text-secondary">Choose your workspace theme</div>
          </div>
          <div className="flex rounded-md border border-border bg-surface-hover p-0.5">
            <button
              type="button"
              onClick={() => updateSettings({ theme: 'light' })}
              className={`flex h-7 items-center gap-1.5 rounded-sm px-2.5 text-[12px] font-medium transition-all duration-micro ${
                settings.theme === 'light'
                  ? 'bg-surface text-text-primary shadow-control'
                  : 'text-text-secondary hover:text-text-primary'
              }`}
            >
              <Sun size={13} strokeWidth={1.7} /> Light
            </button>
            <button
              type="button"
              onClick={() => updateSettings({ theme: 'dark' })}
              className={`flex h-7 items-center gap-1.5 rounded-sm px-2.5 text-[12px] font-medium transition-all duration-micro ${
                settings.theme === 'dark'
                  ? 'bg-surface text-text-primary shadow-control'
                  : 'text-text-secondary hover:text-text-primary'
              }`}
            >
              <Moon size={13} strokeWidth={1.7} /> Dark
            </button>
          </div>
        </div>

        <div className="border-t border-border pt-4">
          <div className="mb-2.5 flex items-center gap-2.5">
            <Type size={15} strokeWidth={1.6} className="text-text-tertiary" />
            <div>
              <div className="text-[13px] font-medium text-text-primary">Font</div>
              <div className="text-[12px] text-text-secondary">Applies across the whole workspace</div>
            </div>
          </div>
          <FontDropdown
            value={settings.fontId}
            onChange={(fontId) => updateSettings({ fontId })}
          />
        </div>

        <div className="border-t border-border pt-4 space-y-3.5">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-2.5">
              <Grid3x3 size={15} strokeWidth={1.6} className="text-text-tertiary" />
              <div>
                <div className="text-[13px] font-medium text-text-primary">Show dot grid</div>
                <div className="text-[12px] text-text-secondary">Subtle spatial alignment dots</div>
              </div>
            </div>
            <Toggle
              checked={settings.showGrid}
              onChange={(showGrid) => updateSettings({ showGrid })}
              label="Show dot grid"
            />
          </div>

          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-2.5">
              <CheckSquare size={15} strokeWidth={1.6} className="text-text-tertiary" />
              <div>
                <div className="text-[13px] font-medium text-text-primary">Snap to grid</div>
                <div className="text-[12px] text-text-secondary">
                  Align cards to {settings.gridSize}px increments
                </div>
              </div>
            </div>
            <Toggle
              checked={settings.snapToGrid}
              onChange={(snapToGrid) => updateSettings({ snapToGrid })}
              label="Snap to grid"
            />
          </div>
        </div>

        <div className="border-t border-border pt-4">
          <h3 className="mb-2.5 text-[10.5px] font-semibold uppercase tracking-wider text-text-tertiary">
            Keyboard shortcuts
          </h3>
          <div className="grid grid-cols-1 gap-y-2 text-[12px] sm:grid-cols-2">
            <Shortcut k="Space + Drag" label="Pan" />
            <Shortcut k="⌘ / Ctrl + Scroll" label="Zoom" />
            <Shortcut k="⌘K" label="Search" />
            <Shortcut k="⌘Z" label="Undo" />
            <Shortcut k="⇧⌘Z" label="Redo" />
            <Shortcut k="⌘D" label="Duplicate" />
            <Shortcut k="⌘A" label="Select all" />
            <Shortcut k="Delete" label="Trash" />
          </div>
        </div>
      </div>
    </Dialog>
  );
};

const FontDropdown: React.FC<{ value: string; onChange: (fontId: string) => void }> = ({
  value,
  onChange,
}) => {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const selected = getAppFont(value);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      event.stopImmediatePropagation();
      setOpen(false);
    };
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown, true);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown, true);
    };
  }, [open]);

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
        className="flex h-9 w-full items-center justify-between gap-3 rounded-md border border-border bg-surface px-3 text-left text-[13px] text-text-primary shadow-control transition-colors duration-micro hover:border-border-strong"
        style={{ fontFamily: fontStack(selected) }}
      >
        <span className="truncate">{selected.name}</span>
        <ChevronDown size={14} className={`shrink-0 text-text-tertiary transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div
          role="listbox"
          aria-label="Workspace font"
          className="absolute z-20 mt-1 max-h-56 w-full overflow-y-auto rounded-md border border-border bg-surface-elevated py-1 shadow-popover"
        >
          {APP_FONTS.map((font) => {
            const active = font.id === selected.id;
            return (
              <button
                key={font.id}
                type="button"
                role="option"
                aria-selected={active}
                onClick={() => {
                  onChange(font.id);
                  setOpen(false);
                }}
                className={`flex w-full items-center justify-between gap-2 px-3 py-1.5 text-left text-[13px] ${
                  active ? 'bg-accent-soft text-text-primary' : 'text-text-secondary hover:bg-surface-hover hover:text-text-primary'
                }`}
                style={{ fontFamily: fontStack(font) }}
              >
                <span className="truncate">{font.name}</span>
                {active && <Check size={13} className="shrink-0 text-accent" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};

const Shortcut: React.FC<{ k: string; label: string }> = ({ k, label }) => (
  <div className="flex items-center justify-between gap-2 pr-3">
    <span className="text-text-secondary">{label}</span>
    <Kbd>{k}</Kbd>
  </div>
);

/* ----------------------------- Toast Container ----------------------------- */
export const ToastContainer: React.FC = () => {
  const toasts = useBoardlyStore((s) => s.toasts);
  const dismissToast = useBoardlyStore((s) => s.dismissToast);

  if (toasts.length === 0) return null;

  return (
    <div className="pointer-events-none fixed bottom-16 right-4 z-[9999] flex flex-col gap-2 md:bottom-5 md:right-5">
      {toasts.map((t) => (
        <div
          key={t.id}
          onClick={() => dismissToast(t.id)}
          className={`mb-popover-glass animate-mb-dialog pointer-events-auto flex cursor-pointer items-center gap-2 rounded-lg border px-3.5 py-2 text-[12.5px] font-medium ${
            t.tone === 'error'
              ? 'border-danger/30 text-danger'
              : t.tone === 'success'
                ? 'border-success/30 text-success'
                : 'border-border text-text-primary'
          }`}
        >
          {t.message}
        </div>
      ))}
    </div>
  );
};
