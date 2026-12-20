import React, { useEffect, useState } from 'react';
import { ExternalLink, Globe, Play, RotateCcw } from 'lucide-react';
import type { Card, EmbedContent } from '../../types/domain';
import { getEmbedProvider } from '../../embeds/registry';
import { fetchLinkMetadata } from '../../embeds/fetchMetadata';
import { useBoardlyStore } from '../../store/useBoardlyStore';
import { extractDomain } from '../../utils/format';

export const EmbedCard: React.FC<{ card: Card<EmbedContent>; inColumn?: boolean }> = ({ card, inColumn }) => {
  const updateCard = useBoardlyStore((s) => s.updateCard);
  const [activated, setActivated] = useState(false);
  const [iframeError, setIframeError] = useState(false);

  const provider = getEmbedProvider(card.content.providerId);
  const accent = provider?.accentColor ?? '#0071e3';
  const badge = provider?.badgeText ?? card.content.providerId;
  const domain = card.content.siteName || extractDomain(card.content.url);

  // Lazy-fetch title/thumbnail if missing
  useEffect(() => {
    if (!card.content.title && card.content.url) {
      let active = true;
      fetchLinkMetadata(card.content.url).then((meta) => {
        if (!active) return;
        updateCard<EmbedContent>(
          card.id,
          {
            content: {
              ...card.content,
              title: meta.title || card.content.title,
              thumbnail: card.content.thumbnail || meta.image,
              description: meta.description,
              siteName: meta.siteName,
              favicon: meta.favicon,
            },
          },
          true
        );
      });
      return () => {
        active = false;
      };
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [card.id]);

  // Fallback plain link-preview view if embed fails or user switched to link view
  if (card.content.fallback || iframeError) {
    return (
      <div className={`flex h-full w-full flex-col overflow-hidden rounded-lg bg-white ${inColumn ? 'border border-black/[0.06]' : ''}`}>
        {card.content.thumbnail && (
          <img
            src={card.content.thumbnail}
            alt={card.content.title ?? ''}
            className="h-32 w-full object-cover"
            draggable={false}
          />
        )}
        <div className="flex flex-1 flex-col justify-between p-3.5">
          <div>
            <span
              className="inline-block rounded px-1.5 py-0.5 text-[10px] font-semibold text-white"
              style={{ backgroundColor: accent }}
            >
              {badge}
            </span>
            <h4 className="mt-1.5 line-clamp-2 text-[13.5px] font-semibold tracking-[-0.012em] text-[#141416]">
              {card.content.title || domain}
            </h4>
            {card.content.description && (
              <p className="mt-1 line-clamp-2 text-[12px] text-neutral-500">{card.content.description}</p>
            )}
          </div>
          <div className="mt-2 flex items-center justify-between border-t border-neutral-100 pt-2">
            <span className="flex items-center gap-1 truncate text-[11px] text-neutral-500">
              <Globe size={11} /> {domain}
            </span>
            <div className="flex items-center gap-1" onPointerDown={(e) => e.stopPropagation()}>
              <button
                type="button"
                title="Try embed again"
                onClick={() => {
                  setIframeError(false);
                  updateCard<EmbedContent>(card.id, { content: { ...card.content, fallback: false } });
                }}
                className="rounded p-1 text-neutral-400 hover:bg-neutral-100 hover:text-neutral-700"
              >
                <RotateCcw size={11} />
              </button>
              <a
                href={card.content.url}
                target="_blank"
                rel="noreferrer"
                className="rounded p-1 text-neutral-400 hover:bg-neutral-100 hover:text-accent"
              >
                <ExternalLink size={12} />
              </a>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-full w-full flex-col overflow-hidden rounded-lg bg-white">
      {/* Slim header bar so embeds are always easy to drag even while active */}
      <div className="flex h-8 shrink-0 items-center justify-between border-b border-neutral-200 bg-neutral-50 px-2.5">
        <div className="flex min-w-0 items-center gap-1.5">
          <span
            className="h-2 w-2 shrink-0 rounded-full"
            style={{ backgroundColor: accent }}
          />
          <span className="truncate text-[11.5px] font-medium text-neutral-700">
            {card.content.title || badge}
          </span>
        </div>
        <div className="flex shrink-0 items-center gap-1" onPointerDown={(e) => e.stopPropagation()}>
          {activated && (
            <button
              type="button"
              onClick={() => setActivated(false)}
              className="rounded px-1.5 py-0.5 text-[10px] text-neutral-500 hover:bg-neutral-200"
              title="Stop embed"
            >
              Pause
            </button>
          )}
          <button
            type="button"
            onClick={() => updateCard<EmbedContent>(card.id, { content: { ...card.content, fallback: true } })}
            className="rounded px-1.5 py-0.5 text-[10px] text-neutral-500 hover:bg-neutral-200"
            title="Show as link card"
          >
            Card
          </button>
          <a
            href={card.content.url}
            target="_blank"
            rel="noreferrer"
            className="rounded p-1 text-neutral-400 hover:bg-neutral-200 hover:text-neutral-800"
            title="Open original"
          >
            <ExternalLink size={11.5} />
          </a>
        </div>
      </div>

      {/* Body: lightweight play placeholder until clicked */}
      <div className="relative min-h-0 flex-1 bg-neutral-900">
        {activated ? (
          <iframe
            src={card.content.embedUrl}
            title={card.content.title || badge}
            className="h-full w-full border-0 bg-white"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
            allowFullScreen
            loading="lazy"
            sandbox="allow-scripts allow-same-origin allow-popups allow-presentation allow-forms"
            onError={() => setIframeError(true)}
            onPointerDown={(e) => e.stopPropagation()}
          />
        ) : (
          <button
            type="button"
            onClick={() => setActivated(true)}
            onPointerDown={(e) => e.stopPropagation()}
            className="group relative flex h-full w-full flex-col items-center justify-center overflow-hidden text-white"
          >
            {card.content.thumbnail && (
              <img
                src={card.content.thumbnail}
                alt={card.content.title ?? badge}
                className="absolute inset-0 h-full w-full object-cover opacity-70 transition-transform duration-300 group-hover:scale-105"
                draggable={false}
              />
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/25 to-black/10" />
            <span
              className="relative flex h-12 w-12 items-center justify-center rounded-full shadow-lg transition-transform group-hover:scale-110"
              style={{ backgroundColor: accent }}
            >
              <Play size={20} className="ml-0.5 fill-white text-white" />
            </span>
            <span className="relative mt-2.5 max-w-[85%] truncate rounded-full bg-black/55 px-2.5 py-0.5 text-[11px] font-medium backdrop-blur-sm">
              Click to load {badge}
            </span>
          </button>
        )}
      </div>
    </div>
  );
};
