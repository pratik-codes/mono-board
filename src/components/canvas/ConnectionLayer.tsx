import React from 'react';
import { Trash2 } from 'lucide-react';
import type { Card, Connection, Viewport } from '../../types/domain';
import { useBoardlyStore } from '../../store/useBoardlyStore';
import { findNearestAnchor, resolveEndpoint } from '../../utils/geometry';

interface ConnectionLayerProps {
  connections: Connection[];
  cardsById: Record<string, Card>;
  boardCards: Card[];
  viewport: Viewport;
  draftLine: { fromX: number; fromY: number; toX: number; toY: number } | null;
}

const LINE_COLORS = ['#73737c', '#f5f5f7', '#18181b', '#0a84ff', '#30d158', '#ff9f0a', '#ff453a'];

function buildPath(
  ax: number,
  ay: number,
  bx: number,
  by: number,
  curve: 'straight' | 'curved'
): string {
  if (curve === 'straight') return `M ${ax} ${ay} L ${bx} ${by}`;
  const dx = Math.abs(bx - ax);
  const dy = Math.abs(by - ay);
  const offset = Math.max(40, Math.min(180, Math.max(dx, dy) * 0.4));
  if (dx >= dy) {
    const dir = bx >= ax ? 1 : -1;
    return `M ${ax} ${ay} C ${ax + dir * offset} ${ay}, ${bx - dir * offset} ${by}, ${bx} ${by}`;
  }
  const dir = by >= ay ? 1 : -1;
  return `M ${ax} ${ay} C ${ax} ${ay + dir * offset}, ${bx} ${by - dir * offset}, ${bx} ${by}`;
}

