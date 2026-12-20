import React, { useEffect, useLayoutEffect, useRef } from 'react';
import { AlignCenter, AlignLeft, AlignRight } from 'lucide-react';
import type { Card, HeadingAlign, HeadingContent } from '../../types/domain';
import { EMPTY_DOC } from '../../types/domain';
import { useBoardlyStore } from '../../store/useBoardlyStore';
import { tiptapToPlainText } from '../../utils/markdown';
import { RichTextEditor } from '../editor/RichTextEditor';

const HEADING_MAX_WIDTH = 960;

const BACKGROUNDS: { id: string; label: string; value: string | null }[] = [
  { id: 'none', label: 'None', value: null },
  { id: 'white', label: 'White', value: '#ffffff' },
  { id: 'cream', label: 'Cream', value: '#f6f1e7' },
  { id: 'mist', label: 'Mist', value: '#eef1f6' },
  { id: 'ink', label: 'Ink', value: '#1b1b1d' },
  { id: 'blue', label: 'Blue', value: '#dcecff' },
  { id: 'sage', label: 'Sage', value: '#e4efe6' },
  { id: 'rose', label: 'Rose', value: '#f8e6ea' },
];

const isDarkHex = (hex: string) => {
  const raw = hex.replace('#', '');
  if (raw.length !== 6) return false;
  const r = parseInt(raw.slice(0, 2), 16);
  const g = parseInt(raw.slice(2, 4), 16);
  const b = parseInt(raw.slice(4, 6), 16);
  return (r * 299 + g * 587 + b * 114) / 1000 < 140;
};

