import React, { useRef, useState } from 'react';
import type { BoardCardContent, Card, HeadingContent, StyleCardContent, Viewport } from '../../types/domain';
import { useBoardlyStore } from '../../store/useBoardlyStore';
import { pointInRect, snap } from '../../utils/geometry';
import { CardRenderer } from './CardRenderer';
import { CardQuickActions } from './NoteCard';

type HandleDir = 'n' | 's' | 'e' | 'w' | 'ne' | 'nw' | 'se' | 'sw';

const MIN_SIZES: Record<string, { w: number; h: number }> = {
  divider: { w: 20, h: 16 },
  heading: { w: 180, h: 76 },
  card: { w: 180, h: 120 },
  drawing: { w: 24, h: 24 },
  swatch: { w: 96, h: 100 },
  file: { w: 180, h: 72 },
  board: { w: 150, h: 108 },
};

interface CardShellProps {
  card: Card;
  viewport: Viewport;
  boardCards: Card[];
}

export const CardShell: React.FC<CardShellProps> = ({ card, viewport, boardCards }) => {
  const selectedCardIds = useBoardlyStore((s) => s.selectedCardIds);
  const editingCardId = useBoardlyStore((s) => s.editingCardId);
  const activeTool = useBoardlyStore((s) => s.activeTool);
  const settings = useBoardlyStore((s) => s.settings);
  const hoveredColumnId = useBoardlyStore((s) => s.hoveredColumnId);
  const hoveredBoardCardId = useBoardlyStore((s) => s.hoveredBoardCardId);

  const setSelection = useBoardlyStore((s) => s.setSelection);
  const toggleCardSelection = useBoardlyStore((s) => s.toggleCardSelection);
  const setEditingCardId = useBoardlyStore((s) => s.setEditingCardId);
  const recordHistory = useBoardlyStore((s) => s.recordHistory);
  const moveCards = useBoardlyStore((s) => s.moveCards);
  const updateCard = useBoardlyStore((s) => s.updateCard);
  const openBoard = useBoardlyStore((s) => s.openBoard);
  const setHoveredColumnId = useBoardlyStore((s) => s.setHoveredColumnId);
  const setHoveredBoardCardId = useBoardlyStore((s) => s.setHoveredBoardCardId);
  const setTrashDragOver = useBoardlyStore((s) => s.setTrashDragOver);
  const attachCardToColumn = useBoardlyStore((s) => s.attachCardToColumn);
  const moveCardToBoard = useBoardlyStore((s) => s.moveCardToBoard);
  const deleteCards = useBoardlyStore((s) => s.deleteCards);

  const [dragging, setDragging] = useState(false);
  const dragStartRef = useRef<{
    pointerX: number;
    pointerY: number;
    origins: { id: string; x: number; y: number }[];
    moved: boolean;
  } | null>(null);

  const isSelected = selectedCardIds.includes(card.id);
  const isEditing = editingCardId === card.id;
  const isDropTarget = hoveredColumnId === card.id || hoveredBoardCardId === card.id;
  const headingHasBg = card.type === 'heading' && Boolean((card.content as HeadingContent).background);
  const styleVariant = card.type === 'card' ? (card.content as StyleCardContent).variant : null;
  const flatStyleCard = styleVariant === 'outline' || styleVariant === 'editorial';
  const hasShadow =
    ((card.type !== 'drawing' && card.type !== 'divider' && card.type !== 'heading') || headingHasBg) &&
    !flatStyleCard;

  const startDrag = (e: React.PointerEvent) => {
    if (e.button !== 0) return;
    if (activeTool !== 'select') return;
    if (isEditing) {
      e.stopPropagation();
      return;
    }

    e.stopPropagation();

    let nextSelected = selectedCardIds;
    if (e.shiftKey) {
      toggleCardSelection(card.id);
      return;
    }
    if (!selectedCardIds.includes(card.id)) {
      nextSelected = [card.id];
      setSelection(nextSelected);
    }

    const allCards = useBoardlyStore.getState().cards;
    const origins = nextSelected
      .map((id) => allCards[id])
      .filter((c): c is Card => Boolean(c && !c.parentColumnId))
      .map((c) => ({ id: c.id, x: c.x, y: c.y }));

    dragStartRef.current = {
      pointerX: e.clientX,
      pointerY: e.clientY,
      origins,
      moved: false,
    };

    const onMove = (ev: PointerEvent) => {
      const start = dragStartRef.current;
      if (!start) return;
      const dx = (ev.clientX - start.pointerX) / viewport.zoom;
      const dy = (ev.clientY - start.pointerY) / viewport.zoom;
      if (!start.moved && Math.hypot(dx, dy) > 3) {
        start.moved = true;
        recordHistory();
        setDragging(true);
      }
      if (!start.moved) return;

      const moves = start.origins.map((o) => ({
        id: o.id,
        x: snap(o.x + dx, settings.gridSize, settings.snapToGrid),
        y: snap(o.y + dy, settings.gridSize, settings.snapToGrid),
      }));
      moveCards(moves);

      // Hit-test Trash drop zone in left toolbar
      const trashEl = document.querySelector('[data-trash-dropzone="true"]');
      if (trashEl) {
        const rect = trashEl.getBoundingClientRect();
        const overTrash =
          ev.clientX >= rect.left &&
          ev.clientX <= rect.right &&
          ev.clientY >= rect.top &&
          ev.clientY <= rect.bottom;
        setTrashDragOver(overTrash);
      }

      // Single-card drop onto Column or Board tile
      if (start.origins.length === 1) {
        const canvasEl = document.querySelector('[data-canvas-root="true"]');
        if (canvasEl) {
          const cRect = canvasEl.getBoundingClientRect();
          const wx = (ev.clientX - cRect.left - viewport.x) / viewport.zoom;
          const wy = (ev.clientY - cRect.top - viewport.y) / viewport.zoom;

          let colHit: string | null = null;
          let boardHit: string | null = null;

          for (const target of boardCards) {
            if (target.id === card.id) continue;
            if (!pointInRect(wx, wy, target)) continue;
            if (target.type === 'column' && card.type !== 'column') {
              colHit = target.id;
            } else if (target.type === 'board') {
              boardHit = target.id;
            }
          }
          setHoveredColumnId(colHit);
          setHoveredBoardCardId(colHit ? null : boardHit);
        }
      }
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);

      const start = dragStartRef.current;
      dragStartRef.current = null;
      setDragging(false);

      const state = useBoardlyStore.getState();
      const trashHit = state.trashDragOver;
      const colHit = state.hoveredColumnId;
      const boardCardHit = state.hoveredBoardCardId;

      setTrashDragOver(false);
      setHoveredColumnId(null);
      setHoveredBoardCardId(null);

      if (!start?.moved) return;

      if (trashHit) {
        deleteCards(start.origins.map((o) => o.id));
        return;
      }

      if (start.origins.length === 1) {
        if (colHit) {
          attachCardToColumn(card.id, colHit);
        } else if (boardCardHit) {
          const bc = state.cards[boardCardHit];
          if (bc?.type === 'board') {
            moveCardToBoard(card.id, (bc.content as BoardCardContent).targetBoardId);
          }
        }
      }
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const startResize = (dir: HandleDir, e: React.PointerEvent) => {
    e.stopPropagation();
    e.preventDefault();
    recordHistory();
    const startX = e.clientX;
    const startY = e.clientY;
    const origX = card.x;
    const origY = card.y;
    const origW = card.width;
    const origH = card.height;
    const min = MIN_SIZES[card.type] ?? { w: 140, h: 72 };

    const onMove = (ev: PointerEvent) => {
      const dx = (ev.clientX - startX) / viewport.zoom;
      const dy = (ev.clientY - startY) / viewport.zoom;
      let x = origX;
      let y = origY;
      let w = origW;
      let h = origH;

      if (dir.includes('e')) w = Math.max(min.w, origW + dx);
      if (dir.includes('s')) h = Math.max(min.h, origH + dy);
      if (dir.includes('w')) {
        const nextW = Math.max(min.w, origW - dx);
        x = origX + (origW - nextW);
        w = nextW;
      }
      if (dir.includes('n')) {
        const nextH = Math.max(min.h, origH - dy);
        y = origY + (origH - nextH);
        h = nextH;
      }

      updateCard(
        card.id,
        {
          x: snap(x, settings.gridSize, settings.snapToGrid),
          y: snap(y, settings.gridSize, settings.snapToGrid),
          width: Math.round(w),
          height: Math.round(h),
        },
        true
      );
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const handleDoubleClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (card.type === 'board') {
      const targetId = (card.content as BoardCardContent).targetBoardId;
      if (targetId) openBoard(targetId);
      return;
    }
    if (['note', 'todo', 'comment', 'table', 'column', 'link', 'swatch', 'divider', 'heading', 'location', 'image', 'card'].includes(card.type)) {
      setEditingCardId(card.id);
    }
  };

  const editableCard = card.type !== 'drawing' && card.type !== 'file' && card.type !== 'embed';
  const displayHeight =
    isEditing && card.type === 'heading'
      ? Math.max(card.height, 128)
      : isEditing && card.type === 'card'
        ? Math.max(card.height, 228)
        : card.height;

  return (
    <div
      data-card-id={card.id}
      onPointerDown={startDrag}
      onDoubleClick={handleDoubleClick}
      style={{
        position: 'absolute',
        left: card.x,
        top: card.y,
        width: card.width,
        height: displayHeight,
        zIndex: isEditing ? 9000 : isSelected ? card.zIndex + 500 : card.zIndex,
      }}
      className={`group rounded-[10px] transition-shadow duration-micro ease-apple ${
        hasShadow
          ? isSelected
            ? 'shadow-card-selected'
            : 'shadow-card hover:shadow-card-hover'
          : isSelected
            ? 'ring-2 ring-accent ring-offset-2 ring-offset-transparent'
            : ''
      } ${dragging ? 'cursor-grabbing opacity-92' : isEditing ? 'cursor-text' : 'cursor-grab'}`}
    >
      {isSelected && !isEditing && (
        <CardQuickActions
          card={card}
          onEdit={editableCard ? () => setEditingCardId(card.id) : undefined}
        />
      )}

      {/* Anchor dots visible when Line tool is active */}
      {activeTool === 'line' && (
        <>
          <AnchorDot className="-top-1.5 left-1/2 -translate-x-1/2" />
          <AnchorDot className="-bottom-1.5 left-1/2 -translate-x-1/2" />
          <AnchorDot className="-left-1.5 top-1/2 -translate-y-1/2" />
          <AnchorDot className="-right-1.5 top-1/2 -translate-y-1/2" />
        </>
      )}

      <CardRenderer card={card} isEditing={isEditing} isDropTarget={isDropTarget} />

      {/* Resize handles when selected */}
      {isSelected && (
        <>
          <ResizeHandle dir="nw" onStart={startResize} />
          <ResizeHandle dir="ne" onStart={startResize} />
          <ResizeHandle dir="sw" onStart={startResize} />
          <ResizeHandle dir="se" onStart={startResize} />
          <ResizeHandle dir="n" onStart={startResize} />
          <ResizeHandle dir="s" onStart={startResize} />
          <ResizeHandle dir="w" onStart={startResize} />
          <ResizeHandle dir="e" onStart={startResize} />
        </>
      )}
    </div>
  );
};

const AnchorDot: React.FC<{ className: string }> = ({ className }) => (
  <span
    className={`pointer-events-none absolute z-30 h-3 w-3 rounded-full border-2 border-white bg-accent shadow ${className}`}
  />
);

const HANDLE_CLASSES: Record<HandleDir, string> = {
  nw: '-left-1.5 -top-1.5 h-3 w-3 cursor-nwse-resize',
  ne: '-right-1.5 -top-1.5 h-3 w-3 cursor-nesw-resize',
  sw: '-bottom-1.5 -left-1.5 h-3 w-3 cursor-nesw-resize',
  se: '-bottom-1.5 -right-1.5 h-3 w-3 cursor-nwse-resize',
  n: 'left-1/2 -top-1 h-2 w-8 -translate-x-1/2 cursor-ns-resize',
  s: '-bottom-1 left-1/2 h-2 w-8 -translate-x-1/2 cursor-ns-resize',
  w: '-left-1 top-1/2 h-8 w-2 -translate-y-1/2 cursor-ew-resize',
  e: '-right-1 top-1/2 h-8 w-2 -translate-y-1/2 cursor-ew-resize',
};

const ResizeHandle: React.FC<{
  dir: HandleDir;
  onStart: (dir: HandleDir, e: React.PointerEvent) => void;
}> = ({ dir, onStart }) => {
  const isCorner = dir.length === 2;
  return (
    <div
      onPointerDown={(e) => onStart(dir, e)}
      className={`absolute z-40 ${HANDLE_CLASSES[dir]} ${
        isCorner ? 'rounded-full border-[1.5px] border-white bg-accent shadow-control' : ''
      }`}
    />
  );
};
