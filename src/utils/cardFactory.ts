import { nanoid } from 'nanoid';
import {
  EMPTY_DOC,
  createParagraphDoc,
  type Card,
  type CardContent,
  type CardType,
  type Connection,
  type ConnectionEndpoint,
} from '../types/domain';

export interface DefaultCardSpec {
  width: number;
  height: number;
  title?: string;
  content: CardContent;
}

export function getDefaultCardSpec(type: CardType, extra?: Record<string, unknown>): DefaultCardSpec {
  switch (type) {
    case 'note':
      return {
        width: 280,
        height: 200,
        title: '',
        content: { doc: EMPTY_DOC },
      };
    case 'link':
      return {
        width: 280,
        height: 180,
        content: {
          url: String(extra?.url ?? ''),
          title: extra?.title ? String(extra.title) : undefined,
        },
      };
    case 'todo':
      return {
        width: 270,
        height: 220,
        title: 'To-do list',
        content: {
          items: [
            { id: nanoid(6), text: 'First task', checked: false },
            { id: nanoid(6), text: 'Second task', checked: false },
          ],
        },
      };
    case 'board':
      return {
        width: 190,
        height: 132,
        title: String(extra?.title ?? 'Untitled Board'),
        content: { targetBoardId: String(extra?.targetBoardId ?? '') },
      };
    case 'column':
      return {
        width: 300,
        height: 420,
        title: 'Column',
        content: { headerDoc: EMPTY_DOC },
      };
    case 'comment':
      return {
        width: 220,
        height: 130,
        content: { doc: EMPTY_DOC, tone: 'yellow' },
      };
    case 'table':
      return {
        width: 440,
        height: 220,
        title: 'Table',
        content: {
          columns: 3,
          hasHeader: true,
          cells: [
            [createParagraphDoc('Item'), createParagraphDoc('Status'), createParagraphDoc('Notes')],
            [createParagraphDoc(''), createParagraphDoc(''), createParagraphDoc('')],
            [createParagraphDoc(''), createParagraphDoc(''), createParagraphDoc('')],
          ],
        },
      };
    case 'image':
      return {
        width: 300,
        height: 240,
        content: {
          assetId: String(extra?.assetId ?? ''),
          name: String(extra?.name ?? 'Image'),
          mimeType: String(extra?.mimeType ?? 'image/png'),
          size: Number(extra?.size ?? 0),
          naturalWidth: extra?.naturalWidth ? Number(extra.naturalWidth) : undefined,
          naturalHeight: extra?.naturalHeight ? Number(extra.naturalHeight) : undefined,
        },
      };
    case 'file':
      return {
        width: 260,
        height: 100,
        content: {
          assetId: String(extra?.assetId ?? ''),
          name: String(extra?.name ?? 'Document'),
          mimeType: String(extra?.mimeType ?? 'application/octet-stream'),
          size: Number(extra?.size ?? 0),
        },
      };
    case 'embed':
      return {
        width: Number(extra?.width ?? 420),
        height: Number(extra?.height ?? 260),
        content: {
          url: String(extra?.url ?? ''),
          providerId: String(extra?.providerId ?? 'generic'),
          embedUrl: String(extra?.embedUrl ?? ''),
          title: extra?.title ? String(extra.title) : undefined,
          thumbnail: extra?.thumbnail ? String(extra.thumbnail) : undefined,
          aspectRatio: extra?.aspectRatio ? Number(extra.aspectRatio) : undefined,
        },
      };
    case 'drawing':
      return {
        width: Number(extra?.width ?? 200),
        height: Number(extra?.height ?? 160),
        content: {
          strokes: (extra?.strokes as never) ?? [],
          viewBoxWidth: Number(extra?.viewBoxWidth ?? extra?.width ?? 200),
          viewBoxHeight: Number(extra?.viewBoxHeight ?? extra?.height ?? 160),
        },
      };
    case 'swatch':
      return {
        width: 140,
        height: 150,
        content: { hex: String(extra?.hex ?? '#18181B'), label: String(extra?.label ?? 'Obsidian') },
      };
    case 'divider':
      return {
        width: 320,
        height: 28,
        content: { orientation: 'horizontal', thickness: 2, dashed: false },
      };
    case 'heading':
      return {
        width: 480,
        height: 168,
        content: {
          doc: createParagraphDoc('Section heading'),
          description: createParagraphDoc(''),
          level: 1,
          align: 'center',
          background: null,
        },
      };
    case 'card':
      return {
        width: 280,
        height: 200,
        title: 'Card title',
        content: { variant: 'paper', doc: createParagraphDoc('A calm place for a short note.') },
      };
    case 'location':
      return {
        width: 280,
        height: 168,
        content: {
          url: String(extra?.url ?? 'https://maps.google.com/?q=San+Francisco'),
          label: String(extra?.label ?? 'San Francisco, CA'),
          address: String(extra?.address ?? ''),
        },
      };
  }
}

export function createCard(
  boardId: string,
  type: CardType,
  x: number,
  y: number,
  zIndex: number,
  overrides?: Partial<Card> & { extra?: Record<string, unknown> }
): Card {
  const { extra, ...rest } = overrides ?? {};
  const spec = getDefaultCardSpec(type, extra);
  const now = Date.now();
  return {
    id: nanoid(12),
    boardId,
    parentColumnId: null,
    type,
    x,
    y,
    width: spec.width,
    height: spec.height,
    zIndex,
    title: spec.title,
    content: spec.content,
    style: {},
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
    ...rest,
  };
}

export function createConnection(
  boardId: string,
  from: ConnectionEndpoint,
  to: ConnectionEndpoint,
  color = '#a3a3a3'
): Connection {
  const now = Date.now();
  return {
    id: nanoid(12),
    boardId,
    from,
    to,
    style: {
      color,
      strokeWidth: 2,
      dashed: false,
      startArrow: false,
      endArrow: true,
      curve: 'curved',
    },
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
  };
}
