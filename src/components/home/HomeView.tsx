import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowUpRight,
  FolderKanban,
  GitFork,
  LayoutGrid,
  List,
  Plus,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import { isDatabaseMode } from '../../config/features';
import { useBoardlyStore } from '../../store/useBoardlyStore';
import { formatRelativeTime } from '../../utils/format';
import { Button, IconButton, Input } from '../ui/primitives';
import { MiniBoardPreview } from './MiniBoardPreview';
import { BoardMapView } from './BoardMapView';

const BOARD_COLORS = ['#18181b', '#0071e3', '#30a14e', '#6e56cf', '#c97a00', '#d94862', '#0d9488'];
type ViewMode = 'gallery' | 'index' | 'map';

const STORAGE_KEY = 'mono-board-home-view';

function readInitialView(): ViewMode {
  try {
    const v = window.localStorage.getItem(STORAGE_KEY);
    if (v === 'gallery' || v === 'index' || v === 'map') return v;
  } catch {
    // ignore storage errors
  }
  return 'gallery';
}

export const HomeView: React.FC = () => {
  const boards = useBoardlyStore((s) => s.boards);
  const cards = useBoardlyStore((s) => s.cards);
  const connections = useBoardlyStore((s) => s.connections);
  const openBoard = useBoardlyStore((s) => s.openBoard);
  const createBoard = useBoardlyStore((s) => s.createBoard);
  const deleteBoardCascade = useBoardlyStore((s) => s.deleteBoardCascade);
  const importBoardFile = useBoardlyStore((s) => s.importBoardFile);
  const toast = useBoardlyStore((s) => s.toast);

  const [query, setQuery] = useState('');
  const [newTitle, setNewTitle] = useState('');
  const [newColor, setNewColor] = useState(BOARD_COLORS[0]);
  const [creating, setCreating] = useState(false);
  const [importing, setImporting] = useState(false);
  const [viewMode, setViewMode] = useState<ViewMode>(readInitialView);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const switchView = (mode: ViewMode) => {
    setViewMode(mode);
    try {
      window.localStorage.setItem(STORAGE_KEY, mode);
    } catch {
      // ignore
    }
  };

  const allBoards = useMemo(() => Object.values(boards), [boards]);
  const allCards = useMemo(() => Object.values(cards), [cards]);
  const allConnections = useMemo(() => Object.values(connections), [connections]);

  const activeBoards = useMemo(
    () => allBoards.filter((b) => b.deletedAt == null),
    [allBoards]
  );

  const activeCardsCount = useMemo(
    () => allCards.filter((c) => c.deletedAt == null).length,
    [allCards]
  );

  const nestedCount = useMemo(
    () => activeBoards.filter((b) => b.parentBoardId != null).length,
    [activeBoards]
  );

  const rootBoards = useMemo(() => {
    const q = query.trim().toLowerCase();
    return activeBoards
      .filter((b) => b.parentBoardId == null)
      .filter((b) => !q || b.title.toLowerCase().includes(q))
      .sort((a, b) => b.updatedAt - a.updatedAt);
  }, [activeBoards, query]);

  const filteredAllBoards = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return activeBoards;
    return activeBoards.filter((b) => b.title.toLowerCase().includes(q));
  }, [activeBoards, query]);

  const getBoardMeta = (boardId: string) => {
    const bCards = allCards.filter((c) => c.boardId === boardId && c.deletedAt == null);
    const subBoards = activeBoards.filter((b) => b.parentBoardId === boardId).length;
    const notes = bCards.filter((c) => c.type === 'note' || c.type === 'comment' || c.type === 'heading' || c.type === 'card').length;
    const media = bCards.filter((c) => c.type === 'image' || c.type === 'embed' || c.type === 'file' || c.type === 'link').length;
    const tasks = bCards.filter((c) => c.type === 'todo').length;
    return { total: bCards.length, subBoards, notes, media, tasks };
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const b = createBoard(newTitle || 'Untitled Board', null, newColor);
    setNewTitle('');
    setCreating(false);
    openBoard(b.id);
  };

  const startCreate = () => {
    setNewColor(BOARD_COLORS[activeBoards.length % BOARD_COLORS.length]);
    setCreating(true);
  };

  const handleImportFiles = async (files: FileList | File[] | null) => {
    const file = files?.[0];
    if (!file) return;
    setImporting(true);
    try {
      await importBoardFile(file);
    } catch (err) {
      console.error(err);
      toast('Could not import that JSON or Markdown file', 'error');
    } finally {
      setImporting(false);
    }
  };

  return (
    <div
      className="h-full w-full overflow-y-auto bg-bg px-6 py-10 text-text-primary md:px-12 md:py-12"
      style={{
        backgroundImage: 'radial-gradient(var(--color-grid-dot) 1px, transparent 1px)',
        backgroundSize: '28px 28px',
      }}
      onDragOver={(e) => {
        if (Array.from(e.dataTransfer.types).includes('Files')) e.preventDefault();
      }}
      onDrop={(e) => {
        if (!e.dataTransfer.files.length) return;
        e.preventDefault();
        void handleImportFiles(e.dataTransfer.files);
      }}
    >
      <div className="mx-auto max-w-6xl pb-16">
        {/* Top editorial header + live spatial telemetry */}
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <div>
            <div className="mb-2 flex flex-wrap items-center gap-2 font-mono text-[10.5px] uppercase tracking-[0.08em] text-text-tertiary">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-1.5 w-1.5 rounded-full bg-success" />
                {isDatabaseMode() ? 'Cloud Vault' : 'Local Vault'}
              </span>
              <span>·</span>
              <span>{String(activeBoards.length).padStart(2, '0')} boards</span>
              <span>·</span>
              <span>{String(activeCardsCount).padStart(2, '0')} cards</span>
              {nestedCount > 0 && (
                <>
                  <span>·</span>
                  <span>{String(nestedCount).padStart(2, '0')} nested</span>
                </>
              )}
            </div>
            <h1 className="font-serif text-[40px] font-normal leading-none tracking-[-0.03em] text-text-primary">
              Boards
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Segmented view switcher */}
            <div
              role="tablist"
              aria-label="Board view mode"
              className="flex h-8 items-center rounded-md border border-border bg-surface-elevated p-0.5 shadow-control"
            >
              <ViewTab
                active={viewMode === 'gallery'}
                onClick={() => switchView('gallery')}
                icon={<LayoutGrid size={13} strokeWidth={1.7} />}
                label="Gallery"
              />
              <ViewTab
                active={viewMode === 'index'}
                onClick={() => switchView('index')}
                icon={<List size={13} strokeWidth={1.7} />}
                label="Index"
              />
              <ViewTab
                active={viewMode === 'map'}
                onClick={() => switchView('map')}
                icon={<GitFork size={13} strokeWidth={1.7} />}
                label="Map"
              />
            </div>

            <div className="relative">
              <Search
                size={13.5}
                strokeWidth={1.7}
                className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-text-tertiary"
              />
              <Input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Filter…"
                className="w-40 pl-8 sm:w-48"
              />
            </div>

            <Button variant="secondary" disabled={importing} onClick={() => fileInputRef.current?.click()}>
              <Upload size={14} strokeWidth={1.8} />
              Import
            </Button>
            <Button variant="primary" onClick={startCreate}>
              <Plus size={14} strokeWidth={2} />
              New board
            </Button>
          </div>
        </div>
        <input
          ref={fileInputRef}
          type="file"
          accept="application/json,.json,text/markdown,.md,.markdown,text/plain,.txt"
          className="hidden"
          onChange={(e) => {
            void handleImportFiles(e.target.files);
            e.target.value = '';
          }}
        />

        {/* Inline board creator with accent swatch picker */}
        {creating && (
          <form
            onSubmit={handleCreate}
            className="mb-popover-glass animate-mb-dialog mt-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border p-3"
          >
            <div className="flex min-w-[220px] flex-1 items-center gap-3">
              <span
                className="h-3 w-3 shrink-0 rounded-full"
                style={{ backgroundColor: newColor }}
              />
              <Input
                type="text"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="Name your new board…"
                autoFocus
                className="flex-1 border-transparent bg-transparent text-[14px] font-medium focus:border-border"
              />
            </div>

            <div className="flex items-center gap-1.5" aria-label="Board accent color">
              {BOARD_COLORS.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  onClick={() => setNewColor(hex)}
                  aria-label={`Select color ${hex}`}
                  className={`h-4 w-4 rounded-full transition-transform duration-micro ${
                    newColor === hex ? 'scale-125 ring-2 ring-accent ring-offset-2 ring-offset-surface' : 'opacity-70 hover:opacity-100'
                  }`}
                  style={{ backgroundColor: hex }}
                />
              ))}
            </div>

            <div className="flex items-center gap-1.5">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setCreating(false);
                  setNewTitle('');
                }}
              >
                Cancel
              </Button>
              <Button variant="primary" size="sm" type="submit">
                Create & open
              </Button>
            </div>
          </form>
        )}

        {/* -------------------------- MAP VIEW -------------------------- */}
        {viewMode === 'map' && (
          <BoardMapView
            boards={filteredAllBoards}
            allCards={allCards}
            allConnections={allConnections}
            allCardsById={cards}
            onOpenBoard={openBoard}
            onCreateChild={startCreate}
          />
        )}

        {/* ------------------------- INDEX VIEW ------------------------- */}
        {viewMode === 'index' && (
          <div className="mt-7 overflow-hidden rounded-xl border border-border bg-surface shadow-card">
            <div className="grid grid-cols-[minmax(0,1fr)_88px_88px_100px_44px] items-center gap-3 border-b border-border px-4 py-2.5 font-mono text-[10px] uppercase tracking-wider text-text-tertiary">
              <span>Board</span>
              <span className="hidden text-right sm:block">Sub-boards</span>
              <span className="text-right">Cards</span>
              <span className="hidden text-right sm:block">Updated</span>
              <span />
            </div>

            {rootBoards.map((board) => {
              const meta = getBoardMeta(board.id);
              return (
                <div
                  key={board.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => openBoard(board.id)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      openBoard(board.id);
                    }
                  }}
                  className="group grid grid-cols-[minmax(0,1fr)_88px_88px_100px_44px] items-center gap-3 border-b border-border px-4 py-2.5 last:border-b-0 transition-colors duration-micro hover:bg-surface-hover"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <MiniBoardPreview
                      board={board}
                      cards={allCards}
                      connections={allConnections}
                      allCardsById={cards}
                      className="h-10 w-16 shrink-0 rounded-sm"
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span
                          className="h-2 w-2 shrink-0 rounded-full"
                          style={{ backgroundColor: board.color || 'var(--color-ink)' }}
                        />
                        <span className="truncate text-[13.5px] font-medium text-text-primary">
                          {board.title}
                        </span>
                      </div>
                      <div className="mt-0.5 flex items-center gap-2 font-mono text-[10.5px] text-text-tertiary">
                        {meta.notes > 0 && <span>{meta.notes}n</span>}
                        {meta.tasks > 0 && <span>{meta.tasks}t</span>}
                        {meta.media > 0 && <span>{meta.media}m</span>}
                        {meta.total === 0 && <span>empty</span>}
                      </div>
                    </div>
                  </div>

                  <span className="hidden text-right font-mono text-[12px] text-text-secondary sm:block">
                    {meta.subBoards > 0 ? meta.subBoards : '—'}
                  </span>
                  <span className="text-right font-mono text-[12px] text-text-secondary">
                    {meta.total}
                  </span>
                  <span className="hidden text-right text-[12px] text-text-tertiary sm:block">
                    {formatRelativeTime(board.updatedAt)}
                  </span>
                  <div className="flex justify-end">
                    <IconButton
                      danger
                      title="Move to Trash"
                      aria-label={`Move ${board.title} to Trash`}
                      onClick={(e) => {
                        e.stopPropagation();
                        deleteBoardCascade(board.id);
                      }}
                      className="opacity-0 group-hover:opacity-100 group-focus-within:opacity-100"
                    >
                      <Trash2 size={13.5} strokeWidth={1.6} />
                    </IconButton>
                  </div>
                </div>
              );
            })}

            {rootBoards.length === 0 && (
              <div className="py-16 text-center text-[13px] text-text-tertiary">
                No boards match “{query}”
              </div>
            )}
          </div>
        )}

        {/* ----------------------- GALLERY VIEW (CONTACT SHEET) ----------------------- */}
        {viewMode === 'gallery' && (
          <div className="mt-7 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {rootBoards.map((board, idx) => {
              const meta = getBoardMeta(board.id);
              const isFeatured = idx === 0 && !query.trim() && rootBoards.length >= 2;
              const accent = board.color || 'var(--color-ink)';

              return (
                <div
                  key={board.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => openBoard(board.id)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      openBoard(board.id);
                    }
                  }}
                  className={`group relative flex flex-col overflow-hidden rounded-xl border border-border bg-surface p-2.5 text-left shadow-card transition-all duration-surface ease-apple hover:-translate-y-0.5 hover:border-border-strong hover:shadow-card-hover active:scale-[0.996] ${
                    isFeatured ? 'sm:col-span-2' : ''
                  }`}
                >
                  {/* Live miniature blueprint preview */}
                  <div className="relative">
                    <MiniBoardPreview
                      board={board}
                      cards={allCards}
                      connections={allConnections}
                      allCardsById={cards}
                      className={isFeatured ? 'h-[224px] w-full' : 'h-[172px] w-full'}
                    />

                    {/* Subtle hover corner open cue */}
                    <span className="mb-popover-glass pointer-events-none absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-md border border-border text-text-primary opacity-0 transition-all duration-micro group-hover:opacity-100">
                      <ArrowUpRight size={14} strokeWidth={1.8} />
                    </span>

                    {/* Sub-board badge if nested boards exist */}
                    {meta.subBoards > 0 && (
                      <span className="mb-popover-glass pointer-events-none absolute bottom-2 left-2 inline-flex items-center gap-1 rounded-full border border-border px-2 py-0.5 font-mono text-[10px] font-medium text-text-secondary">
                        <FolderKanban size={10} strokeWidth={1.8} />
                        {meta.subBoards} nested
                      </span>
                    )}
                  </div>

                  {/* Calm typographic footer */}
                  <div className="flex items-start justify-between gap-2 px-1.5 pb-1 pt-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span
                          className="h-2 w-2 shrink-0 rounded-full"
                          style={{ backgroundColor: accent }}
                        />
                        <h3
                          className={`truncate font-semibold tracking-[-0.018em] text-text-primary ${
                            isFeatured ? 'text-[16.5px]' : 'text-[14.5px]'
                          }`}
                        >
                          {board.title}
                        </h3>
                      </div>

                      <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 pl-4 font-mono text-[10.5px] text-text-tertiary">
                        <span>
                          {meta.total} {meta.total === 1 ? 'card' : 'cards'}
                        </span>
                        {isFeatured && meta.notes > 0 && <span>{meta.notes} notes</span>}
                        {isFeatured && meta.tasks > 0 && <span>{meta.tasks} to-do</span>}
                        {isFeatured && meta.media > 0 && <span>{meta.media} media</span>}
                        <span className="font-sans">{formatRelativeTime(board.updatedAt)}</span>
                      </div>
                    </div>

                    <IconButton
                      danger
                      title="Move to Trash"
                      aria-label={`Move ${board.title} to Trash`}
                      onClick={(e) => {
                        e.stopPropagation();
                        deleteBoardCascade(board.id);
                      }}
                      className="opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100"
                    >
                      <Trash2 size={13.5} strokeWidth={1.6} />
                    </IconButton>
                  </div>
                </div>
              );
            })}

            {/* Architectural dashed new-board slot */}
            {!query.trim() && (
              <button
                type="button"
                onClick={startCreate}
                className="group flex min-h-[246px] flex-col items-center justify-center rounded-xl border border-dashed border-border-strong bg-transparent p-6 text-center transition-all duration-surface ease-apple hover:border-accent hover:bg-accent-soft/40 active:scale-[0.996]"
              >
                <span className="flex h-10 w-10 items-center justify-center rounded-lg border border-border bg-surface text-text-secondary transition-all duration-micro group-hover:border-accent group-hover:text-accent">
                  <Plus size={18} strokeWidth={1.7} />
                </span>
                <span className="mt-3 text-[13.5px] font-medium text-text-primary">
                  New board
                </span>
                <span className="mt-0.5 font-mono text-[10.5px] text-text-tertiary">
                  blank spatial canvas
                </span>
              </button>
            )}

            {rootBoards.length === 0 && query.trim() && (
              <div className="col-span-full flex flex-col items-center justify-center rounded-2xl border border-dashed border-border-strong py-20 text-center">
                <FolderKanban size={20} strokeWidth={1.5} className="text-text-tertiary" />
                <p className="mt-3 text-[14px] font-medium text-text-primary">No matching boards</p>
                <p className="mt-1 text-[12.5px] text-text-secondary">
                  Nothing matched “{query}”. Try clearing the filter.
                </p>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

const ViewTab: React.FC<{
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
}> = ({ active, onClick, icon, label }) => (
  <button
    type="button"
    role="tab"
    aria-selected={active}
    onClick={onClick}
    className={`flex h-7 items-center gap-1.5 rounded-sm px-2.5 text-[12px] font-medium transition-all duration-micro ${
      active
        ? 'bg-surface-active text-text-primary'
        : 'text-text-secondary hover:text-text-primary'
    }`}
  >
    {icon}
    <span className="hidden sm:inline">{label}</span>
  </button>
);
