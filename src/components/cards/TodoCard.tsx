import React, { useState } from 'react';
import { GripVertical, Plus, Trash2 } from 'lucide-react';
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

  const addItem = () => {
    setItems([...items, { id: nanoid(6), text: '', checked: false }]);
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
      className={`flex h-full w-full flex-col rounded-lg bg-white px-4 py-3.5 ${
        inColumn ? 'border border-black/[0.06] shadow-control' : ''
      }`}
    >
      <div className="mb-2.5 flex items-center justify-between gap-2">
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
          className="min-w-0 flex-1 bg-transparent text-[15px] font-semibold tracking-[-0.015em] text-[#141416] placeholder:text-[#b4b4bc] focus:outline-none"
        />
        <span className="shrink-0 rounded-full bg-black/[0.05] px-2 py-0.5 font-mono text-[10px] font-medium text-[#5c5c64]">
          {doneCount}/{items.length}
        </span>
      </div>

      <div className="min-h-0 flex-1 space-y-1.5 overflow-y-auto pr-0.5">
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
            className="group flex items-start gap-1.5 rounded px-0.5 py-0.5 hover:bg-neutral-50"
          >
            {isEditing && (
              <span className="mt-1 cursor-grab text-neutral-300 opacity-0 transition-opacity group-hover:opacity-100">
                <GripVertical size={12} />
              </span>
            )}
            <input
              type="checkbox"
              checked={item.checked}
              onChange={() => toggleItem(item.id)}
              onPointerDown={(e) => e.stopPropagation()}
              className="mt-1 h-3.5 w-3.5 shrink-0 cursor-pointer rounded-xs accent-[#0071e3]"
            />
            <input
              type="text"
              value={item.text}
              placeholder="Task…"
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
              className={`min-w-0 flex-1 bg-transparent text-[13px] leading-snug text-neutral-800 placeholder:text-neutral-300 focus:outline-none ${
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
      </div>

      <button
        type="button"
        onClick={addItem}
        onPointerDown={(e) => e.stopPropagation()}
        className="mt-2 flex items-center gap-1 self-start rounded px-1.5 py-1 text-[11.5px] font-medium text-neutral-400 transition-colors hover:bg-neutral-100 hover:text-neutral-700"
      >
        <Plus size={13} />
        Add item
      </button>
    </div>
  );
};
