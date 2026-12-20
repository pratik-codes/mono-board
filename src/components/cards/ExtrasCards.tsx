import React from 'react';
import { ExternalLink, MapPin } from 'lucide-react';
import type {
  Card,
  DividerContent,
  HeadingContent,
  LocationContent,
  SwatchContent,
} from '../../types/domain';
import { useBoardlyStore } from '../../store/useBoardlyStore';
import { RichTextEditor } from '../editor/RichTextEditor';

export const SwatchCard: React.FC<{ card: Card<SwatchContent>; isEditing: boolean; inColumn?: boolean }> = ({
  card,
  isEditing,
  inColumn,
}) => {
  const updateCard = useBoardlyStore((s) => s.updateCard);

  return (
    <div
      className={`flex h-full w-full flex-col overflow-hidden rounded-lg bg-white p-1.5 ${
        inColumn ? 'border border-black/[0.06] shadow-control' : ''
      }`}
    >
      <div className="relative min-h-0 flex-1 rounded-sm" style={{ backgroundColor: card.content.hex }}>
        {isEditing && (
          <input
            type="color"
            value={card.content.hex}
            onChange={(e) =>
              updateCard<SwatchContent>(
                card.id,
                { content: { ...card.content, hex: e.target.value.toUpperCase() } },
                true
              )
            }
            onPointerDown={(e) => e.stopPropagation()}
            className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
            title="Pick color"
          />
        )}
      </div>
      <div className="px-1 pt-2 pb-1">
        {isEditing ? (
          <>
            <input
              type="text"
              value={card.content.label ?? ''}
              placeholder="Color name"
              onChange={(e) =>
                updateCard<SwatchContent>(card.id, { content: { ...card.content, label: e.target.value } }, true)
              }
              onPointerDown={(e) => e.stopPropagation()}
              onKeyDown={(e) => e.stopPropagation()}
              className="w-full bg-transparent text-[12px] font-semibold text-neutral-800 focus:outline-none"
            />
            <input
              type="text"
              value={card.content.hex}
              onChange={(e) =>
                updateCard<SwatchContent>(card.id, { content: { ...card.content, hex: e.target.value } }, true)
              }
              onPointerDown={(e) => e.stopPropagation()}
              onKeyDown={(e) => e.stopPropagation()}
              className="w-full bg-transparent font-mono text-[11px] uppercase text-neutral-400 focus:outline-none"
            />
          </>
        ) : (
          <>
            <div className="truncate text-[12px] font-semibold text-neutral-800">
              {card.content.label || 'Color'}
            </div>
            <div className="font-mono text-[11px] uppercase text-neutral-400">{card.content.hex}</div>
          </>
        )}
      </div>
    </div>
  );
};

