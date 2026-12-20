import React, { useMemo, useState } from 'react';
import { ArrowUpRight, FolderKanban, Plus } from 'lucide-react';
import type { Board, Card, Connection } from '../../types/domain';
import { MiniBoardPreview } from './MiniBoardPreview';

interface BoardMapViewProps {
  boards: Board[];
  allCards: Card[];
  allConnections: Connection[];
  allCardsById: Record<string, Card>;
  onOpenBoard: (id: string) => void;
  onCreateChild: (parentBoardId: string | null) => void;
}

interface TreeNode {
  board: Board;
  children: TreeNode[];
  x: number;
  y: number;
  depth: number;
}

/**
 * Interactive spatial constellation map displaying all root boards
 * and their nested sub-boards connected with smooth curved SVG branches.
 */
export const BoardMapView: React.FC<BoardMapViewProps> = ({
  boards,
  allCards,
  allConnections,
  allCardsById,
  onOpenBoard,
  onCreateChild,
}) => {
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  const { nodes, edges, width, height } = useMemo(() => {
    const active = boards.filter((b) => b.deletedAt == null);
    const byId = new Map(active.map((b) => [b.id, b]));
    const childrenMap = new Map<string | null, Board[]>();

    for (const b of active) {
      const parentKey = b.parentBoardId && byId.has(b.parentBoardId) ? b.parentBoardId : null;
      const list = childrenMap.get(parentKey) ?? [];
      list.push(b);
      childrenMap.set(parentKey, list);
    }

    const NODE_W = 228;
    const NODE_H = 148;
    const COL_GAP = 86;
    const ROW_GAP = 32;

    const buildTree = (board: Board, depth: number): TreeNode => {
      const kids = (childrenMap.get(board.id) ?? []).sort((a, b) => a.createdAt - b.createdAt);
      return {
        board,
        children: kids.map((k) => buildTree(k, depth + 1)),
        x: 0,
        y: 0,
        depth,
      };
    };

    const roots = (childrenMap.get(null) ?? []).sort((a, b) => b.updatedAt - a.updatedAt);
    const trees = roots.map((r) => buildTree(r, 0));

    let cursorY = 48;
    let maxDepth = 0;
    const flatNodes: TreeNode[] = [];
    const flatEdges: { from: TreeNode; to: TreeNode }[] = [];

    const layout = (node: TreeNode): number => {
      maxDepth = Math.max(maxDepth, node.depth);
      node.x = 56 + node.depth * (NODE_W + COL_GAP);
      if (node.children.length === 0) {
        node.y = cursorY;
        cursorY += NODE_H + ROW_GAP;
      } else {
        const ys = node.children.map((child) => layout(child));
        node.y = (ys[0] + ys[ys.length - 1]) / 2;
        for (const child of node.children) {
          flatEdges.push({ from: node, to: child });
        }
      }
      flatNodes.push(node);
      return node.y;
    };

    for (const t of trees) {
      layout(t);
      cursorY += 20;
    }

    return {
      nodes: flatNodes,
      edges: flatEdges,
      width: Math.max(760, 120 + (maxDepth + 1) * (NODE_W + COL_GAP)),
      height: Math.max(420, cursorY + 48),
    };
  }, [boards]);

  const cardCount = (boardId: string) =>
    allCards.filter((c) => c.boardId === boardId && c.deletedAt == null).length;

  const isEdgeHighlighted = (from: TreeNode, to: TreeNode) =>
    hoveredId === from.board.id || hoveredId === to.board.id;

  return (
    <div
      className="relative mt-6 overflow-auto rounded-2xl border border-border bg-surface/50 shadow-control"
      style={{
        minHeight: '460px',
        maxHeight: 'calc(100vh - 240px)',
        backgroundImage: 'radial-gradient(var(--color-grid-dot) 1px, transparent 1px)',
        backgroundSize: '20px 20px',
      }}
    >
      <div className="relative" style={{ width, height }}>
        {/* Origin marker */}
        <div className="pointer-events-none absolute left-4 top-3.5 flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-widest text-text-tertiary">
          <span className="h-1.5 w-1.5 rounded-full bg-accent" />
          Hierarchy Map · {nodes.length} {nodes.length === 1 ? 'Board' : 'Boards'}
        </div>

        {/* SVG connecting branches */}
        <svg
          className="pointer-events-none absolute inset-0"
          width={width}
          height={height}
          aria-hidden="true"
        >
          {edges.map(({ from, to }) => {
            const sx = from.x + 228;
            const sy = from.y + 74;
            const tx = to.x;
            const ty = to.y + 74;
            const mid = (sx + tx) / 2;
            const active = isEdgeHighlighted(from, to);
            return (
              <g key={`${from.board.id}-${to.board.id}`}>
                <path
                  d={`M ${sx} ${sy} C ${mid} ${sy}, ${mid} ${ty}, ${tx} ${ty}`}
                  fill="none"
                  stroke={active ? 'var(--color-accent)' : 'var(--color-border-strong)'}
                  strokeWidth={active ? 2 : 1.5}
                  className="transition-colors duration-micro"
                />
                <circle
                  cx={sx}
                  cy={sy}
                  r={3}
                  fill={active ? 'var(--color-accent)' : 'var(--color-text-tertiary)'}
                />
                <circle
                  cx={tx}
                  cy={ty}
                  r={3}
                  fill={active ? 'var(--color-accent)' : 'var(--color-text-tertiary)'}
                />
              </g>
            );
          })}
        </svg>

        {/* Board nodes */}
        {nodes.map((node) => {
          const { board } = node;
          const cnt = cardCount(board.id);
          const hovered = hoveredId === board.id;

          return (
            <div
              key={board.id}
              role="button"
              tabIndex={0}
              onClick={() => onOpenBoard(board.id)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onOpenBoard(board.id);
                }
              }}
              onMouseEnter={() => setHoveredId(board.id)}
              onMouseLeave={() => setHoveredId(null)}
              style={{ left: node.x, top: node.y, width: 228, height: 148 }}
              className={`group absolute flex flex-col overflow-hidden rounded-xl border bg-surface p-2 text-left transition-all duration-surface ease-apple ${
                hovered
                  ? '-translate-y-0.5 border-accent shadow-card-selected'
                  : 'border-border shadow-card hover:border-border-strong'
              }`}
            >
              <MiniBoardPreview
                board={board}
                cards={allCards}
                connections={allConnections}
                allCardsById={allCardsById}
                className="h-[88px] w-full shrink-0"
              />
              <div className="flex flex-1 items-center justify-between gap-2 px-1.5 pt-1.5">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span
                      className="h-2 w-2 shrink-0 rounded-full"
                      style={{ backgroundColor: board.color || 'var(--color-ink)' }}
                    />
                    <span className="truncate text-[12.5px] font-semibold tracking-[-0.01em] text-text-primary">
                      {board.title}
                    </span>
                  </div>
                  <div className="mt-0.5 font-mono text-[10px] text-text-tertiary">
                    {cnt} {cnt === 1 ? 'card' : 'cards'}
                    {node.children.length > 0 && ` · ${node.children.length} sub`}
                  </div>
                </div>
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-sm text-text-tertiary transition-colors group-hover:bg-accent-soft group-hover:text-accent">
                  <ArrowUpRight size={13} />
                </span>
              </div>
            </div>
          );
        })}

        {nodes.length === 0 && (
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
            <FolderKanban size={20} className="text-text-tertiary" />
            <p className="mt-2 text-[13px] text-text-secondary">No boards in the hierarchy yet</p>
            <button
              type="button"
              onClick={() => onCreateChild(null)}
              className="mt-3 inline-flex items-center gap-1.5 rounded-md bg-ink px-3 py-1.5 text-[12px] font-medium text-ink-contrast"
            >
              <Plus size={13} /> New board
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
