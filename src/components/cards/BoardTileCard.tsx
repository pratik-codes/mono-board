import React from 'react';
import { FolderKanban } from 'lucide-react';
import type { BoardCardContent, Card } from '../../types/domain';
import { useBoardlyStore } from '../../store/useBoardlyStore';

export const BoardTileCard: React.FC<{
  card: Card<BoardCardContent>;
  isEditing: boolean;
  isDropTarget: boolean;
}> = ({ card, isEditing, isDropTarget }) => {
  const boards = useBoardlyStore((s) => s.boards);
  const cards = useBoardlyStore((s) => s.cards);
  const updateCard = useBoardlyStore((s) => s.updateCard);

  const targetBoard = boards[card.content.targetBoardId];
  const cardCount = targetBoard
    ? Object.values(cards).filter((c) => c.boardId === targetBoard.id && c.deletedAt == null).length
    : 0;

  const accent = targetBoard?.color || card.style.borderColor || '#18181b';

  return (
    <div
      className={`relative flex h-full w-full flex-col items-center justify-center rounded-lg bg-white px-4 py-3 text-center transition-all duration-micro ease-apple ${
        isDropTarget ? 'scale-[1.03] ring-2 ring-accent ring-offset-2 ring-offset-transparent' : ''
      }`}
    >
      {/* Subtle stacked sheet backing */}
      <div
        className="pointer-events-none absolute -bottom-[4px] left-[6px] right-[6px] -z-10 h-full rounded-lg border border-black/[0.06] bg-neutral-200/80"
      />
      <div
        className="mb-2.5 flex h-10 w-10 items-center justify-center rounded-md shadow-control"
        style={{ backgroundColor: accent }}
      >
        <FolderKanban size={19} className="text-white" strokeWidth={1.7} />
      </div>

      {isEditing ? (
        <input
          type="text"
          value={card.title ?? targetBoard?.title ?? ''}
          onChange={(e) => updateCard(card.id, { title: e.target.value }, true)}
          onPointerDown={(e) => e.stopPropagation()}
          onKeyDown={(e) => e.stopPropagation()}
          autoFocus
          className="w-full rounded-sm border border-black/15 bg-neutral-50 px-1.5 py-0.5 text-center text-[13.5px] font-semibold tracking-[-0.015em] text-[#141416] focus:border-accent focus:outline-none"
        />
      ) : (
        <div className="line-clamp-2 text-[13.5px] font-semibold leading-tight tracking-[-0.015em] text-[#141416]">
          {targetBoard?.title ?? card.title ?? 'Untitled Board'}
        </div>
      )}

      <div className="mt-1 font-mono text-[10.5px] text-[#86868e]">
        {isDropTarget ? 'Drop to move inside' : `${cardCount} ${cardCount === 1 ? 'card' : 'cards'}`}
      </div>
    </div>
  );
};
