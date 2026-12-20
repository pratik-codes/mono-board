import React from 'react';
import {
  Download,
  ExternalLink,
  FileArchive,
  FileAudio,
  FileCode,
  FileText,
  FileVideo,
  File as FileIcon,
} from 'lucide-react';
import type { Card, FileContent } from '../../types/domain';
import { getAssetObjectUrl } from '../../utils/assets';
import { formatBytes } from '../../utils/format';

function pickFileIcon(mime: string, name: string) {
  if (mime.includes('pdf') || name.endsWith('.pdf')) return <FileText size={22} className="text-red-500" />;
  if (mime.startsWith('video/')) return <FileVideo size={22} className="text-purple-500" />;
  if (mime.startsWith('audio/')) return <FileAudio size={22} className="text-amber-500" />;
  if (mime.includes('zip') || mime.includes('tar') || /\.(zip|rar|7z)$/i.test(name)) {
    return <FileArchive size={22} className="text-emerald-600" />;
  }
  if (mime.includes('json') || mime.includes('javascript') || /\.(ts|tsx|js|py|md|csv)$/i.test(name)) {
    return <FileCode size={22} className="text-sky-600" />;
  }
  return <FileIcon size={22} className="text-neutral-500" />;
}

export const FileCard: React.FC<{ card: Card<FileContent>; inColumn?: boolean }> = ({ card, inColumn }) => {
  const openFile = async () => {
    const url = await getAssetObjectUrl(card.content.assetId);
    if (url) window.open(url, '_blank', 'noopener,noreferrer');
  };

  const downloadFile = async () => {
    const url = await getAssetObjectUrl(card.content.assetId);
    if (!url) return;
    const a = document.createElement('a');
    a.href = url;
    a.download = card.content.name;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  return (
    <div
      className={`flex h-full w-full items-center gap-3 rounded-lg bg-white px-3.5 py-3 ${
        inColumn ? 'border border-black/[0.06] shadow-control' : ''
      }`}
    >
      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md bg-neutral-100">
        {pickFileIcon(card.content.mimeType, card.content.name)}
      </div>
      <div className="min-w-0 flex-1">
        <div className="truncate text-[13px] font-semibold text-neutral-900" title={card.content.name}>
          {card.content.name}
        </div>
        <div className="mt-0.5 text-[11px] text-neutral-400">{formatBytes(card.content.size)}</div>
      </div>
      <div className="flex shrink-0 items-center gap-1" onPointerDown={(e) => e.stopPropagation()}>
        <button
          type="button"
          onClick={() => void openFile()}
          title="Open file"
          className="rounded p-1.5 text-neutral-400 hover:bg-neutral-100 hover:text-neutral-800"
        >
          <ExternalLink size={14} />
        </button>
        <button
          type="button"
          onClick={() => void downloadFile()}
          title="Download"
          className="rounded p-1.5 text-neutral-400 hover:bg-neutral-100 hover:text-accent"
        >
          <Download size={14} />
        </button>
      </div>
    </div>
  );
};
