import React, { useEffect, useRef, useState } from 'react';
import { BubbleMenu, EditorContent, useEditor, type JSONContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Link from '@tiptap/extension-link';
import Image from '@tiptap/extension-image';
import Placeholder from '@tiptap/extension-placeholder';
import TaskList from '@tiptap/extension-task-list';
import TaskItem from '@tiptap/extension-task-item';
import Underline from '@tiptap/extension-underline';
import {
  Bold,
  Code,
  Heading2,
  Italic,
  Link2,
  Quote,
  Strikethrough,
  Underline as UnderlineIcon,
} from 'lucide-react';
import { SlashCommandMenu } from './SlashCommandMenu';

interface RichTextEditorProps {
  content: JSONContent;
  onChange: (doc: JSONContent) => void;
  placeholder?: string;
  editable?: boolean;
  compact?: boolean;
  headingStyle?: boolean;
  lightText?: boolean;
  className?: string;
  autoFocus?: boolean;
  onBlur?: () => void;
  enableSlash?: boolean;
  enableBubbleMenu?: boolean;
}

export const RichTextEditor: React.FC<RichTextEditorProps> = ({
  content,
  onChange,
  placeholder = 'Write something, or type "/" for commands…',
  editable = true,
  compact = false,
  headingStyle = false,
  lightText = false,
  className = '',
  autoFocus = false,
  onBlur,
  enableSlash = true,
  enableBubbleMenu = true,
}) => {
  const [slashState, setSlashState] = useState<{
    query: string;
    position: { top: number; left: number };
    range: { from: number; to: number };
  } | null>(null);

  const lastEmittedRef = useRef<string>('');
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2, 3] },
      }),
      Underline,
      Link.configure({
        openOnClick: !editable,
        autolink: true,
        linkOnPaste: true,
      }),
      Image.configure({ inline: false, allowBase64: true }),
      TaskList,
      TaskItem.configure({ nested: true }),
      Placeholder.configure({ placeholder }),
    ],
    content,
    editable,
    autofocus: autoFocus ? 'end' : false,
    editorProps: {
      attributes: {
        class: [
          'boardly-editor',
          compact ? 'boardly-editor--compact' : '',
          headingStyle ? 'boardly-editor--heading' : '',
          lightText ? 'boardly-editor--light-text' : '',
          className,
        ]
          .filter(Boolean)
          .join(' '),
      },
      handleDOMEvents: {
        // Prevent canvas shortcuts / drag handlers while typing
        keydown: (_view, event) => {
          event.stopPropagation();
          return false;
        },
        mousedown: (_view, event) => {
          event.stopPropagation();
          return false;
        },
      },
    },
    onUpdate: ({ editor: ed }) => {
      const json = ed.getJSON();
      lastEmittedRef.current = JSON.stringify(json);
      onChangeRef.current(json);

      if (!enableSlash) return;
      const { from } = ed.state.selection;
      const textBefore = ed.state.doc.textBetween(Math.max(0, from - 24), from, '\n', '\0');
      const match = textBefore.match(/(?:^|\s)\/([a-zA-Z0-9]*)$/);
      if (match) {
        const query = match[1];
        const startOffset = match[0].startsWith('/') ? match[0].length : match[0].length - 1;
        const rangeFrom = from - startOffset;
        const coords = ed.view.coordsAtPos(from);
        setSlashState({
          query,
          position: { top: coords.bottom, left: coords.left },
          range: { from: rangeFrom, to: from },
        });
      } else {
        setSlashState(null);
      }
    },
    onBlur: () => {
      window.setTimeout(() => setSlashState(null), 150);
      onBlur?.();
    },
  });

  useEffect(() => {
    if (!editor) return;
    editor.setEditable(editable);
    if (editable && autoFocus) {
      window.requestAnimationFrame(() => {
        editor.commands.focus('end');
      });
      return;
    }
    if (!editable) {
      // Collapse leftover selection so BubbleMenu/Tippy hide without unmounting.
      editor.commands.blur();
      const pos = editor.state.selection.from;
      editor.commands.setTextSelection(pos);
    }
  }, [editor, editable, autoFocus]);

  // Sync external updates (e.g., undo/redo) without clobbering active typing
  useEffect(() => {
    if (!editor) return;
    const incoming = JSON.stringify(content);
    if (incoming !== lastEmittedRef.current) {
      const current = JSON.stringify(editor.getJSON());
      if (incoming !== current) {
        editor.commands.setContent(content, false);
        lastEmittedRef.current = incoming;
      }
    }
  }, [content, editor]);

  const promptLink = () => {
    if (!editor) return;
    const prev = editor.getAttributes('link').href as string | undefined;
    const url = window.prompt('Link URL:', prev ?? 'https://');
    if (url === null) return;
    if (url.trim() === '') {
      editor.chain().focus().extendMarkRange('link').unsetLink().run();
      return;
    }
    const normalized = /^https?:\/\//i.test(url.trim()) ? url.trim() : `https://${url.trim()}`;
    editor.chain().focus().extendMarkRange('link').setLink({ href: normalized }).run();
  };

  if (!editor) return null;

  return (
    <div
      className="relative"
      onPointerDown={(e) => {
        if (editable) e.stopPropagation();
      }}
      onClick={(e) => {
        if (editable) e.stopPropagation();
      }}
    >
      {enableBubbleMenu && (
        <BubbleMenu
          editor={editor}
          shouldShow={({ editor: ed, from, to }) =>
            editable && ed.isEditable && ed.view.hasFocus() && from !== to
          }
          tippyOptions={{
            duration: 120,
            placement: 'top',
            zIndex: 9998,
            appendTo: () => document.body,
          }}
          className="mb-popover-glass flex items-center gap-0.5 rounded-lg border border-border px-1 py-1 text-text-primary"
        >
          <FmtBtn
            active={editor.isActive('bold')}
            onClick={() => editor.chain().focus().toggleBold().run()}
            title="Bold (Cmd+B)"
          >
            <Bold size={13} />
          </FmtBtn>
          <FmtBtn
            active={editor.isActive('italic')}
            onClick={() => editor.chain().focus().toggleItalic().run()}
            title="Italic (Cmd+I)"
          >
            <Italic size={13} />
          </FmtBtn>
          <FmtBtn
            active={editor.isActive('underline')}
            onClick={() => editor.chain().focus().toggleUnderline().run()}
            title="Underline"
          >
            <UnderlineIcon size={13} />
          </FmtBtn>
          <FmtBtn
            active={editor.isActive('strike')}
            onClick={() => editor.chain().focus().toggleStrike().run()}
            title="Strikethrough"
          >
            <Strikethrough size={13} />
          </FmtBtn>
          <FmtBtn
            active={editor.isActive('code')}
            onClick={() => editor.chain().focus().toggleCode().run()}
            title="Inline code"
          >
            <Code size={13} />
          </FmtBtn>
          <span className="mx-0.5 h-4 w-px bg-neutral-700" />
          <FmtBtn
            active={editor.isActive('heading', { level: 2 })}
            onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
            title="Heading"
          >
            <Heading2 size={13} />
          </FmtBtn>
          <FmtBtn
            active={editor.isActive('blockquote')}
            onClick={() => editor.chain().focus().toggleBlockquote().run()}
            title="Quote"
          >
            <Quote size={13} />
          </FmtBtn>
          <FmtBtn active={editor.isActive('link')} onClick={promptLink} title="Link">
            <Link2 size={13} />
          </FmtBtn>
        </BubbleMenu>
      )}

      <EditorContent editor={editor} />

      {slashState && editable && (
        <SlashCommandMenu
          editor={editor}
          query={slashState.query}
          position={slashState.position}
          range={slashState.range}
          onClose={() => setSlashState(null)}
        />
      )}
    </div>
  );
};

const FmtBtn: React.FC<{
  active: boolean;
  onClick: () => void;
  title: string;
  children: React.ReactNode;
}> = ({ active, onClick, title, children }) => (
  <button
    type="button"
    title={title}
    onMouseDown={(e) => {
      e.preventDefault();
      onClick();
    }}
    className={`flex h-6 w-6 items-center justify-center rounded transition-colors ${
      active ? 'bg-accent-soft text-accent' : 'text-text-secondary hover:bg-surface-hover hover:text-text-primary'
    }`}
  >
    {children}
  </button>
);
