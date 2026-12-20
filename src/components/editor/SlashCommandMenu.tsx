import React, { useEffect, useState } from 'react';
import type { Editor } from '@tiptap/react';
import {
  CheckSquare,
  Code2,
  Heading1,
  Heading2,
  Heading3,
  Image as ImageIcon,
  List,
  ListOrdered,
  Minus,
  Quote,
} from 'lucide-react';

export interface SlashItem {
  id: string;
  title: string;
  description: string;
  icon: React.ReactNode;
  run: (editor: Editor) => void;
}

export const SLASH_ITEMS: SlashItem[] = [
  {
    id: 'h1',
    title: 'Heading 1',
    description: 'Large serif title',
    icon: <Heading1 size={15} />,
    run: (e) => e.chain().focus().toggleHeading({ level: 1 }).run(),
  },
  {
    id: 'h2',
    title: 'Heading 2',
    description: 'Medium section heading',
    icon: <Heading2 size={15} />,
    run: (e) => e.chain().focus().toggleHeading({ level: 2 }).run(),
  },
  {
    id: 'h3',
    title: 'Heading 3',
    description: 'Small heading',
    icon: <Heading3 size={15} />,
    run: (e) => e.chain().focus().toggleHeading({ level: 3 }).run(),
  },
  {
    id: 'bullet',
    title: 'Bullet list',
    description: 'Simple unordered list',
    icon: <List size={15} />,
    run: (e) => e.chain().focus().toggleBulletList().run(),
  },
  {
    id: 'ordered',
    title: 'Numbered list',
    description: 'Ordered list',
    icon: <ListOrdered size={15} />,
    run: (e) => e.chain().focus().toggleOrderedList().run(),
  },
  {
    id: 'todo',
    title: 'To-do checkbox',
    description: 'Track tasks inline',
    icon: <CheckSquare size={15} />,
    run: (e) => e.chain().focus().toggleTaskList().run(),
  },
  {
    id: 'quote',
    title: 'Quote',
    description: 'Block quotation',
    icon: <Quote size={15} />,
    run: (e) => e.chain().focus().toggleBlockquote().run(),
  },
  {
    id: 'code',
    title: 'Code block',
    description: 'Monospace snippet',
    icon: <Code2 size={15} />,
    run: (e) => e.chain().focus().toggleCodeBlock().run(),
  },
  {
    id: 'divider',
    title: 'Divider',
    description: 'Horizontal rule',
    icon: <Minus size={15} />,
    run: (e) => e.chain().focus().setHorizontalRule().run(),
  },
  {
    id: 'image',
    title: 'Image',
    description: 'Insert image from URL',
    icon: <ImageIcon size={15} />,
    run: (e) => {
      const url = window.prompt('Image URL:');
      if (url?.trim()) {
        e.chain().focus().setImage({ src: url.trim() }).run();
      }
    },
  },
];

interface Props {
  editor: Editor;
  query: string;
  position: { top: number; left: number };
  range: { from: number; to: number };
  onClose: () => void;
}

export const SlashCommandMenu: React.FC<Props> = ({ editor, query, position, range, onClose }) => {
  const [selectedIndex, setSelectedIndex] = useState(0);

  const filtered = SLASH_ITEMS.filter(
    (item) =>
      item.title.toLowerCase().includes(query.toLowerCase()) ||
      item.description.toLowerCase().includes(query.toLowerCase())
  );

  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        e.stopPropagation();
        setSelectedIndex((i) => (filtered.length ? (i + 1) % filtered.length : 0));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        e.stopPropagation();
        setSelectedIndex((i) => (filtered.length ? (i - 1 + filtered.length) % filtered.length : 0));
      } else if (e.key === 'Enter') {
        if (filtered[selectedIndex]) {
          e.preventDefault();
          e.stopPropagation();
          editor.chain().focus().deleteRange(range).run();
          filtered[selectedIndex].run(editor);
          onClose();
        }
      } else if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey, true);
    return () => window.removeEventListener('keydown', handleKey, true);
  }, [editor, filtered, onClose, range, selectedIndex]);

  if (filtered.length === 0) return null;

  return (
    <div
      className="mb-popover-glass animate-mb-dialog fixed z-[9999] w-56 rounded-lg border border-border py-1.5 text-text-primary"
      style={{
        top: Math.min(position.top + 6, window.innerHeight - 320),
        left: Math.min(position.left, window.innerWidth - 240),
      }}
      onMouseDown={(e) => e.preventDefault()}
    >
      <div className="px-2.5 pb-1 text-[10px] font-semibold uppercase tracking-wider text-text-tertiary">
        Insert block
      </div>
      <div className="max-h-64 overflow-y-auto px-1">
        {filtered.map((item, idx) => (
          <button
            key={item.id}
            type="button"
            onClick={() => {
              editor.chain().focus().deleteRange(range).run();
              item.run(editor);
              onClose();
            }}
            onMouseEnter={() => setSelectedIndex(idx)}
            className={`flex w-full items-center gap-2.5 rounded-sm px-2 py-1.5 text-left transition-colors duration-micro ${
              idx === selectedIndex ? 'bg-accent-soft text-text-primary' : 'text-text-secondary hover:bg-surface-hover'
            }`}
          >
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-sm border border-border bg-surface text-text-secondary">
              {item.icon}
            </span>
            <span className="min-w-0">
              <span className="block text-[12.5px] font-medium leading-tight text-text-primary">{item.title}</span>
              <span className="block truncate text-[11px] text-text-tertiary">{item.description}</span>
            </span>
          </button>
        ))}
      </div>
    </div>
  );
};
