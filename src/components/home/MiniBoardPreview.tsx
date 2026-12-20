import React, { useMemo } from 'react';
import type { Board, Card, Connection, SwatchContent } from '../../types/domain';
import { getCardBounds, resolveEndpoint } from '../../utils/geometry';

interface MiniBoardPreviewProps {
  board: Board;
  cards: Card[];
  connections: Connection[];
  allCardsById: Record<string, Card>;
  className?: string;
}

/**
 * Renders a crisp, scaled-down architectural miniature of the actual cards
 * and connectors inside a board.
 */
export const MiniBoardPreview: React.FC<MiniBoardPreviewProps> = ({
  board,
  cards,
  connections,
  allCardsById,
  className = '',
}) => {
  const layout = useMemo(() => {
    const topCards = cards.filter(
      (c) => c.boardId === board.id && c.deletedAt == null && !c.parentColumnId
    );
    const boardConns = connections.filter(
      (conn) => conn.boardId === board.id && conn.deletedAt == null
    );
    const bounds = getCardBounds(topCards);
    if (!bounds || topCards.length === 0) return null;

    const padX = Math.max(48, bounds.width * 0.12);
    const padY = Math.max(48, bounds.height * 0.14);
    return {
      topCards,
      boardConns,
      vbX: bounds.x - padX,
      vbY: bounds.y - padY,
      vbW: Math.max(bounds.width + padX * 2, 320),
      vbH: Math.max(bounds.height + padY * 2, 200),
    };
  }, [board.id, cards, connections]);

  return (
    <div
      className={`relative overflow-hidden rounded-lg border border-border bg-bg ${className}`}
      style={{
        backgroundImage: 'radial-gradient(var(--color-grid-dot) 1px, transparent 1px)',
        backgroundSize: '14px 14px',
      }}
    >
      {layout ? (
        <svg
          viewBox={`${layout.vbX} ${layout.vbY} ${layout.vbW} ${layout.vbH}`}
          preserveAspectRatio="xMidYMid meet"
          className="h-full w-full transition-transform duration-300 ease-apple group-hover:scale-[1.035]"
          aria-hidden="true"
        >
          {/* Connector lines */}
          {layout.boardConns.map((conn) => {
            const a = resolveEndpoint(conn.from, allCardsById);
            const b = resolveEndpoint(conn.to, allCardsById);
            const dx = (b.x - a.x) * 0.45;
            return (
              <path
                key={conn.id}
                d={`M ${a.x} ${a.y} C ${a.x + dx} ${a.y}, ${b.x - dx} ${b.y}, ${b.x} ${b.y}`}
                stroke="var(--color-text-tertiary)"
                strokeOpacity="0.55"
                strokeWidth="3"
                strokeDasharray={conn.style.dashed ? '8 6' : undefined}
                fill="none"
                strokeLinecap="round"
              />
            );
          })}

          {/* Cards rendered in true spatial layout */}
          {layout.topCards
            .slice()
            .sort((a, b) => a.zIndex - b.zIndex)
            .map((card) => {
              const rx = Math.max(4, Math.min(12, Math.min(card.width, card.height) * 0.08));

              if (card.type === 'divider') {
                return (
                  <line
                    key={card.id}
                    x1={card.x}
                    y1={card.y + card.height / 2}
                    x2={card.x + card.width}
                    y2={card.y + card.height / 2}
                    stroke="var(--color-text-tertiary)"
                    strokeWidth="4"
                    strokeOpacity="0.5"
                    strokeLinecap="round"
                  />
                );
              }

              if (card.type === 'heading') {
                return (
                  <rect
                    key={card.id}
                    x={card.x}
                    y={card.y + card.height * 0.3}
                    width={card.width * 0.72}
                    height={Math.max(12, card.height * 0.38)}
                    rx={4}
                    fill="var(--color-text-primary)"
                    fillOpacity="0.72"
                  />
                );
              }

              if (card.type === 'drawing') {
                return (
                  <rect
                    key={card.id}
                    x={card.x}
                    y={card.y}
                    width={card.width}
                    height={card.height}
                    rx={rx}
                    fill="none"
                    stroke="var(--color-accent)"
                    strokeWidth="4"
                    strokeDasharray="10 6"
                    strokeOpacity="0.75"
                  />
                );
              }

              if (card.type === 'swatch') {
                const hex = (card.content as SwatchContent).hex || '#18181b';
                return (
                  <g key={card.id}>
                    <rect
                      x={card.x}
                      y={card.y}
                      width={card.width}
                      height={card.height}
                      rx={rx}
                      fill="#ffffff"
                      stroke="rgba(0,0,0,0.08)"
                      strokeWidth="2"
                    />
                    <rect
                      x={card.x + 8}
                      y={card.y + 8}
                      width={Math.max(8, card.width - 16)}
                      height={Math.max(8, card.height * 0.68)}
                      rx={Math.max(2, rx - 2)}
                      fill={hex}
                    />
                  </g>
                );
              }

              if (card.type === 'column') {
                const children = cards.filter(
                  (ch) => ch.parentColumnId === card.id && ch.deletedAt == null
                );
                return (
                  <g key={card.id}>
                    <rect
                      x={card.x}
                      y={card.y}
                      width={card.width}
                      height={card.height}
                      rx={rx + 2}
                      fill="var(--color-surface-active)"
                      stroke="var(--color-border-strong)"
                      strokeWidth="2.5"
                    />
                    {/* Column header bar */}
                    <rect
                      x={card.x + 16}
                      y={card.y + 18}
                      width={Math.min(card.width * 0.45, 110)}
                      height={10}
                      rx={3}
                      fill="var(--color-text-secondary)"
                      fillOpacity="0.6"
                    />
                    {/* Stacked inner preview cards */}
                    {children.slice(0, 4).map((_, i) => (
                      <rect
                        key={i}
                        x={card.x + 14}
                        y={card.y + 42 + i * 74}
                        width={Math.max(20, card.width - 28)}
                        height={60}
                        rx={6}
                        fill="#ffffff"
                        fillOpacity="0.95"
                        stroke="rgba(0,0,0,0.08)"
                        strokeWidth="1.5"
                      />
                    ))}
                  </g>
                );
              }

              if (card.type === 'board') {
                const accent = board.color || 'var(--color-accent)';
                return (
                  <g key={card.id}>
                    <rect
                      x={card.x + 5}
                      y={card.y + 5}
                      width={card.width}
                      height={card.height}
                      rx={rx}
                      fill="var(--color-border-strong)"
                    />
                    <rect
                      x={card.x}
                      y={card.y}
                      width={card.width}
                      height={card.height}
                      rx={rx}
                      fill="#ffffff"
                      stroke="rgba(0,0,0,0.08)"
                      strokeWidth="2"
                    />
                    <rect
                      x={card.x + card.width * 0.36}
                      y={card.y + card.height * 0.22}
                      width={card.width * 0.28}
                      height={card.width * 0.28}
                      rx={8}
                      fill={accent}
                      fillOpacity="0.88"
                    />
                    <rect
                      x={card.x + card.width * 0.22}
                      y={card.y + card.height * 0.72}
                      width={card.width * 0.56}
                      height={8}
                      rx={3}
                      fill="#18181b"
                      fillOpacity="0.55"
                    />
                  </g>
                );
              }

              if (card.type === 'comment') {
                const tone = (card.content as { tone?: string }).tone;
                const fill =
                  tone === 'yellow'
                    ? '#fff5b8'
                    : tone === 'pink'
                      ? '#fbdce4'
                      : tone === 'blue'
                        ? '#dcecfc'
                        : tone === 'green'
                          ? '#d9f2e2'
                          : '#f5f5f7';
                return (
                  <rect
                    key={card.id}
                    x={card.x}
                    y={card.y}
                    width={card.width}
                    height={card.height}
                    rx={rx}
                    fill={fill}
                    stroke="rgba(0,0,0,0.10)"
                    strokeWidth="2"
                  />
                );
              }

              if (card.type === 'image' || card.type === 'embed') {
                return (
                  <g key={card.id}>
                    <rect
                      x={card.x}
                      y={card.y}
                      width={card.width}
                      height={card.height}
                      rx={rx}
                      fill="var(--color-surface-elevated)"
                      stroke="var(--color-border-strong)"
                      strokeWidth="2.5"
                    />
                    <rect
                      x={card.x + 12}
                      y={card.y + 12}
                      width={Math.max(10, card.width - 24)}
                      height={Math.max(10, card.height - 24)}
                      rx={Math.max(2, rx - 3)}
                      fill="var(--color-text-tertiary)"
                      fillOpacity="0.24"
                    />
                  </g>
                );
              }

              // Default paper card (note, todo, table, link, file, location)
              return (
                <g key={card.id}>
                  <rect
                    x={card.x}
                    y={card.y}
                    width={card.width}
                    height={card.height}
                    rx={rx}
                    fill="#ffffff"
                    fillOpacity="0.96"
                    stroke="rgba(0,0,0,0.08)"
                    strokeWidth="2"
                  />
                  {/* Subtle title & body wireframe lines */}
                  <rect
                    x={card.x + 18}
                    y={card.y + 20}
                    width={Math.min(card.width * 0.52, 130)}
                    height={9}
                    rx={3}
                    fill="#141416"
                    fillOpacity="0.62"
                  />
                  {card.height > 80 && (
                    <>
                      <rect
                        x={card.x + 18}
                        y={card.y + 42}
                        width={Math.max(24, card.width - 42)}
                        height={6}
                        rx={2.5}
                        fill="#141416"
                        fillOpacity="0.16"
                      />
                      <rect
                        x={card.x + 18}
                        y={card.y + 56}
                        width={Math.max(20, card.width * 0.68)}
                        height={6}
                        rx={2.5}
                        fill="#141416"
                        fillOpacity="0.14"
                      />
                    </>
                  )}
                  {card.type === 'todo' && card.height > 110 && (
                    <>
                      <circle cx={card.x + 23} cy={card.y + 84} r={5} fill="none" stroke="#0071e3" strokeWidth="2.5" />
                      <rect x={card.x + 36} y={card.y + 81} width={Math.max(20, card.width * 0.5)} height={6} rx={2.5} fill="#141416" fillOpacity="0.14" />
                      <circle cx={card.x + 23} cy={card.y + 104} r={5} fill="none" stroke="#0071e3" strokeWidth="2.5" />
                      <rect x={card.x + 36} y={card.y + 101} width={Math.max(20, card.width * 0.42)} height={6} rx={2.5} fill="#141416" fillOpacity="0.14" />
                    </>
                  )}
                </g>
              );
            })}
        </svg>
      ) : (
        /* Quiet architectural empty blueprint */
        <div className="flex h-full w-full items-center justify-center">
          <div className="flex items-center gap-2 rounded-full border border-dashed border-border-strong px-3 py-1 font-mono text-[10px] tracking-wide text-text-tertiary">
            <span>0, 0</span>
            <span className="h-1 w-1 rounded-full bg-text-tertiary/60" />
            <span>EMPTY</span>
          </div>
        </div>
      )}
    </div>
  );
};
