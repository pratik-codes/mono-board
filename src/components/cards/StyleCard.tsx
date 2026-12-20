import React from 'react';
import type { Card, StyleCardContent, StyleCardVariant } from '../../types/domain';
import { useBoardlyStore } from '../../store/useBoardlyStore';
import { RichTextEditor } from '../editor/RichTextEditor';

const VARIANTS: { id: StyleCardVariant; label: string }[] = [
  { id: 'paper', label: 'Paper' },
  { id: 'soft', label: 'Soft' },
  { id: 'outline', label: 'Outline' },
  { id: 'ink', label: 'Ink' },
  { id: 'editorial', label: 'Editorial' },
  { id: 'quote', label: 'Quote' },
];

const VARIANT_STYLES: Record<
  StyleCardVariant,
  { wrap: string; title: string; body: string }
> = {
  paper: {
    wrap: 'rounded-[16px] border border-black/[0.06] bg-white text-[#1b1b1d]',
    title: 'text-center font-serif text-[24px] font-normal tracking-[-0.03em]',
    body: 'text-center text-[13.5px] leading-relaxed text-[#4b4b52]',
  },
  soft: {
    wrap: 'rounded-[20px] bg-[#f3efe8] text-[#2a2723]',
    title: 'text-center font-serif text-[24px] font-normal tracking-[-0.03em]',
    body: 'text-center text-[13.5px] leading-relaxed text-[#5c564e]',
  },
  outline: {
    wrap: 'rounded-[16px] border border-white/30 bg-transparent text-[#f5f5f7]',
    title: 'text-center font-serif text-[24px] font-normal tracking-[-0.03em]',
    body: 'text-center text-[13.5px] leading-relaxed text-white/70',
  },
  ink: {
    wrap: 'rounded-[16px] bg-[#1b1b1d] text-[#f5f5f7]',
    title: 'text-center font-serif text-[24px] font-normal tracking-[-0.03em]',
    body: 'text-center text-[13.5px] leading-relaxed text-white/70',
  },
  editorial: {
    wrap: 'rounded-none border-y border-black/15 bg-transparent text-[#1b1b1d]',
    title: 'text-center font-serif text-[28px] font-normal italic tracking-[-0.03em]',
    body: 'text-center text-[13.5px] leading-relaxed text-[#5c5c64]',
  },
  quote: {
    wrap: 'rounded-[16px] bg-[#fffdf8] text-[#1b1b1d]',
    title: 'text-center font-serif text-[18px] font-normal tracking-[-0.02em]',
    body: 'text-center font-serif text-[16px] italic leading-relaxed text-[#5c564e]',
  },
};

export const StyleCard: React.FC<{ card: Card<StyleCardContent>; isEditing: boolean; inColumn?: boolean }> = ({
  card,
  isEditing,
  inColumn,
}) => {
  const theme = useBoardlyStore((s) => s.settings.theme);
  const updateCard = useBoardlyStore((s) => s.updateCard);
  const variant = card.content.variant ?? 'paper';
  const styles = VARIANT_STYLES[variant];
  const onLightSurface = Boolean(inColumn) || theme === 'light';
  const outlineOnLight = variant === 'outline' && onLightSurface;
  const editorialOnDark = variant === 'editorial' && theme === 'dark' && !inColumn;
  const lightText =
    variant === 'ink' || (variant === 'outline' && !onLightSurface) || editorialOnDark;
  const chipIdle = lightText
    ? 'bg-white/10 text-white/80 hover:bg-white/16'
    : 'bg-black/[0.06] text-current opacity-75 hover:opacity-100';
  const chipActive = lightText ? 'bg-white text-[#1b1b1d]' : 'bg-[#1b1b1d] text-white';

  return (
    <div
      className={`flex h-full w-full flex-col overflow-hidden px-5 py-4 ${styles.wrap} ${
        outlineOnLight ? 'border-black/20 text-[#1b1b1d]' : ''
      } ${editorialOnDark ? 'border-white/20 text-[#f5f5f7]' : ''} ${inColumn ? 'rounded-[10px]' : ''}`}
    >
      {isEditing && (
        <div
          className="mb-3 flex flex-wrap items-center justify-center gap-1"
          onPointerDown={(e) => e.stopPropagation()}
        >
          {VARIANTS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() =>
                updateCard<StyleCardContent>(
                  card.id,
                  { content: { ...card.content, variant: item.id } },
                  true
                )
              }
              className={`rounded-full px-2 py-0.5 text-[10.5px] font-medium ${
                variant === item.id ? chipActive : chipIdle
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      )}

      <div
        className={`flex min-h-0 flex-1 flex-col items-center justify-center ${
          !isEditing ? 'pointer-events-none' : ''
        }`}
      >
        <input
          type="text"
          value={card.title ?? ''}
          placeholder="Card title"
          onChange={(e) => updateCard(card.id, { title: e.target.value }, true)}
          onPointerDown={(e) => {
            if (isEditing) e.stopPropagation();
          }}
          onKeyDown={(e) => e.stopPropagation()}
          readOnly={!isEditing}
          className={`mb-1.5 w-full bg-transparent placeholder:opacity-40 focus:outline-none ${styles.title}`}
        />
        {variant === 'quote' && (
          <div className="mb-1 font-serif text-[36px] leading-none opacity-30">“</div>
        )}
        <div className={`w-full ${styles.body}`}>
          <RichTextEditor
            content={card.content.doc}
            onChange={(doc) =>
              updateCard<StyleCardContent>(card.id, { content: { ...card.content, doc } }, true)
            }
            editable={isEditing}
            compact
            lightText={lightText}
            enableSlash={false}
            placeholder="Write something…"
            className="boardly-editor--center"
          />
        </div>
      </div>
    </div>
  );
};