export const ConnectionLayer: React.FC<ConnectionLayerProps> = ({
  connections,
  cardsById,
  boardCards,
  viewport,
  draftLine,
}) => {
  const selectedIds = useBoardlyStore((s) => s.selectedConnectionIds);
  const setSelection = useBoardlyStore((s) => s.setSelection);
  const updateConnection = useBoardlyStore((s) => s.updateConnection);
  const updateConnectionStyle = useBoardlyStore((s) => s.updateConnectionStyle);
  const deleteConnections = useBoardlyStore((s) => s.deleteConnections);
  const recordHistory = useBoardlyStore((s) => s.recordHistory);

  const dragEndpoint = (conn: Connection, which: 'from' | 'to', e: React.PointerEvent) => {
    e.stopPropagation();
    e.preventDefault();
    recordHistory();

    const canvasEl = document.querySelector('[data-canvas-root="true"]');
    const rect = canvasEl?.getBoundingClientRect();
    if (!rect) return;

    const onMove = (ev: PointerEvent) => {
      const wx = (ev.clientX - rect.left - viewport.x) / viewport.zoom;
      const wy = (ev.clientY - rect.top - viewport.y) / viewport.zoom;
      const snapAnchor = findNearestAnchor({ x: wx, y: wy }, boardCards, 28);
      if (snapAnchor) {
        updateConnection(
          conn.id,
          { [which]: { cardId: snapAnchor.cardId, side: snapAnchor.side, x: snapAnchor.point.x, y: snapAnchor.point.y } },
          true
        );
      } else {
        updateConnection(conn.id, { [which]: { x: wx, y: wy } }, true);
      }
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const selectedConn = connections.find((c) => selectedIds.includes(c.id));
  const selectedMid = selectedConn
    ? (() => {
        const a = resolveEndpoint(selectedConn.from, cardsById);
        const b = resolveEndpoint(selectedConn.to, cardsById);
        return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      })()
    : null;

  return (
    <>
      <svg
        className="pointer-events-none absolute left-0 top-0 overflow-visible"
        style={{ width: 1, height: 1, zIndex: 10 }}
      >
        <defs>
          {connections.map((conn) => (
            <React.Fragment key={`defs-${conn.id}`}>
              <marker
                id={`arrow-end-${conn.id}`}
                viewBox="0 0 10 10"
                refX="8.5"
                refY="5"
                markerWidth="6.5"
                markerHeight="6.5"
                orient="auto-start-reverse"
              >
                <path d="M 0 0 L 10 5 L 0 10 z" fill={conn.style.color} />
              </marker>
            </React.Fragment>
          ))}
          <marker
            id="arrow-draft"
            viewBox="0 0 10 10"
            refX="8.5"
            refY="5"
            markerWidth="6.5"
            markerHeight="6.5"
            orient="auto"
          >
            <path d="M 0 0 L 10 5 L 0 10 z" fill="#0a84ff" />
          </marker>
        </defs>

        {connections.map((conn) => {
          const a = resolveEndpoint(conn.from, cardsById);
          const b = resolveEndpoint(conn.to, cardsById);
          const isSelected = selectedIds.includes(conn.id);
          const d = buildPath(a.x, a.y, b.x, b.y, conn.style.curve);

          return (
            <g key={conn.id}>
              {/* Invisible wide hit-area path */}
              <path
                d={d}
                stroke="transparent"
                strokeWidth={16}
                fill="none"
                className="pointer-events-auto cursor-pointer"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  setSelection([], [conn.id]);
                }}
              />
              <path
                d={d}
                stroke={isSelected ? '#0a84ff' : conn.style.color}
                strokeWidth={isSelected ? conn.style.strokeWidth + 1 : conn.style.strokeWidth}
                strokeDasharray={conn.style.dashed ? '7 5' : undefined}
                fill="none"
                strokeLinecap="round"
                markerEnd={conn.style.endArrow ? `url(#arrow-end-${conn.id})` : undefined}
                markerStart={conn.style.startArrow ? `url(#arrow-end-${conn.id})` : undefined}
              />
              {isSelected && (
                <>
                  <circle
                    cx={a.x}
                    cy={a.y}
                    r={6.5}
                    fill="#ffffff"
                    stroke="#0a84ff"
                    strokeWidth={2}
                    className="pointer-events-auto cursor-move"
                    onPointerDown={(e) => dragEndpoint(conn, 'from', e)}
                  />
                  <circle
                    cx={b.x}
                    cy={b.y}
                    r={6.5}
                    fill="#ffffff"
                    stroke="#0a84ff"
                    strokeWidth={2}
                    className="pointer-events-auto cursor-move"
                    onPointerDown={(e) => dragEndpoint(conn, 'to', e)}
                  />
                </>
              )}
            </g>
          );
        })}

        {draftLine && (
          <path
            d={buildPath(draftLine.fromX, draftLine.fromY, draftLine.toX, draftLine.toY, 'curved')}
            stroke="#0a84ff"
            strokeWidth={2}
            strokeDasharray="6 4"
            fill="none"
            markerEnd="url(#arrow-draft)"
          />
        )}
      </svg>

      {/* Floating connector style toolbar when a line is selected */}
      {selectedConn && selectedMid && (
        <div
          className="mb-popover-glass absolute z-[9500] flex items-center gap-1 rounded-lg border border-border px-2 py-1 text-[11px] text-text-primary"
          style={{ left: selectedMid.x, top: selectedMid.y - 44, transform: 'translateX(-50%)' }}
          onPointerDown={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            onClick={() => updateConnectionStyle(selectedConn.id, { dashed: !selectedConn.style.dashed })}
            className={`rounded-xs px-1.5 py-0.5 transition-colors ${selectedConn.style.dashed ? 'bg-accent-soft text-accent' : 'hover:bg-surface-hover'}`}
          >
            {selectedConn.style.dashed ? 'Dashed' : 'Solid'}
          </button>
          <button
            type="button"
            onClick={() =>
              updateConnectionStyle(selectedConn.id, {
                curve: selectedConn.style.curve === 'curved' ? 'straight' : 'curved',
              })
            }
            className="rounded-xs px-1.5 py-0.5 hover:bg-surface-hover"
          >
            {selectedConn.style.curve === 'curved' ? 'Curved' : 'Straight'}
          </button>
          <button
            type="button"
            onClick={() => updateConnectionStyle(selectedConn.id, { startArrow: !selectedConn.style.startArrow })}
            className={`rounded-xs px-1.5 py-0.5 ${selectedConn.style.startArrow ? 'bg-surface-active text-text-primary' : 'text-text-tertiary hover:bg-surface-hover'}`}
            title="Start arrow"
          >
            ←
          </button>
          <button
            type="button"
            onClick={() => updateConnectionStyle(selectedConn.id, { endArrow: !selectedConn.style.endArrow })}
            className={`rounded-xs px-1.5 py-0.5 ${selectedConn.style.endArrow ? 'bg-surface-active text-text-primary' : 'text-text-tertiary hover:bg-surface-hover'}`}
            title="End arrow"
          >
            →
          </button>
          <span className="mx-0.5 h-3.5 w-px bg-border" />
          <div className="flex items-center gap-1">
            {LINE_COLORS.map((hex) => (
              <button
                key={hex}
                type="button"
                onClick={() => updateConnectionStyle(selectedConn.id, { color: hex })}
                className={`h-3.5 w-3.5 rounded-full border ${selectedConn.style.color === hex ? 'border-accent scale-110 ring-1 ring-accent' : 'border-black/20'}`}
                style={{ backgroundColor: hex }}
              />
            ))}
          </div>
          <span className="mx-0.5 h-3.5 w-px bg-border" />
          <button
            type="button"
            onClick={() => deleteConnections([selectedConn.id])}
            className="rounded-xs p-1 text-danger hover:bg-danger-soft"
            title="Delete line"
          >
            <Trash2 size={12} />
          </button>
        </div>
      )}
    </>
  );
};
