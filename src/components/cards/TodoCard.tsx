import React, { useState } from 'react';
import { GripVertical, Trash2 } from 'lucide-react';
import { nanoid } from 'nanoid';
import type { Card, TodoContent } from '../../types/domain';
import { useBoardlyStore } from '../../store/useBoardlyStore';

export const TodoCard: React.FC<{ card: Card<TodoContent>; isEditing: boolean; inColumn?: boolean }> = ({
  card,
  isEditing,
  inColumn,
}) => {
  const updateCard = useBoardlyStore((s) => s.updateCard);
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [draft, setDraft] = useState('');
  const items = card.content.items;
  const doneCount = items.filter((i) => i.checked).length;

  const setItems = (next: TodoContent['items']) => {
    updateCard<TodoContent>(card.id, { content: { items: next } }, true);
  };

  const toggleItem = (id: string) => {
    setItems(items.map((it) => (it.id === id ? { ...it, checked: !it.checked } : it)));
  };

  const updateText = (id: string, text: string) => {
    setItems(items.map((it) => (it.id === id ? { ...it, text } : it)));
  };

  const removeItem = (id: string) => {
    setItems(items.filter((it) => it.id !== id));
  };

  const commitDraft = () => {
    const text = draft.trim();
    if (!text) return;
    setItems([...items, { id: nanoid(6), text, checked: false }]);
    setDraft('');
  };

  const reorder = (from: number, to: number) => {
    if (from === to) return;
    const copy = [...items];
    const [moved] = copy.splice(from, 1);
    copy.splice(to, 0, moved);
    setItems(copy);
  };

  return (
    <div
      className={`flex h-full w-full flex-col rounded-[10px] bg-white px-5 py-4 ${
        inColumn ? 'border-0 shadow-none' : ''
      }`}
    >
      <div className="mb-3 flex flex-col items-center gap-0.5 border-b border-black/[0.06] pb-2.5">
        <input
          type="text"
          value={card.title ?? ''}
          placeholder="To-do list"
          onChange={(e) => updateCard(card.id, { title: e.target.value }, true)}
          onPointerDown={(e) => {
            if (isEditing) e.stopPropagation();
          }}
          onKeyDown={(e) => e.stopPropagation()}
          readOnly={!isEditing}
          className="w-full bg-transparent text-center font-serif text-[18px] font-semibold tracking-[-0.02em] text-[#1b1b1d] placeholder:text-[#b4b4bc] focus:outline-none"
        />
        {items.length > 0 && (
          <span className="text-[11px] text-[#9a9aa2]">
            {doneCount}/{items.length}
          </span>
        )}
      </div>

      <div className="min-h-0 flex-1 space-y-1 overflow-y-auto pr-0.5">
        {items.map((item, idx) => (
          <div
            key={item.id}
            draggable={isEditing}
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
              reorder(dragIdx, idx);
              setDragIdx(null);
            }}
            onDragEnd={() => setDragIdx(null)}
            className="group flex items-start gap-2 rounded px-0.5 py-1 hover:bg-neutral-50"
          >
            {isEditing && (
              <span className="mt-0.5 cursor-grab text-neutral-300 opacity-0 transition-opacity group-hover:opacity-100">
                <GripVertical size={12} />
              </span>
            )}
            <input
              type="checkbox"
              checked={item.checked}
              onChange={() => toggleItem(item.id)}
              onPointerDown={(e) => e.stopPropagation()}
              className="mt-0.5 h-[15px] w-[15px] shrink-0 cursor-pointer appearance-none rounded-[3px] border border-[#c8c8d0] bg-white checked:border-[#1b1b1d] checked:bg-[#1b1b1d] checked:bg-[url('data:image/svg+xml;utf8,<svg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 16 16%22 fill=%22none%22 stroke=%22white%22 stroke-width=%222.2%22><path d=%22M3.5 8.5 6.5 11.5 12.5 4.5%22/></svg>')] checked:bg-center"
            />
            <input
              type="text"
              value={item.text}
              placeholder="Add a task…"
              onChange={(e) => updateText(item.id, e.target.value)}
              onPointerDown={(e) => e.stopPropagation()}
              onKeyDown={(e) => {
                e.stopPropagation();
                if (e.key === 'Enter') {
                  e.preventDefault();
                  const next = [...items];
                  next.splice(idx + 1, 0, { id: nanoid(6), text: '', checked: false });
                  setItems(next);
                } else if (e.key === 'Backspace' && item.text === '' && items.length > 1) {
                  e.preventDefault();
                  removeItem(item.id);
                }
              }}
              className={`min-w-0 flex-1 bg-transparent text-[13px] leading-snug text-neutral-800 placeholder:text-[#c2c2c8] focus:outline-none ${
                item.checked ? 'text-neutral-400 line-through' : ''
              }`}
            />
            <button
              type="button"
              onClick={() => removeItem(item.id)}
              onPointerDown={(e) => e.stopPropagation()}
              className="mt-0.5 text-neutral-300 opacity-0 transition-opacity hover:text-red-500 group-hover:opacity-100"
              title="Remove item"
            >
              <Trash2 size={12} />
            </button>
          </div>
        ))}

        <div className="flex items-start gap-2 px-0.5 py-1">
          <span className="mt-0.5 h-[15px] w-[15px] shrink-0 rounded-[3px] border border-[#d4d4da] bg-white" />
          <input
            type="text"
            value={draft}
            placeholder="Add a task…"
            onChange={(e) => setDraft(e.target.value)}
            onPointerDown={(e) => e.stopPropagation()}
            onBlur={commitDraft}
            onKeyDown={(e) => {
              e.stopPropagation();
              if (e.key === 'Enter') {
                e.preventDefault();
                commitDraft();
              }
            }}
            className="min-w-0 flex-1 bg-transparent text-[13px] leading-snug text-neutral-800 placeholder:text-[#c2c2c8] focus:outline-none"
          />
        </div>
      </div>
    </div>
  );
};
