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
      className={`relative flex h-full w-full items-center gap-3 rounded-[10px] bg-[#f4f4f6] px-3.5 py-3 text-left transition-all duration-micro ease-apple ${
        isDropTarget ? 'scale-[1.03] ring-2 ring-accent ring-offset-2 ring-offset-transparent' : ''
      }`}
    >
      <div
        className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[10px] bg-[#e6e6ea]"
        style={{ color: accent }}
      >
        <FolderKanban size={20} strokeWidth={1.7} />
      </div>
      <div className="min-w-0 flex-1">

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

      <div className="mt-0.5 text-[11.5px] text-[#9a9aa2]">
        {isDropTarget ? 'Drop to move inside' : `${cardCount} ${cardCount === 1 ? 'card' : 'cards'}`}
      </div>
      </div>
    </div>
  );
};