export const DividerCard: React.FC<{ card: Card<DividerContent>; isEditing: boolean }> = ({
  card,
  isEditing,
}) => {
  const theme = useBoardlyStore((s) => s.settings.theme);
  const updateCard = useBoardlyStore((s) => s.updateCard);
  const lineColor = card.content.color ?? (theme === 'dark' ? 'rgba(255,255,255,0.28)' : 'rgba(0,0,0,0.22)');
  const isVertical = card.content.orientation === 'vertical';

  return (
    <div className="relative flex h-full w-full items-center justify-center">
      <div
        style={
          isVertical
            ? {
                height: '100%',
                borderLeft: `${card.content.thickness}px ${card.content.dashed ? 'dashed' : 'solid'} ${lineColor}`,
              }
            : {
                width: '100%',
                borderTop: `${card.content.thickness}px ${card.content.dashed ? 'dashed' : 'solid'} ${lineColor}`,
              }
        }
      />
      {isEditing && (
        <div
          className="mb-popover-glass absolute -top-8 flex items-center gap-1 rounded-sm border border-border px-1.5 py-0.5 text-[10.5px] text-text-primary"
          onPointerDown={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            onClick={() =>
              updateCard<DividerContent>(card.id, {
                content: { ...card.content, dashed: !card.content.dashed },
              })
            }
            className="rounded-xs px-1.5 py-0.5 hover:bg-surface-hover"
          >
            {card.content.dashed ? 'Solid' : 'Dashed'}
          </button>
          <button
            type="button"
            onClick={() =>
              updateCard<DividerContent>(card.id, {
                width: card.height < 40 ? 28 : 320,
                height: card.height < 40 ? 240 : 28,
                content: { ...card.content, orientation: isVertical ? 'horizontal' : 'vertical' },
              })
            }
            className="rounded-xs px-1.5 py-0.5 hover:bg-surface-hover"
          >
            Rotate
          </button>
        </div>
      )}
    </div>
  );
};

export const HeadingCard: React.FC<{ card: Card<HeadingContent>; isEditing: boolean }> = ({
  card,
  isEditing,
}) => {
  const theme = useBoardlyStore((s) => s.settings.theme);
  const updateCard = useBoardlyStore((s) => s.updateCard);
  const sizeClass =
    card.content.level === 1
      ? 'text-[28px] font-bold'
      : card.content.level === 2
        ? 'text-[21px] font-bold'
        : 'text-[16px] font-semibold';

  return (
    <div className={`flex h-full w-full items-center px-1 ${!isEditing ? 'pointer-events-none' : ''}`}>
      <div className={`w-full tracking-[-0.025em] ${sizeClass}`}>
        <RichTextEditor
          content={card.content.doc}
          onChange={(doc) => updateCard<HeadingContent>(card.id, { content: { ...card.content, doc } }, true)}
          editable={isEditing}
          autoFocus={isEditing}
          headingStyle
          lightText={theme === 'dark'}
          enableSlash={false}
          placeholder="Heading…"
          className={sizeClass}
        />
      </div>
    </div>
  );
};

export const LocationCard: React.FC<{ card: Card<LocationContent>; isEditing: boolean; inColumn?: boolean }> = ({
  card,
  isEditing,
  inColumn,
}) => {
  const updateCard = useBoardlyStore((s) => s.updateCard);

  const openMaps = () => {
    const query = encodeURIComponent(card.content.address || card.content.label || 'San Francisco');
    const url = card.content.url || `https://www.google.com/maps/search/?api=1&query=${query}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  return (
    <div
      className={`flex h-full w-full flex-col overflow-hidden rounded-[10px] bg-white ${
        inColumn ? 'border-0 shadow-none' : ''
      }`}
    >
      {!inColumn && (
        <div className="relative flex h-16 shrink-0 items-center justify-center bg-[#e8f0e4]">
          <div
            className="absolute inset-0 opacity-40"
            style={{
              backgroundImage:
                'linear-gradient(to right, #9ec498 1px, transparent 1px), linear-gradient(to bottom, #9ec498 1px, transparent 1px)',
              backgroundSize: '18px 18px',
            }}
          />
          <span className="relative flex h-9 w-9 items-center justify-center rounded-full bg-[#34a853] text-white shadow">
            <MapPin size={18} />
          </span>
        </div>
      )}
      <div className={`flex min-h-0 flex-1 flex-col justify-between ${inColumn ? 'px-4 py-3' : 'p-3'}`}>
        {isEditing ? (
          <div className="space-y-1" onPointerDown={(e) => e.stopPropagation()}>
            <input
              type="text"
              value={card.content.label}
              onChange={(e) => {
                const label = e.target.value;
                updateCard<LocationContent>(
                  card.id,
                  {
                    content: {
                      ...card.content,
                      label,
                      url: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(label)}`,
                    },
                  },
                  true
                );
              }}
              onKeyDown={(e) => e.stopPropagation()}
              placeholder="Place name"
              className="w-full rounded border border-neutral-200 px-1.5 py-0.5 text-[13px] font-semibold text-neutral-900 focus:border-accent focus:outline-none"
            />
            <input
              type="text"
              value={card.content.address ?? ''}
              onChange={(e) =>
                updateCard<LocationContent>(
                  card.id,
                  { content: { ...card.content, address: e.target.value } },
                  true
                )
              }
              onKeyDown={(e) => e.stopPropagation()}
              placeholder="Address or notes"
              className="w-full rounded border border-neutral-200 px-1.5 py-0.5 text-[11.5px] text-neutral-500 focus:border-accent focus:outline-none"
            />
          </div>
        ) : (
          <div>
            <div className="truncate text-center font-serif text-[16px] font-semibold tracking-[-0.02em] text-[#1b1b1d]">
              {card.content.label || 'Locations'}
            </div>
            {card.content.address ? (
              <div className="mt-0.5 truncate text-center text-[11.5px] text-neutral-500">{card.content.address}</div>
            ) : (
              <div className="mt-2 flex items-center gap-1.5 text-[12.5px] text-[#b0b0b8]">
                <MapPin size={13} />
                Paste a link from Google Maps
              </div>
            )}
          </div>
        )}
        <div className={`mt-1.5 flex items-center justify-between text-[11px] text-neutral-400 ${!card.content.address && !isEditing ? 'hidden' : ''}`}>
          <span>Google Maps</span>
          <button
            type="button"
            onClick={openMaps}
            onPointerDown={(e) => e.stopPropagation()}
            className="flex items-center gap-1 rounded px-1.5 py-0.5 font-medium text-[#2c8a45] hover:bg-emerald-50"
          >
            Open <ExternalLink size={11} />
          </button>
        </div>
      </div>
    </div>
  );
};
