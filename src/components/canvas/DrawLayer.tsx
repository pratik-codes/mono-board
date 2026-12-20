import React, { useRef, useState } from 'react';
import type { DrawingStroke, Viewport } from '../../types/domain';
import { useBoardlyStore } from '../../store/useBoardlyStore';
import { screenToWorld } from '../../utils/geometry';

const DRAW_COLORS = ['#f5f5f7', '#0a84ff', '#30d158', '#ffd60a', '#ff453a', '#bf5af2', '#18181b'];
const DRAW_SIZES = [2, 3, 5, 9];

interface DrawLayerProps {
  boardId: string;
  viewport: Viewport;
}

export const DrawLayer: React.FC<DrawLayerProps> = ({ boardId, viewport }) => {
  const settings = useBoardlyStore((s) => s.settings);
  const updateSettings = useBoardlyStore((s) => s.updateSettings);
  const setActiveTool = useBoardlyStore((s) => s.setActiveTool);
  const addCard = useBoardlyStore((s) => s.addCard);

  const [strokes, setStrokes] = useState<DrawingStroke[]>([]);
  const [currentPoints, setCurrentPoints] = useState<[number, number][]>([]);
  const drawingRef = useRef(false);

  const getWorldPoint = (e: React.PointerEvent): [number, number] => {
    const rect = e.currentTarget.getBoundingClientRect();
    const wp = screenToWorld(e.clientX - rect.left, e.clientY - rect.top, viewport);
    return [wp.x, wp.y];
  };

  const handleDown = (e: React.PointerEvent) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    drawingRef.current = true;
    const pt = getWorldPoint(e);
    setCurrentPoints([pt]);
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handleMove = (e: React.PointerEvent) => {
    if (!drawingRef.current) return;
    const pt = getWorldPoint(e);
    setCurrentPoints((prev) => [...prev, pt]);
  };

  const handleUp = () => {
    if (!drawingRef.current) return;
    drawingRef.current = false;
    if (currentPoints.length >= 2) {
      setStrokes((prev) => [
        ...prev,
        { points: currentPoints, color: settings.drawColor, size: settings.drawSize },
      ]);
    }
    setCurrentPoints([]);
  };

  const finishDrawing = () => {
    if (strokes.length > 0) {
      let minX = Infinity;
      let minY = Infinity;
      let maxX = -Infinity;
      let maxY = -Infinity;
      for (const s of strokes) {
        for (const [x, y] of s.points) {
          minX = Math.min(minX, x - s.size);
          minY = Math.min(minY, y - s.size);
          maxX = Math.max(maxX, x + s.size);
          maxY = Math.max(maxY, y + s.size);
        }
      }
      const pad = 8;
      const ox = minX - pad;
      const oy = minY - pad;
      const width = Math.max(28, Math.round(maxX - minX + pad * 2));
      const height = Math.max(28, Math.round(maxY - minY + pad * 2));
      const normalized = strokes.map((s) => ({
        ...s,
        points: s.points.map(([x, y]) => [x - ox, y - oy] as [number, number]),
      }));
      addCard(boardId, 'drawing', ox, oy, {
        width,
        height,
        extra: { strokes: normalized, viewBoxWidth: width, viewBoxHeight: height },
      });
    }
    setStrokes([]);
    setCurrentPoints([]);
    setActiveTool('select');
  };

  const toPath = (pts: [number, number][]) =>
    pts.map(([x, y], i) => `${i === 0 ? 'M' : 'L'} ${x} ${y}`).join(' ');

  return (
    <div className="absolute inset-0 z-[8000]">
      <svg
        className="h-full w-full cursor-crosshair touch-none"
        onPointerDown={handleDown}
        onPointerMove={handleMove}
        onPointerUp={handleUp}
      >
        <g transform={`translate(${viewport.x}, ${viewport.y}) scale(${viewport.zoom})`}>
          {strokes.map((s, i) => (
            <path
              key={i}
              d={toPath(s.points)}
              stroke={s.color}
              strokeWidth={s.size}
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
            />
          ))}
          {currentPoints.length > 0 && (
            <path
              d={toPath(currentPoints)}
              stroke={settings.drawColor}
              strokeWidth={settings.drawSize}
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
            />
          )}
        </g>
      </svg>

      {/* Floating Draw palette */}
      <div
        className="mb-popover-glass animate-mb-dialog fixed bottom-20 left-1/2 z-[9600] flex -translate-x-1/2 items-center gap-3 rounded-full border border-border px-4 py-2 text-text-primary md:bottom-6"
        onPointerDown={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-1.5">
          {DRAW_COLORS.map((hex) => (
            <button
              key={hex}
              type="button"
              onClick={() => updateSettings({ drawColor: hex })}
              className={`h-5 w-5 rounded-full border transition-transform ${
                settings.drawColor === hex ? 'scale-125 border-white ring-2 ring-accent' : 'border-white/25'
              }`}
              style={{ backgroundColor: hex }}
            />
          ))}
        </div>
        <span className="h-5 w-px bg-border" />
        <div className="flex items-center gap-1">
          {DRAW_SIZES.map((sz) => (
            <button
              key={sz}
              type="button"
              onClick={() => updateSettings({ drawSize: sz })}
              className={`flex h-7 w-7 items-center justify-center rounded-full transition-colors ${
                settings.drawSize === sz ? 'bg-accent-soft text-accent' : 'text-text-secondary hover:bg-surface-hover'
              }`}
              title={`${sz}px stroke`}
            >
              <span className="rounded-full bg-current" style={{ width: sz + 2, height: sz + 2 }} />
            </button>
          ))}
        </div>
        <span className="h-5 w-px bg-border" />
        <button
          type="button"
          onClick={() => setStrokes((s) => s.slice(0, -1))}
          disabled={strokes.length === 0}
          className="rounded-sm px-2 py-1 text-[12px] text-text-secondary hover:bg-surface-hover hover:text-text-primary disabled:opacity-40"
        >
          Undo stroke
        </button>
        <button
          type="button"
          onClick={() => {
            setStrokes([]);
            setCurrentPoints([]);
            setActiveTool('select');
          }}
          className="rounded-sm px-2 py-1 text-[12px] text-text-secondary hover:bg-surface-hover hover:text-text-primary"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={finishDrawing}
          className="rounded-full bg-ink px-3.5 py-1 text-[12px] font-medium text-ink-contrast transition-opacity hover:opacity-90"
        >
          Done
        </button>
      </div>
    </div>
  );
};
