import React, { useState } from 'react';
import {
  ArrowDownToLine,
  ArrowUpToLine,
  Copy,
  Edit3,
  Trash2,
} from 'lucide-react';
import type { Card, NoteContent } from '../../types/domain';
import { useBoardlyStore } from '../../store/useBoardlyStore';
import { RichTextEditor } from '../editor/RichTextEditor';

export const NoteCard: React.FC<{ card: Card<NoteContent>; isEditing: boolean; inColumn?: boolean }> = ({
  card,
  isEditing,
  inColumn,
}) => {
  const updateCard = useBoardlyStore((s) => s.updateCard);

  return (
    <div
      className={`flex h-full w-full flex-col rounded-[10px] bg-white px-5 py-4 ${
        inColumn ? 'border border-black/[0.06] shadow-control' : ''
      }`}
      style={{
        backgroundColor: card.style.background ?? '#ffffff',
        color: card.style.color ?? '#1c1c1e',
      }}
    >
      {(isEditing || (card.title && card.title.trim().length > 0)) && (
        <input
          type="text"
          value={card.title ?? ''}
          placeholder="Title"
          onChange={(e) => updateCard(card.id, { title: e.target.value }, true)}
          onPointerDown={(e) => {
            if (isEditing) e.stopPropagation();
          }}
          onKeyDown={(e) => e.stopPropagation()}
          readOnly={!isEditing}
          className={`mb-1.5 w-full bg-transparent font-serif text-[18px] font-semibold leading-snug tracking-[-0.02em] text-[#1b1b1d] placeholder:text-[#b4b4bc] focus:outline-none ${
            inColumn ? 'text-center' : ''
          } ${!isEditing ? 'pointer-events-none cursor-default' : ''}`}
        />
      )}
      <div className={`min-h-0 flex-1 overflow-auto ${!isEditing ? 'pointer-events-none' : ''}`}>
        <RichTextEditor
          content={card.content.doc}
          onChange={(doc) => updateCard<NoteContent>(card.id, { content: { doc } }, true)}
          editable={isEditing}
          autoFocus={isEditing}
          placeholder='Start writing… type "/" for blocks'
        />
      </div>
    </div>
  );
};

export const CardQuickActions: React.FC<{
  card: Card;
  onEdit?: () => void;
}> = ({ card, onEdit }) => {
  const bringToFront = useBoardlyStore((s) => s.bringToFront);
  const sendToBack = useBoardlyStore((s) => s.sendToBack);
  const duplicateCards = useBoardlyStore((s) => s.duplicateCards);
  const deleteCards = useBoardlyStore((s) => s.deleteCards);
  const selectedIds = useBoardlyStore((s) => s.selectedCardIds);
  const targets = selectedIds.includes(card.id) ? selectedIds : [card.id];
  const [confirming, setConfirming] = useState(false);

  return (
    <div
      className="mb-popover-glass animate-mb-fade absolute -top-10 right-0 z-50 flex items-center gap-0.5 rounded-md border border-border px-1 py-0.5 text-text-primary"
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
    >
      {onEdit && (
        <ActionBtn title="Edit" onClick={onEdit}>
          <Edit3 size={12.5} strokeWidth={1.7} />
        </ActionBtn>
      )}
      <ActionBtn title="Bring to front" onClick={() => bringToFront(targets)}>
        <ArrowUpToLine size={12.5} strokeWidth={1.7} />
      </ActionBtn>
      <ActionBtn title="Send to back" onClick={() => sendToBack(targets)}>
        <ArrowDownToLine size={12.5} strokeWidth={1.7} />
      </ActionBtn>
      <ActionBtn title="Duplicate (Cmd+D)" onClick={() => duplicateCards(targets)}>
        <Copy size={12.5} strokeWidth={1.7} />
      </ActionBtn>
      <span className="mx-0.5 h-3.5 w-px bg-border" />
      <ActionBtn
        title={card.type === 'board' ? 'Move board to Trash' : 'Move to Trash'}
        danger
        onClick={() => {
          if (card.type === 'board' && !confirming) {
            setConfirming(true);
            window.setTimeout(() => setConfirming(false), 2500);
            return;
          }
          deleteCards(targets);
        }}
      >
        <Trash2 size={12.5} strokeWidth={1.7} />
        {confirming && <span className="ml-1 text-[10.5px] font-medium">Sure?</span>}
      </ActionBtn>
    </div>
  );
};

const ActionBtn: React.FC<{
  title: string;
  onClick: () => void;
  danger?: boolean;
  children: React.ReactNode;
}> = ({ title, onClick, danger, children }) => (
  <button
    type="button"
    title={title}
    onClick={onClick}
    className={`flex h-6 min-w-6 items-center justify-center rounded-xs px-1 transition-colors duration-micro ${
      danger
        ? 'text-text-secondary hover:bg-danger-soft hover:text-danger'
        : 'text-text-secondary hover:bg-surface-hover hover:text-text-primary'
    }`}
  >
    {children}
  </button>
);
