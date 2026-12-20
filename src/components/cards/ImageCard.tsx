import React, { useEffect, useState } from 'react';
import { ImageOff } from 'lucide-react';
import type { Card, ImageContent } from '../../types/domain';
import { getAssetObjectUrl } from '../../utils/assets';
import { useBoardlyStore } from '../../store/useBoardlyStore';

export const ImageCard: React.FC<{ card: Card<ImageContent>; isEditing: boolean; inColumn?: boolean }> = ({
  card,
  isEditing,
  inColumn,
}) => {
  const updateCard = useBoardlyStore((s) => s.updateCard);
  const [url, setUrl] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    const remote = card.content.src?.trim() || null;
    if (!card.content.assetId) {
      setUrl(remote);
      return () => {
        mounted = false;
      };
    }
    void getAssetObjectUrl(card.content.assetId).then((res) => {
      if (mounted) setUrl(res ?? remote);
    });
    return () => {
      mounted = false;
    };
  }, [card.content.assetId, card.content.src]);

  return (
    <div
      className={`flex h-full w-full flex-col overflow-hidden rounded-[10px] bg-white ${
        inColumn ? 'border border-black/[0.06] shadow-control' : ''
      }`}
    >
      <div className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden bg-neutral-100">
        {url ? (
          <img
            src={url}
            alt={card.content.caption || card.content.name}
            className="h-full w-full object-cover"
            draggable={false}
          />
        ) : (
          <div className="flex flex-col items-center gap-1 text-neutral-400">
            <ImageOff size={22} />
            <span className="text-[11px]">Loading image…</span>
          </div>
        )}
      </div>
      {(isEditing || card.content.caption) && (
        <input
          type="text"
          value={card.content.caption ?? ''}
          placeholder="Add caption…"
          readOnly={!isEditing}
          onChange={(e) =>
            updateCard<ImageContent>(card.id, { content: { ...card.content, caption: e.target.value } }, true)
          }
          onPointerDown={(e) => {
            if (isEditing) e.stopPropagation();
          }}
          onKeyDown={(e) => e.stopPropagation()}
          className="border-t border-neutral-100 bg-white px-2.5 py-1.5 text-center text-[11.5px] text-neutral-600 placeholder:text-neutral-300 focus:outline-none"
        />
      )}
    </div>
  );
};