export const HeadingCard: React.FC<{ card: Card<HeadingContent>; isEditing: boolean }> = ({
  card,
  isEditing,
}) => {
  const theme = useBoardlyStore((s) => s.settings.theme);
  const fontId = useBoardlyStore((s) => s.settings.fontId);
  const updateCard = useBoardlyStore((s) => s.updateCard);
  const align: HeadingAlign = card.content.align ?? 'center';
  const background = card.content.background ?? null;
  const darkBg = background ? isDarkHex(background) : theme === 'dark';
  const titleText = tiptapToPlainText(card.content.doc).trim();
  const descriptionText = card.content.description
    ? tiptapToPlainText(card.content.description).trim()
    : '';
  const titleSize =
    card.content.level === 1 ? 'text-[40px]' : card.content.level === 2 ? 'text-[30px]' : 'text-[22px]';
  const alignClass =
    align === 'center' ? 'boardly-editor--center' : align === 'right' ? 'boardly-editor--right' : '';
  const itemsClass = align === 'center' ? 'items-center' : align === 'right' ? 'items-end' : 'items-start';
  const textClass = align === 'center' ? 'text-center' : align === 'right' ? 'text-right' : 'text-left';
  const chipIdle =
    theme === 'dark'
      ? 'bg-white/10 text-white/80 hover:bg-white/16'
      : 'bg-black/[0.06] text-current opacity-75 hover:opacity-100';
  const chipActive = theme === 'dark' ? 'bg-white text-[#1b1b1d]' : 'bg-black/80 text-white';
  const shellRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const padded = Boolean(isEditing || background);

  useEffect(() => {
    const needed = descriptionText ? 112 : 76;
    if (card.height < needed) {
      updateCard(card.id, { height: needed }, true);
    }
  }, [card.height, card.id, descriptionText, updateCard]);

  useLayoutEffect(() => {
    let cancelled = false;

    const fit = () => {
      if (cancelled) return;
      const shell = shellRef.current;
      const title = titleRef.current;
      const body = bodyRef.current;
      if (!shell || !title || !body) return;

      const prose = title.querySelector('.ProseMirror');
      const line = prose?.querySelector('p') ?? prose;
      let naturalTitle = 0;
      if (prose instanceof HTMLElement && line instanceof HTMLElement) {
        const previousProse = prose.style.whiteSpace;
        const previousLine = line.style.whiteSpace;
        prose.style.whiteSpace = 'nowrap';
        line.style.whiteSpace = 'nowrap';
        const range = document.createRange();
        range.selectNodeContents(line);
        naturalTitle = range.getBoundingClientRect().width;
        prose.style.whiteSpace = previousProse;
        line.style.whiteSpace = previousLine;
      }

      const horizontalPad = padded ? 48 : 24;
      const neededWidth = Math.min(
        HEADING_MAX_WIDTH,
        Math.max(card.width, Math.ceil(naturalTitle + horizontalPad + 8))
      );
      const verticalPad = padded ? 32 : 16;
      const contentHeight = [...body.children].reduce(
        (sum, child) => sum + (child instanceof HTMLElement ? child.getBoundingClientRect().height : 0),
        0
      );
      const neededHeight = Math.max(
        descriptionText ? 112 : 76,
        Math.ceil(contentHeight + verticalPad + (descriptionText || isEditing ? 8 : 0))
      );

      const patch: { x?: number; width?: number; height?: number } = {};
      if (neededWidth > card.width + 2) {
        patch.width = neededWidth;
        if (align === 'center') patch.x = Math.round(card.x - (neededWidth - card.width) / 2);
        if (align === 'right') patch.x = Math.round(card.x - (neededWidth - card.width));
      }
      if (neededHeight > card.height + 2) patch.height = neededHeight;
      if (patch.width != null || patch.height != null || patch.x != null) {
        updateCard(card.id, patch, true);
      }
    };

    fit();
    void document.fonts?.ready.then(fit);
    const frame = window.requestAnimationFrame(fit);
    return () => {
      cancelled = true;
      window.cancelAnimationFrame(frame);
    };
  }, [align, card.id, descriptionText, fontId, padded, titleText, updateCard]);

  const patch = (next: Partial<HeadingContent>) => {
    updateCard<HeadingContent>(card.id, { content: { ...card.content, ...next } }, true);
  };

  return (
    <div
      ref={shellRef}
      className={`relative flex h-full w-full flex-col justify-center rounded-[16px] ${
        isEditing || background ? 'px-6 py-4' : 'px-3 py-2'
      } ${isEditing && !background ? 'shadow-card' : ''}`}
      style={{
        backgroundColor:
          background ??
          (isEditing ? (theme === 'dark' ? 'rgba(22, 22, 24, 0.96)' : 'rgba(255, 255, 255, 0.96)') : 'transparent'),
        color: darkBg ? '#f5f5f7' : '#1b1b1d',
      }}
    >
      {isEditing && (
        <div
          className={`absolute -top-11 left-1/2 z-20 flex w-max -translate-x-1/2 items-center justify-center gap-1 rounded-full border px-2.5 py-1.5 shadow-popover ${
            theme === 'dark' ? 'border-white/10 bg-[#1c1c1e] text-[#f5f5f7]' : 'border-black/10 bg-white text-[#1b1b1d]'
          }`}
          onPointerDown={(e) => e.stopPropagation()}
        >
          {([1, 2, 3] as const).map((level) => (
            <button
              key={level}
              type="button"
              onClick={() => patch({ level })}
              className={`rounded-full px-2 py-0.5 text-[10.5px] font-semibold ${
                card.content.level === level ? chipActive : chipIdle
              }`}
            >
              H{level}
            </button>
          ))}
          <span className="mx-0.5 h-3.5 w-px bg-current opacity-20" />
          {(
            [
              ['left', AlignLeft],
              ['center', AlignCenter],
              ['right', AlignRight],
            ] as const
          ).map(([value, Icon]) => (
            <button
              key={value}
              type="button"
              title={`Align ${value}`}
              onClick={() => patch({ align: value })}
              className={`rounded-full p-1 ${align === value ? chipActive : chipIdle}`}
            >
              <Icon size={12} />
            </button>
          ))}
          <span className="mx-0.5 h-3.5 w-px bg-current opacity-20" />
          {BACKGROUNDS.map((swatch) => (
            <button
              key={swatch.id}
              type="button"
              title={swatch.label}
              onClick={() => patch({ background: swatch.value })}
              className={`h-4 w-4 rounded-full border ${
                background === swatch.value ? 'ring-2 ring-accent ring-offset-1 ring-offset-transparent' : ''
              } ${darkBg ? 'border-white/25' : 'border-black/15'}`}
              style={{
                background:
                  swatch.value ??
                  'linear-gradient(135deg, transparent 46%, #d70015 46%, #d70015 54%, transparent 54%)',
              }}
            />
          ))}
          <label
            className={`ml-0.5 flex h-4 w-4 cursor-pointer overflow-hidden rounded-full border ${
              darkBg ? 'border-white/25' : 'border-black/15'
            }`}
          >
            <input
              type="color"
              value={background ?? '#ffffff'}
              onChange={(e) => patch({ background: e.target.value })}
              className="h-6 w-6 -translate-x-1 -translate-y-1 cursor-pointer"
              title="Custom background"
            />
          </label>
        </div>
      )}

      <div
        ref={bodyRef}
        className={`flex min-h-0 flex-1 flex-col justify-center ${itemsClass} ${
          !isEditing ? 'pointer-events-none' : ''
        }`}
      >
        <div ref={titleRef} className={`w-full font-serif font-normal ${titleSize} ${textClass}`}>
          <RichTextEditor
            content={card.content.doc}
            onChange={(doc) => patch({ doc })}
            editable={isEditing}
            autoFocus={isEditing}
            headingStyle
            lightText={darkBg}
            enableSlash={false}
            enableBubbleMenu={false}
            placeholder="Heading"
            className={`${titleSize} ${alignClass}`}
          />
        </div>
        {(isEditing || Boolean(descriptionText)) && (
          <div className={`mt-2 w-full max-w-[36rem] text-[14px] leading-relaxed ${isEditing ? 'opacity-90' : 'opacity-75'} ${textClass}`}>
            <RichTextEditor
              content={card.content.description ?? EMPTY_DOC}
              onChange={(description) => patch({ description })}
              editable={isEditing}
              compact
              lightText={darkBg}
              enableSlash={false}
              enableBubbleMenu={false}
              placeholder="Add a description"
              className={alignClass}
            />
          </div>
        )}
      </div>
    </div>
  );
};
