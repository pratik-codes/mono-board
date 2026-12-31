import React, { useRef, useState } from 'react';
import {
  CheckSquare,
  Columns3,
  FileUp,
  FolderKanban,
  Heading,
  ImagePlus,
  LayoutGrid,
  Link2,
  MapPin,
  MessageSquare,
  Minus,
  MoreHorizontal,
  MoveUpRight,
  Palette,
  PenTool,
  StickyNote,
  Table2,
  Trash2,
} from 'lucide-react';
import type { CardType } from '../../types/domain';
import { useBoardlyStore } from '../../store/useBoardlyStore';
import { getImageDimensions, saveFileAsAsset } from '../../utils/assets';
import { screenToWorld } from '../../utils/geometry';

export const LeftToolbar: React.FC = () => {
  const currentBoardId = useBoardlyStore((s) => s.currentBoardId);
  const boards = useBoardlyStore((s) => s.boards);
  const cards = useBoardlyStore((s) => s.cards);
  const activeTool = useBoardlyStore((s) => s.activeTool);
  const trashDragOver = useBoardlyStore((s) => s.trashDragOver);

  const addCard = useBoardlyStore((s) => s.addCard);
  const createBoardCard = useBoardlyStore((s) => s.createBoardCard);
  const setActiveTool = useBoardlyStore((s) => s.setActiveTool);
  const setEditingCardId = useBoardlyStore((s) => s.setEditingCardId);
  const setTrashOpen = useBoardlyStore((s) => s.setTrashOpen);
  const toast = useBoardlyStore((s) => s.toast);

  const [moreOpen, setMoreOpen] = useState(false);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const deletedBoardIds = new Set(
    Object.values(boards).filter((b) => b.deletedAt != null).map((b) => b.id)
  );
  const trashCount =
    Object.values(boards).filter(
      (b) => b.deletedAt != null && (!b.parentBoardId || boards[b.parentBoardId]?.deletedAt == null)
    ).length +
    Object.values(cards).filter(
      (c) => c.deletedAt != null && !deletedBoardIds.has(c.boardId) && c.type !== 'board'
    ).length;

  const getViewportCenter = () => {
    const canvasEl = document.querySelector('[data-canvas-root="true"]');
    const board = currentBoardId ? boards[currentBoardId] : null;
    if (!canvasEl || !board) return { x: 180, y: 140 };
    const r = canvasEl.getBoundingClientRect();
    const wp = screenToWorld(r.width / 2, r.height / 2, board.viewport);
    const jitter = () => (Math.random() - 0.5) * 40;
    return { x: Math.round(wp.x + jitter()), y: Math.round(wp.y + jitter()) };
  };

  const spawn = (type: CardType) => {
    if (!currentBoardId) {
      toast('Open a board first to add cards', 'info');
      return;
    }
    const { x, y } = getViewportCenter();
    if (type === 'board') {
      createBoardCard(currentBoardId, x - 95, y - 66, 'New Board');
      return;
    }
    const card = addCard(currentBoardId, type, x - 130, y - 70);
    if (['note', 'link', 'comment', 'heading', 'card'].includes(type)) {
      setEditingCardId(card.id);
    }
    setActiveTool('select');
  };

  const handleImagePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (!currentBoardId || files.length === 0) return;
    const center = getViewportCenter();
    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      const asset = await saveFileAsAsset(file);
      const dims = await getImageDimensions(file);
      const maxW = 360;
      const ratio = dims ? dims.height / Math.max(dims.width, 1) : 0.75;
      const w = dims ? Math.min(maxW, Math.max(180, dims.width)) : 300;
      const h = Math.round(w * ratio);
      addCard(currentBoardId, 'image', center.x - w / 2 + i * 24, center.y - h / 2 + i * 24, {
        width: w,
        height: h,
        extra: {
          assetId: asset.id,
          name: asset.name,
          mimeType: asset.mimeType,
          size: asset.size,
          naturalWidth: dims?.width,
          naturalHeight: dims?.height,
        },
      });
    }
  };

  const handleFilePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (!currentBoardId || files.length === 0) return;
    const center = getViewportCenter();
    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      const asset = await saveFileAsAsset(file);
      addCard(currentBoardId, 'file', center.x - 130 + i * 20, center.y - 50 + i * 20, {
        extra: {
          assetId: asset.id,
          name: asset.name,
          mimeType: asset.mimeType,
          size: asset.size,
        },
      });
    }
  };

  const dragProps = (type: CardType) => ({
    draggable: true,
    onDragStart: (e: React.DragEvent) => {
      e.dataTransfer.setData('application/boardly-tool', type);
      e.dataTransfer.effectAllowed = 'copy';
    },
  });

  const itemClass = (active = false) =>
    `flex shrink-0 flex-col items-center justify-center gap-0.5 rounded-md px-1.5 py-1.5 text-[10px] font-medium tracking-[-0.005em] transition-all duration-micro ease-apple md:w-full ${
      active
        ? 'bg-accent-soft text-accent'
        : 'text-text-secondary hover:bg-surface-hover hover:text-text-primary active:scale-[0.96]'
    }`;

  return (
    <aside
      aria-label="Canvas elements"
      className="mb-glass fixed bottom-3 left-3 right-3 z-30 flex flex-row items-center justify-between gap-1 rounded-xl border border-border px-1.5 py-1.5 shadow-popover [transform:none] md:static md:h-full md:w-[64px] md:shrink-0 md:flex-col md:rounded-none md:border-y-0 md:border-l-0 md:border-r md:px-1.5 md:py-2 md:shadow-none"
    >
      <div className="flex flex-1 flex-row items-center gap-0.5 overflow-x-auto md:w-full md:flex-col md:overflow-x-visible md:overflow-y-auto">
        <button type="button" className={itemClass()} onClick={() => spawn('note')} {...dragProps('note')} title="Note (drag or click)">
          <StickyNote size={16} strokeWidth={1.6} />
          <span>Note</span>
        </button>

        <button type="button" className={itemClass()} onClick={() => spawn('link')} {...dragProps('link')} title="Link or embed">
          <Link2 size={16} strokeWidth={1.6} />
          <span>Link</span>
        </button>

        <button type="button" className={itemClass()} onClick={() => spawn('todo')} {...dragProps('todo')} title="To-do list">
          <CheckSquare size={16} strokeWidth={1.6} />
          <span>To-do</span>
        </button>

        <button
          type="button"
          className={itemClass(activeTool === 'line')}
          onClick={() => setActiveTool(activeTool === 'line' ? 'select' : 'line')}
          title="Line / arrow connector"
        >
          <MoveUpRight size={16} strokeWidth={1.6} />
          <span>Line</span>
        </button>

        <button type="button" className={itemClass()} onClick={() => spawn('board')} {...dragProps('board')} title="Nested board">
          <FolderKanban size={16} strokeWidth={1.6} />
          <span>Board</span>
        </button>

        <button type="button" className={itemClass()} onClick={() => spawn('column')} {...dragProps('column')} title="Column container">
          <Columns3 size={16} strokeWidth={1.6} />
          <span>Column</span>
        </button>

        <button type="button" className={itemClass()} onClick={() => spawn('comment')} {...dragProps('comment')} title="Sticky comment">
          <MessageSquare size={16} strokeWidth={1.6} />
          <span>Comment</span>
        </button>

        <button type="button" className={itemClass()} onClick={() => spawn('table')} {...dragProps('table')} title="Table">
          <Table2 size={16} strokeWidth={1.6} />
          <span>Table</span>
        </button>

        <div className="relative md:w-full">
          <button
            type="button"
            className={itemClass(moreOpen)}
            onClick={() => setMoreOpen((v) => !v)}
            title="More elements"
          >
            <MoreHorizontal size={16} strokeWidth={1.6} />
            <span>More</span>
          </button>

          {moreOpen && (
            <>
              <div className="fixed inset-0 z-40" onClick={() => setMoreOpen(false)} />
              <div className="mb-popover-glass animate-mb-dialog fixed bottom-20 left-3 z-50 w-48 rounded-lg border border-border p-1.5 text-text-primary md:bottom-auto md:left-[72px] md:top-[288px]">
                <div className="px-2 pb-1 pt-0.5 text-[10px] font-semibold uppercase tracking-wider text-text-tertiary">
                  Elements
                </div>
                <MoreItem
                  icon={<Palette size={14} strokeWidth={1.6} />}
                  label="Color swatch"
                  onClick={() => {
                    spawn('swatch');
                    setMoreOpen(false);
                  }}
                />
                <MoreItem
                  icon={<Minus size={14} strokeWidth={1.6} />}
                  label="Divider"
                  onClick={() => {
                    spawn('divider');
                    setMoreOpen(false);
                  }}
                />
                <MoreItem
                  icon={<Heading size={14} strokeWidth={1.6} />}
                  label="Header"
                  onClick={() => {
                    spawn('heading');
                    setMoreOpen(false);
                  }}
                />
                <MoreItem
                  icon={<LayoutGrid size={14} strokeWidth={1.6} />}
                  label="Card"
                  onClick={() => {
                    spawn('card');
                    setMoreOpen(false);
                  }}
                />
                <MoreItem
                  icon={<MapPin size={14} strokeWidth={1.6} />}
                  label="Location"
                  onClick={() => {
                    spawn('location');
                    setMoreOpen(false);
                  }}
                />
              </div>
            </>
          )}
        </div>

        <span className="mx-1 h-6 w-px shrink-0 bg-border md:mx-0 md:my-1.5 md:h-px md:w-7" aria-hidden="true" />

        <button
          type="button"
          className={itemClass()}
          onClick={() => imageInputRef.current?.click()}
          title="Add image"
        >
          <ImagePlus size={16} strokeWidth={1.6} />
          <span>Image</span>
        </button>

        <button
          type="button"
          className={itemClass()}
          onClick={() => fileInputRef.current?.click()}
          title="Upload file"
        >
          <FileUp size={16} strokeWidth={1.6} />
          <span>Upload</span>
        </button>

        <button
          type="button"
          className={itemClass(activeTool === 'draw')}
          onClick={() => setActiveTool(activeTool === 'draw' ? 'select' : 'draw')}
          title="Freehand draw"
        >
          <PenTool size={16} strokeWidth={1.6} />
          <span>Draw</span>
        </button>
      </div>

      {/* Trash drop zone */}
      <div className="shrink-0 pl-1 md:w-full md:pl-0 md:pt-2">
        <button
          type="button"
          data-trash-dropzone="true"
          onClick={() => setTrashOpen(true)}
          title="Trash (click to view, drag cards here to delete)"
          className={`relative flex flex-col items-center justify-center gap-0.5 rounded-md px-2 py-1.5 text-[10px] font-medium transition-all duration-micro ease-apple md:w-full md:py-2 ${
            trashDragOver
              ? 'scale-105 bg-danger text-white shadow-popover'
              : 'text-text-tertiary hover:bg-danger-soft hover:text-danger'
          }`}
        >
          <Trash2 size={16} strokeWidth={1.6} />
          <span>Trash</span>
          {trashCount > 0 && (
            <span className="absolute right-1 top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-danger px-1 font-mono text-[9.5px] font-semibold text-white">
              {trashCount}
            </span>
          )}
        </button>
      </div>

      <input
        ref={imageInputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={(e) => void handleImagePick(e)}
      />
      <input
        ref={fileInputRef}
        type="file"
        multiple
        className="hidden"
        onChange={(e) => void handleFilePick(e)}
      />
    </aside>
  );
};

const MoreItem: React.FC<{
  icon: React.ReactNode;
  label: string;
  onClick: () => void;
}> = ({ icon, label, onClick }) => (
  <button
    type="button"
    onClick={onClick}
    className="flex w-full items-center gap-2.5 rounded-sm px-2 py-1.5 text-left text-[12.5px] text-text-primary transition-colors duration-micro hover:bg-surface-hover"
  >
    <span className="text-text-tertiary">{icon}</span>
    <span>{label}</span>
  </button>
);
