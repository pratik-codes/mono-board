import React, { useMemo, useState } from 'react';
import { ArrowUpRight, GripVertical, Plus, Trash2 } from 'lucide-react';
import type { Card, ColumnContent } from '../../types/domain';
import { EMPTY_DOC } from '../../types/domain';
import { useBoardlyStore } from '../../store/useBoardlyStore';
import { RichTextEditor } from '../editor/RichTextEditor';
import { CardRenderer } from './CardRenderer';

export const ColumnCard: React.FC<{
  card: Card<ColumnContent>;
  isEditing: boolean;
  isDropTarget: boolean;
}> = ({ card, isEditing, isDropTarget }) => {
  const allCards = useBoardlyStore((s) => s.cards);
  const updateCard = useBoardlyStore((s) => s.updateCard);
  const addCard = useBoardlyStore((s) => s.addCard);
  const attachCardToColumn = useBoardlyStore((s) => s.attachCardToColumn);
  const detachCardFromColumn = useBoardlyStore((s) => s.detachCardFromColumn);
  const reorderColumnCard = useBoardlyStore((s) => s.reorderColumnCard);
  const deleteCards = useBoardlyStore((s) => s.deleteCards);
  const editingCardId = useBoardlyStore((s) => s.editingCardId);
  const setEditingCardId = useBoardlyStore((s) => s.setEditingCardId);

  const [dragIdx, setDragIdx] = useState<number | null>(null);

  const children = useMemo(
    () =>
      Object.values(allCards)
        .filter((c) => c.parentColumnId === card.id && c.deletedAt == null)
        .sort((a, b) => (a.columnOrder ?? 0) - (b.columnOrder ?? 0)),
    [allCards, card.id]
  );

  const addNoteInside = () => {
    const child = addCard(card.boardId, 'note', 0, 0, { width: card.width - 24, height: 120 });
    attachCardToColumn(child.id, card.id, children.length);
    setEditingCardId(child.id);
  };

  const addTodoInside = () => {
    const child = addCard(card.boardId, 'todo', 0, 0, { width: card.width - 24, height: 150 });
    attachCardToColumn(child.id, card.id, children.length);
    setEditingCardId(child.id);
  };

  return (
    <div
      data-column-id={card.id}
      className={`flex h-full w-full flex-col rounded-[10px] border border-black/[0.06] bg-white p-4 text-[#1b1b1d] transition-all duration-micro ease-apple ${
        isDropTarget ? 'ring-2 ring-accent ring-offset-1 ring-offset-transparent' : ''
      }`}
    >
      <div className="mb-3 flex flex-col items-center border-b border-black/[0.06] px-1 pb-3">
        <input
          type="text"
          value={card.title ?? ''}
          placeholder="Column"
          onChange={(e) => updateCard(card.id, { title: e.target.value }, true)}
          onPointerDown={(e) => {
            if (isEditing) e.stopPropagation();
          }}
          onKeyDown={(e) => e.stopPropagation()}
          readOnly={!isEditing}
          className="w-full bg-transparent text-center font-serif text-[20px] font-semibold tracking-[-0.02em] text-[#1b1b1d] placeholder:text-[#b4b4bc] focus:outline-none"
        />
        <span className="mt-0.5 text-[11.5px] text-[#9a9aa2]">
          {children.length} {children.length === 1 ? 'card' : 'cards'}
        </span>
      </div>

      {(isEditing || card.content.headerDoc?.content?.[0]?.content?.length) && (
        <div className={`mb-2.5 px-0.5 text-center text-[12px] ${!isEditing ? 'pointer-events-none' : ''}`}>
          <RichTextEditor
            content={card.content.headerDoc ?? EMPTY_DOC}
            onChange={(headerDoc) =>
              updateCard<ColumnContent>(card.id, { content: { headerDoc } }, true)
            }
            editable={isEditing}
            compact
            lightText={false}
            enableSlash={false}
            placeholder="Column description…"
          />
        </div>
      )}

      {/* Stacked inner cards (concentric 8px/10px inside 12px column) */}
      <div className="min-h-0 flex-1 space-y-2 overflow-y-auto pr-0.5">
        {children.map((child, idx) => {
          const childEditing = editingCardId === child.id;
          return (
            <div
              key={child.id}
              draggable={!childEditing}
              onDragStart={(e) => {
                e.stopPropagation();
                setDragIdx(idx);
              }}
              onDragOver={(e) => {
                if (dragIdx === null) return;
                e.preventDefault();
                e.stopPropagation();
              }}
              onDrop={(e) => {
                if (dragIdx === null) return;
                e.preventDefault();
                e.stopPropagation();
                reorderColumnCard(card.id, children[dragIdx].id, idx);
                setDragIdx(null);
              }}
              onDragEnd={() => setDragIdx(null)}
              onDoubleClick={(e) => {
                e.stopPropagation();
                setEditingCardId(child.id);
              }}
              onPointerDown={(e) => e.stopPropagation()}
              className="group/item relative min-h-[56px] w-full"
            >
              <div className="mb-popover-glass absolute -top-2 right-1.5 z-20 flex items-center gap-0.5 rounded-sm border border-border px-0.5 py-0.5 text-text-secondary opacity-0 transition-opacity duration-micro group-hover/item:opacity-100">
                <span className="cursor-grab px-0.5 hover:text-text-primary" title="Drag to reorder">
                  <GripVertical size={11} />
                </span>
                <button
                  type="button"
                  title="Pop out to canvas"
                  onClick={() => detachCardFromColumn(child.id, card.x + card.width + 28, card.y + idx * 36)}
                  className="rounded-xs p-0.5 hover:bg-surface-hover hover:text-text-primary"
                >
                  <ArrowUpRight size={11} />
                </button>
                <button
                  type="button"
                  title="Move to Trash"
                  onClick={() => deleteCards([child.id])}
                  className="rounded-xs p-0.5 hover:bg-danger-soft hover:text-danger"
                >
                  <Trash2 size={11} />
                </button>
              </div>
              <div className="min-h-[60px] w-full overflow-hidden rounded-[8px] border border-black/[0.06] bg-white">
                <CardRenderer card={child} isEditing={childEditing} inColumn />
              </div>
            </div>
          );
        })}

        {children.length === 0 && (
          <div
            className={`flex h-24 items-center justify-center rounded-lg border border-dashed text-center text-[11.5px] transition-colors ${
              isDropTarget
                ? 'border-accent bg-accent-soft text-accent'
                : 'border-border-strong text-text-tertiary'
            }`}
          >
            {isDropTarget ? 'Release to add inside' : 'Drag any card here'}
          </div>
        )}
      </div>

      <div
        className={`mt-2.5 flex items-center gap-1.5 ${isEditing ? '' : 'opacity-0 transition-opacity group-hover:opacity-100'}`}
        onPointerDown={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={addNoteInside}
          className="flex h-7 flex-1 items-center justify-center gap-1 rounded-sm text-[11.5px] font-medium text-[#9a9aa2] transition-colors duration-micro hover:bg-black/[0.04] hover:text-[#1b1b1d]"
        >
          <Plus size={12} strokeWidth={1.8} /> Note
        </button>
        <button
          type="button"
          onClick={addTodoInside}
          className="flex h-7 flex-1 items-center justify-center gap-1 rounded-sm text-[11.5px] font-medium text-[#9a9aa2] transition-colors duration-micro hover:bg-black/[0.04] hover:text-[#1b1b1d]"
        >
          <Plus size={12} strokeWidth={1.8} /> To-do
        </button>
      </div>
    </div>
  );
};
