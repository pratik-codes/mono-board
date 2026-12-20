import React, { useEffect, useState } from 'react';
import { ExternalLink, Globe, Loader2, RefreshCw } from 'lucide-react';
import type { Card, LinkContent } from '../../types/domain';
import { useBoardlyStore } from '../../store/useBoardlyStore';
import { fetchLinkMetadata } from '../../embeds/fetchMetadata';
import { matchEmbedUrl } from '../../embeds/registry';
import { extractDomain, normalizeUrl } from '../../utils/format';

export const LinkCard: React.FC<{ card: Card<LinkContent>; isEditing: boolean; inColumn?: boolean }> = ({
  card,
  isEditing,
  inColumn,
}) => {
  const updateCard = useBoardlyStore((s) => s.updateCard);
  const setEditingCardId = useBoardlyStore((s) => s.setEditingCardId);
  const [urlInput, setUrlInput] = useState(card.content.url);
  const [loading, setLoading] = useState(false);

  const loadMetadata = async (raw: string) => {
    const normalized = normalizeUrl(raw);
    if (!normalized) return;

    // Auto-upgrade to an interactive embed card when the URL matches a registered provider
    const embed = matchEmbedUrl(normalized);
    if (embed && !card.parentColumnId) {
      updateCard(
        card.id,
        {
          type: 'embed',
          width: embed.defaultWidth,
          height: embed.defaultHeight,
          content: {
            url: normalized,
            providerId: embed.providerId,
            embedUrl: embed.embedUrl,
            thumbnail: embed.thumbnail,
            aspectRatio: embed.aspectRatio,
          },
        }
      );
      setEditingCardId(null);
      return;
    }

    setLoading(true);
    updateCard<LinkContent>(card.id, { content: { ...card.content, url: normalized } }, true);
    const meta = await fetchLinkMetadata(normalized);
    updateCard<LinkContent>(card.id, { content: meta }, true);
    setEditingCardId(null);
    setLoading(false);
  };

  useEffect(() => {
    if (card.content.url && !card.content.fetchedAt && !loading) {
      void loadMetadata(card.content.url);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [card.id, card.content.url]);

  if (!card.content.url || isEditing) {
    return (
      <div className={`flex h-full w-full flex-col justify-center rounded-[10px] bg-white p-4 ${inColumn ? 'border border-black/[0.06] shadow-control' : ''}`}>
        <label className="mb-1.5 text-[10.5px] font-semibold uppercase tracking-wider text-[#86868e]">
          Paste URL
        </label>
        <form
          className="flex gap-1.5"
          onSubmit={(e) => {
            e.preventDefault();
            void loadMetadata(urlInput);
          }}
          onPointerDown={(e) => e.stopPropagation()}
        >
          <input
            type="text"
            value={urlInput}
            autoFocus={isEditing}
            onChange={(e) => setUrlInput(e.target.value)}
            onKeyDown={(e) => e.stopPropagation()}
            placeholder="https://example.com"
            className="min-w-0 flex-1 rounded-sm border border-black/15 px-2.5 py-1.5 text-[13px] text-[#141416] focus:border-[#0071e3] focus:outline-none"
          />
          <button
            type="submit"
            disabled={loading}
            className="rounded-sm bg-[#141416] px-3 py-1.5 text-[12px] font-medium text-white hover:bg-[#2c2c30] disabled:opacity-60"
          >
            {loading ? <Loader2 size={14} className="animate-spin" /> : 'Add'}
          </button>
        </form>
      </div>
    );
  }

  const domain = card.content.siteName || extractDomain(card.content.url);

  return (
    <div
      className={`group flex h-full w-full flex-col overflow-hidden rounded-[10px] bg-white ${
        inColumn ? 'border border-black/[0.06] shadow-control' : ''
      }`}
    >
      {card.content.image && (
        <div className="relative h-28 w-full shrink-0 overflow-hidden bg-neutral-100">
          <img
            src={card.content.image}
            alt={card.content.title ?? domain}
            className="h-full w-full object-cover"
            draggable={false}
          />
        </div>
      )}

      <div className="flex min-h-0 flex-1 flex-col justify-between p-3">
        <div className="min-h-0">
          <div className="flex items-start justify-between gap-2">
            <h4 className="line-clamp-2 text-[13.5px] font-semibold leading-snug tracking-[-0.012em] text-[#141416]">
              {card.content.title || domain}
            </h4>
            {loading && <Loader2 size={13} className="mt-0.5 shrink-0 animate-spin text-neutral-400" />}
          </div>
          {card.content.description && (
            <p className="mt-1 line-clamp-2 text-[12px] leading-relaxed text-neutral-500">
              {card.content.description}
            </p>
          )}
        </div>

        <div className="mt-2 flex items-center justify-between gap-2 border-t border-neutral-100 pt-2">
          <div className="flex min-w-0 items-center gap-1.5">
            {card.content.favicon ? (
              <img
                src={card.content.favicon}
                alt=""
                className="h-3.5 w-3.5 shrink-0 rounded-sm"
                onError={(e) => {
                  (e.currentTarget as HTMLImageElement).style.display = 'none';
                }}
              />
            ) : (
              <Globe size={12} className="shrink-0 text-neutral-400" />
            )}
            <span className="truncate text-[11px] text-neutral-500">{domain}</span>
          </div>
          <div className="flex shrink-0 items-center gap-1" onPointerDown={(e) => e.stopPropagation()}>
            <button
              type="button"
              title="Refresh preview"
              onClick={() => void loadMetadata(card.content.url)}
              className="rounded p-1 text-neutral-400 hover:bg-neutral-100 hover:text-neutral-700"
            >
              <RefreshCw size={11} />
            </button>
            <a
              href={card.content.url}
              target="_blank"
              rel="noreferrer"
              title="Open link"
              className="rounded p-1 text-neutral-400 hover:bg-neutral-100 hover:text-accent"
            >
              <ExternalLink size={12} />
            </a>
          </div>
        </div>
      </div>
    </div>
  );
};
