import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Board, Card, CardType, Viewport } from '../../types/domain';
import { useBoardlyStore } from '../../store/useBoardlyStore';
import {
  clamp,
  findNearestAnchor,
  rectsIntersect,
  screenToWorld,
  type Rect,
} from '../../utils/geometry';
import { looksLikeUrl, normalizeUrl } from '../../utils/format';
import { matchEmbedUrl } from '../../embeds/registry';
import { getImageDimensions, saveFileAsAsset } from '../../utils/assets';
import { CardShell } from '../cards/CardShell';
import { ConnectionLayer } from './ConnectionLayer';
import { DrawLayer } from './DrawLayer';

interface InfiniteCanvasProps {
  board: Board;
}

export const InfiniteCanvas: React.FC<InfiniteCanvasProps> = ({ board }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const allCards = useBoardlyStore((s) => s.cards);
  const allConnections = useBoardlyStore((s) => s.connections);
  const settings = useBoardlyStore((s) => s.settings);
  const activeTool = useBoardlyStore((s) => s.activeTool);
  const selectedCardIds = useBoardlyStore((s) => s.selectedCardIds);
  const editingCardId = useBoardlyStore((s) => s.editingCardId);

  const updateBoardViewport = useBoardlyStore((s) => s.updateBoardViewport);
  const clearSelection = useBoardlyStore((s) => s.clearSelection);
  const setSelection = useBoardlyStore((s) => s.setSelection);
  const addCard = useBoardlyStore((s) => s.addCard);
  const createBoardCard = useBoardlyStore((s) => s.createBoardCard);
  const addConnection = useBoardlyStore((s) => s.addConnection);
  const setActiveTool = useBoardlyStore((s) => s.setActiveTool);
  const toast = useBoardlyStore((s) => s.toast);

  const viewport: Viewport = board.viewport;
  const viewportRef = useRef(viewport);
  viewportRef.current = viewport;
  const [size, setSize] = useState({ width: 1200, height: 800 });
  const [spaceDown, setSpaceDown] = useState(false);
  const [isPanning, setIsPanning] = useState(false);
  const [marquee, setMarquee] = useState<{ startX: number; startY: number; curX: number; curY: number } | null>(null);
  const pointersRef = useRef(new Map<number, { x: number; y: number }>());
  const pinchRef = useRef<{ distance: number; zoom: number; midX: number; midY: number } | null>(null);
  const panCleanupRef = useRef<(() => void) | null>(null);
  const zoomAroundRef = useRef<(clientX: number, clientY: number, nextZoom: number) => void>(() => {});
  const [draftLine, setDraftLine] = useState<{
    fromCardId?: string;
    fromSide?: 'top' | 'right' | 'bottom' | 'left' | 'center';
    fromX: number;
    fromY: number;
    toX: number;
    toY: number;
  } | null>(null);
  const [dragFileOver, setDragFileOver] = useState(false);

  // Track canvas container size for virtualization & fit-to-content
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      const r = entries[0]?.contentRect;
      if (r) setSize({ width: r.width, height: r.height });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Spacebar pan modifier
  useEffect(() => {
    const onDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' && !isTypingTarget(e.target)) {
        setSpaceDown(true);
      }
    };
    const onUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') setSpaceDown(false);
    };
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
    };
  }, []);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    let startZoom = 1;
    const onStart = (event: Event) => {
      event.preventDefault();
      startZoom = viewportRef.current.zoom;
    };
    const onChange = (event: Event) => {
      event.preventDefault();
      const gesture = event as Event & { scale?: number; clientX?: number; clientY?: number };
      if (typeof gesture.scale !== 'number') return;
      const rect = el.getBoundingClientRect();
      const clientX = gesture.clientX ?? rect.left + rect.width / 2;
      const clientY = gesture.clientY ?? rect.top + rect.height / 2;
      zoomAroundRef.current(clientX, clientY, startZoom * gesture.scale);
    };
    el.addEventListener('gesturestart', onStart);
    el.addEventListener('gesturechange', onChange);
    return () => {
      el.removeEventListener('gesturestart', onStart);
      el.removeEventListener('gesturechange', onChange);
    };
  }, []);

  useEffect(() => {
    const onMove = (ev: PointerEvent) => {
      if (!pointersRef.current.has(ev.pointerId)) return;
      pointersRef.current.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
      if (pointersRef.current.size < 2 || !pinchRef.current) return;
      const pts = Array.from(pointersRef.current.values());
      const distance = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      if (pinchRef.current.distance < 8) return;
      const midX = (pts[0].x + pts[1].x) / 2;
      const midY = (pts[0].y + pts[1].y) / 2;
      zoomAroundRef.current(midX, midY, pinchRef.current.zoom * (distance / pinchRef.current.distance));
    };
    const onUp = (ev: PointerEvent) => {
      pointersRef.current.delete(ev.pointerId);
      if (pointersRef.current.size < 2) pinchRef.current = null;
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
  }, [board.id]);

  // Active top-level cards and connections on this board
  const boardCards = useMemo(
    () =>
      Object.values(allCards).filter(
        (c) => c.boardId === board.id && c.deletedAt == null && !c.parentColumnId
      ),
    [allCards, board.id]
  );

  const boardConnections = useMemo(
    () =>
      Object.values(allConnections).filter(
        (conn) => conn.boardId === board.id && conn.deletedAt == null
      ),
    [allConnections, board.id]
  );

  // Virtualization: only render cards intersecting viewport + generous overscan buffer
  const visibleCards = useMemo(() => {
    const overscan = 260 / viewport.zoom;
    const topLeft = screenToWorld(0, 0, viewport);
    const viewRect: Rect = {
      x: topLeft.x - overscan,
      y: topLeft.y - overscan,
      width: size.width / viewport.zoom + overscan * 2,
      height: size.height / viewport.zoom + overscan * 2,
    };
    return boardCards.filter(
      (c) =>
        selectedCardIds.includes(c.id) ||
        editingCardId === c.id ||
        rectsIntersect(c, viewRect)
    );
  }, [boardCards, viewport, size, selectedCardIds, editingCardId]);

  // Add URL as embed (if matched) or Link preview card
  const addUrlAt = useCallback(
    (rawUrl: string, wx: number, wy: number) => {
      const normalized = normalizeUrl(rawUrl);
      const embed = matchEmbedUrl(normalized);
      if (embed) {
        addCard(board.id, 'embed', wx - embed.defaultWidth / 2, wy - embed.defaultHeight / 2, {
          width: embed.defaultWidth,
          height: embed.defaultHeight,
          extra: {
            url: normalized,
            providerId: embed.providerId,
            embedUrl: embed.embedUrl,
            thumbnail: embed.thumbnail,
            aspectRatio: embed.aspectRatio,
          },
        });
        toast(`Embedded ${embed.providerName}`, 'success');
      } else {
        addCard(board.id, 'link', wx - 140, wy - 90, {
          extra: { url: normalized },
        });
      }
    },
    [addCard, board.id, toast]
  );

  // Add dropped/pasted File or Image
  const addFileAt = useCallback(
    async (file: File, wx: number, wy: number) => {
      const asset = await saveFileAsAsset(file);
      if (file.type.startsWith('image/')) {
        const dims = await getImageDimensions(file);
        const maxW = 380;
        const ratio = dims ? dims.height / Math.max(dims.width, 1) : 0.75;
        const w = dims ? Math.min(maxW, Math.max(180, dims.width)) : 300;
        const h = Math.round(w * ratio);
        addCard(board.id, 'image', wx - w / 2, wy - h / 2, {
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
      } else {
        addCard(board.id, 'file', wx - 130, wy - 50, {
          extra: {
            assetId: asset.id,
            name: asset.name,
            mimeType: asset.mimeType,
            size: asset.size,
          },
        });
      }
    },
    [addCard, board.id]
  );

  // Global paste handler for URLs, images, and files anywhere on the canvas
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      if (isTypingTarget(e.target)) return;
      if (useBoardlyStore.getState().editingCardId) return;

      const center = screenToWorld(size.width / 2, size.height / 2, viewport);

      // Check clipboard files (screenshots, images)
      const items = Array.from(e.clipboardData?.items ?? []);
      const fileItem = items.find((it) => it.kind === 'file');
      if (fileItem) {
        const file = fileItem.getAsFile();
        if (file) {
          e.preventDefault();
          void addFileAt(file, center.x, center.y);
          return;
        }
      }

      const text = e.clipboardData?.getData('text/plain')?.trim() ?? '';
      if (text && looksLikeUrl(text)) {
        e.preventDefault();
        addUrlAt(text, center.x, center.y);
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [addFileAt, addUrlAt, size, viewport]);

  // Wheel pan + Ctrl/Cmd zoom around cursor. Native non-passive listener so
  // preventDefault can stop the browser from zooming the whole page.
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const rect = el.getBoundingClientRect();
      const vp = viewportRef.current;

      if (e.ctrlKey || e.metaKey) {
        const mx = e.clientX - rect.left;
        const my = e.clientY - rect.top;
        const factor = Math.exp(-e.deltaY * 0.0022);
        const nextZoom = clamp(vp.zoom * factor, 0.25, 4);
        const wx = (mx - vp.x) / vp.zoom;
        const wy = (my - vp.y) / vp.zoom;
        updateBoardViewport(board.id, {
          x: mx - wx * nextZoom,
          y: my - wy * nextZoom,
          zoom: nextZoom,
        });
      } else {
        updateBoardViewport(board.id, {
          x: vp.x - e.deltaX,
          y: vp.y - e.deltaY,
          zoom: vp.zoom,
        });
      }
    };

    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [board.id, updateBoardViewport]);

  const zoomAround = (clientX: number, clientY: number, nextZoom: number) => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;
    const vp = viewportRef.current;
    const mx = clientX - rect.left;
    const my = clientY - rect.top;
    const zoom = clamp(nextZoom, 0.25, 4);
    const wx = (mx - vp.x) / vp.zoom;
    const wy = (my - vp.y) / vp.zoom;
    updateBoardViewport(board.id, {
      x: mx - wx * zoom,
      y: my - wy * zoom,
      zoom,
    });
  };
  zoomAroundRef.current = zoomAround;

  const beginPan = (clientX: number, clientY: number) => {
    panCleanupRef.current?.();
    const vp = viewportRef.current;
    setIsPanning(true);
    const startX = clientX;
    const startY = clientY;
    const origX = vp.x;
    const origY = vp.y;

    const onMove = (ev: PointerEvent) => {
      updateBoardViewport(board.id, {
        x: origX + (ev.clientX - startX),
        y: origY + (ev.clientY - startY),
        zoom: viewportRef.current.zoom,
      });
    };
    const onUp = () => {
      setIsPanning(false);
      panCleanupRef.current = null;
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
    panCleanupRef.current = onUp;
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  };

  const handlePointerDown = (e: React.PointerEvent) => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;

    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointersRef.current.size === 2) {
      const pts = Array.from(pointersRef.current.values());
      const dx = pts[0].x - pts[1].x;
      const dy = pts[0].y - pts[1].y;
      pinchRef.current = {
        distance: Math.hypot(dx, dy),
        zoom: viewportRef.current.zoom,
        midX: (pts[0].x + pts[1].x) / 2,
        midY: (pts[0].y + pts[1].y) / 2,
      };
      panCleanupRef.current?.();
      setIsPanning(false);
      setMarquee(null);
      return;
    }

    const vp = viewportRef.current;
    const shouldPan = e.button === 1 || spaceDown || activeTool === 'pan';
    if (shouldPan) {
      e.preventDefault();
      clearSelection();
      beginPan(e.clientX, e.clientY);
      return;
    }

    if (e.button !== 0) return;

    const wx = (e.clientX - rect.left - vp.x) / vp.zoom;
    const wy = (e.clientY - rect.top - vp.y) / vp.zoom;

    // Line connector tool
    if (activeTool === 'line') {
      e.stopPropagation();
      const startAnchor = findNearestAnchor({ x: wx, y: wy }, boardCards, 32);
      const fx = startAnchor ? startAnchor.point.x : wx;
      const fy = startAnchor ? startAnchor.point.y : wy;
      setDraftLine({
        fromCardId: startAnchor?.cardId,
        fromSide: startAnchor?.side,
        fromX: fx,
        fromY: fy,
        toX: fx,
        toY: fy,
      });

      const onMove = (ev: PointerEvent) => {
        const cx = (ev.clientX - rect.left - viewport.x) / viewport.zoom;
        const cy = (ev.clientY - rect.top - viewport.y) / viewport.zoom;
        const endAnchor = findNearestAnchor({ x: cx, y: cy }, boardCards, 32);
        setDraftLine((prev) =>
          prev
            ? {
                ...prev,
                toX: endAnchor ? endAnchor.point.x : cx,
                toY: endAnchor ? endAnchor.point.y : cy,
              }
            : null
        );
      };

      const onUp = (ev: PointerEvent) => {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        const cx = (ev.clientX - rect.left - viewport.x) / viewport.zoom;
        const cy = (ev.clientY - rect.top - viewport.y) / viewport.zoom;
        const endAnchor = findNearestAnchor({ x: cx, y: cy }, boardCards, 32);
        const tx = endAnchor ? endAnchor.point.x : cx;
        const ty = endAnchor ? endAnchor.point.y : cy;

        if (Math.hypot(tx - fx, ty - fy) > 12) {
          addConnection(
            board.id,
            startAnchor
              ? { cardId: startAnchor.cardId, side: startAnchor.side, x: fx, y: fy }
              : { x: fx, y: fy },
            endAnchor
              ? { cardId: endAnchor.cardId, side: endAnchor.side, x: tx, y: ty }
              : { x: tx, y: ty }
          );
        }
        setDraftLine(null);
        setActiveTool('select');
      };

      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
      return;
    }

    // Deselect & start marquee select rectangle
    clearSelection();
    const startX = e.clientX - rect.left;
    const startY = e.clientY - rect.top;
    setMarquee({ startX, startY, curX: startX, curY: startY });

    const onMove = (ev: PointerEvent) => {
      setMarquee({
        startX,
        startY,
        curX: ev.clientX - rect.left,
        curY: ev.clientY - rect.top,
      });
    };

    const onUp = (ev: PointerEvent) => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      const curX = ev.clientX - rect.left;
      const curY = ev.clientY - rect.top;
      setMarquee(null);
      if (Math.hypot(curX - startX, curY - startY) < 6) return;

      const currentVp = viewportRef.current;
      const a = screenToWorld(Math.min(startX, curX), Math.min(startY, curY), currentVp);
      const b = screenToWorld(Math.max(startX, curX), Math.max(startY, curY), currentVp);
      const selRect: Rect = { x: a.x, y: a.y, width: b.x - a.x, height: b.y - a.y };
      const hits = boardCards.filter((c) => rectsIntersect(c, selRect)).map((c) => c.id);
      if (hits.length) setSelection(hits);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  // Drag & drop from left toolbar OR files from OS desktop
  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    if (e.dataTransfer.types.includes('Files')) setDragFileOver(true);
  };

  const handleDragLeave = () => setDragFileOver(false);

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragFileOver(false);
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;
    const wp = screenToWorld(e.clientX - rect.left, e.clientY - rect.top, viewport);

    // Tool dragged from left toolbar
    const toolType = e.dataTransfer.getData('application/boardly-tool') as CardType | '';
    if (toolType) {
      if (toolType === 'board') {
        createBoardCard(board.id, wp.x - 95, wp.y - 66, 'New Board');
      } else {
        const card = addCard(board.id, toolType, wp.x - 130, wp.y - 60);
        if (['note', 'link', 'comment', 'heading', 'card'].includes(toolType)) {
          useBoardlyStore.getState().setEditingCardId(card.id);
        }
      }
      return;
    }

    // Files dropped from desktop
    const files = Array.from(e.dataTransfer.files);
    if (files.length > 0) {
      files.forEach((f, idx) => {
        void addFileAt(f, wp.x + idx * 24, wp.y + idx * 24);
      });
      return;
    }

    // URL text dropped onto canvas
    const text = e.dataTransfer.getData('text/plain')?.trim();
    if (text && looksLikeUrl(text)) {
      addUrlAt(text, wp.x, wp.y);
    }
  };

  const gridSpacing = settings.gridSize * viewport.zoom;
  const dotColor = 'var(--color-grid-dot)';

  return (
    <div
      ref={containerRef}
      data-canvas-root="true"
      onPointerDown={handlePointerDown}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className={`relative h-full w-full overflow-hidden bg-bg touch-none ${
        isPanning
          ? 'cursor-grabbing'
          : spaceDown || activeTool === 'pan'
            ? 'cursor-grab'
            : activeTool === 'line'
              ? 'cursor-crosshair'
              : 'cursor-default'
      }`}
      style={
        settings.showGrid
          ? {
              backgroundImage: `radial-gradient(${dotColor} 1px, transparent 1px)`,
              backgroundSize: `${Math.max(10, gridSpacing)}px ${Math.max(10, gridSpacing)}px`,
              backgroundPosition: `${viewport.x % Math.max(10, gridSpacing)}px ${viewport.y % Math.max(10, gridSpacing)}px`,
            }
          : undefined
      }
    >
      {/* Transformed world layer (id used for PNG export) */}
      <div
        id="boardly-world-layer"
        style={{
          position: 'absolute',
          left: 0,
          top: 0,
          transformOrigin: '0 0',
          transform: `translate3d(${viewport.x}px, ${viewport.y}px, 0) scale(${viewport.zoom})`,
          willChange: 'transform',
        }}
      >
        <ConnectionLayer
          connections={boardConnections}
          cardsById={allCards}
          boardCards={boardCards}
          viewport={viewport}
          draftLine={draftLine}
        />

        {visibleCards.map((card) => (
          <CardShell key={card.id} card={card} viewport={viewport} boardCards={boardCards} />
        ))}
      </div>

      {/* Freehand drawing overlay */}
      {activeTool === 'draw' && <DrawLayer boardId={board.id} viewport={viewport} />}

      {/* Marquee drag-selection box */}
      {marquee && (
        <div
          className="pointer-events-none absolute z-[9000] rounded-xs border border-accent bg-accent-soft"
          style={{
            left: Math.min(marquee.startX, marquee.curX),
            top: Math.min(marquee.startY, marquee.curY),
            width: Math.abs(marquee.curX - marquee.startX),
            height: Math.abs(marquee.curY - marquee.startY),
          }}
        />
      )}

      {/* Desktop file drop overlay */}
      {dragFileOver && (
        <div className="pointer-events-none absolute inset-4 z-[9500] flex items-center justify-center rounded-2xl border-2 border-dashed border-accent bg-accent-soft">
          <span className="mb-popover-glass rounded-full border border-border px-4 py-2 text-[13px] font-medium text-text-primary">
            Drop image or file to place on canvas
          </span>
        </div>
      )}

      {/* Empty board subtle hint */}
      {boardCards.length === 0 && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center px-6">
          <div className="text-center">
            <p className="text-[16px] font-medium tracking-[-0.015em] text-text-secondary">
              Empty canvas
            </p>
            <p className="mt-1 text-[12.5px] text-text-tertiary">
              Drag to select elements, two-finger scroll to pan, pinch to zoom, or add an element from the toolbar.
            </p>
          </div>
        </div>
      )}
    </div>
  );
};

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return (
    target.tagName === 'INPUT' ||
    target.tagName === 'TEXTAREA' ||
    target.isContentEditable ||
    Boolean(target.closest('[contenteditable="true"]'))
  );
}
