import React from 'react';
import type { Card, CommentContent, CommentTone } from '../../types/domain';
import { useBoardlyStore } from '../../store/useBoardlyStore';
import { RichTextEditor } from '../editor/RichTextEditor';

const TONE_STYLES: Record<CommentTone, { bg: string; border: string; dot: string }> = {
  yellow: { bg: '#fff9d6', border: 'rgba(180,150,20,0.22)', dot: '#e0b82e' },
  pink: { bg: '#fce8ec', border: 'rgba(190,65,95,0.18)', dot: '#d95b7a' },
  blue: { bg: '#e6f1fc', border: 'rgba(0,113,227,0.18)', dot: '#0071e3' },
  green: { bg: '#e6f6ec', border: 'rgba(36,138,61,0.18)', dot: '#28a745' },
  white: { bg: '#fafafa', border: 'rgba(0,0,0,0.09)', dot: '#86868e' },
};

export const CommentCard: React.FC<{ card: Card<CommentContent>; isEditing: boolean; inColumn?: boolean }> = ({
  card,
  isEditing,
  inColumn,
}) => {
  const updateCard = useBoardlyStore((s) => s.updateCard);
  const tone = card.content.tone ?? 'yellow';
  const styles = TONE_STYLES[tone];

  return (
    <div
      className={`relative flex h-full w-full flex-col rounded-lg border px-3.5 py-2.5 ${
        inColumn ? 'shadow-control' : ''
      }`}
      style={{ backgroundColor: styles.bg, borderColor: styles.border }}
    >
      {/* Speech-bubble pointer tail */}
      {!inColumn && (
        <div
          className="pointer-events-none absolute -bottom-[7px] left-5 h-3 w-3 rotate-45 border-b border-r"
          style={{ backgroundColor: styles.bg, borderColor: styles.border }}
        />
      )}

      <div className="mb-1 flex items-center justify-between">
        <span className="text-[10px] font-semibold uppercase tracking-wider text-neutral-500/80">
          Comment
        </span>
        {isEditing && (
          <div className="flex items-center gap-1" onPointerDown={(e) => e.stopPropagation()}>
            {(Object.keys(TONE_STYLES) as CommentTone[]).map((t) => (
              <button
                key={t}
                type="button"
                title={t}
                onClick={() => updateCard<CommentContent>(card.id, { content: { ...card.content, tone: t } })}
                className={`h-3 w-3 rounded-full border ${t === tone ? 'ring-1 ring-neutral-700 ring-offset-1' : 'border-black/15'}`}
                style={{ backgroundColor: TONE_STYLES[t].dot }}
              />
            ))}
          </div>
        )}
      </div>

      <div className={`min-h-0 flex-1 overflow-auto ${!isEditing ? 'pointer-events-none' : ''}`}>
        <RichTextEditor
          content={card.content.doc}
          onChange={(doc) => updateCard<CommentContent>(card.id, { content: { ...card.content, doc } }, true)}
          editable={isEditing}
          autoFocus={isEditing}
          compact
          placeholder="Add a comment…"
          enableSlash={false}
        />
      </div>
    </div>
  );
};
