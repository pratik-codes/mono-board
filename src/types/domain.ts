import type { JSONContent } from '@tiptap/react';

export type ThemeMode = 'dark' | 'light';

export interface Viewport {
  x: number;
  y: number;
  zoom: number;
}

export interface Board {
  id: string;
  /** null means a root board displayed on the Home screen */
  parentBoardId: string | null;
  title: string;
  description?: JSONContent;
  color?: string;
  viewport: Viewport;
  createdAt: number;
  updatedAt: number;
  deletedAt: number | null;
}

export type CardType =
  | 'note'
  | 'link'
  | 'todo'
  | 'board'
  | 'column'
  | 'comment'
  | 'table'
  | 'image'
  | 'file'
  | 'embed'
  | 'drawing'
  | 'swatch'
  | 'divider'
  | 'heading'
  | 'location'
  | 'card';

export interface CardStyle {
  background?: string;
  color?: string;
  borderColor?: string;
  fontFamily?: 'serif' | 'sans' | 'mono';
  showTitle?: boolean;
}

export interface TodoItem {
  id: string;
  text: string;
  checked: boolean;
}

export interface NoteContent {
  doc: JSONContent;
}

export interface LinkContent {
  url: string;
  title?: string;
  description?: string;
  image?: string;
  favicon?: string;
  siteName?: string;
  fetchedAt?: number;
  fetchFailed?: boolean;
}

export interface TodoContent {
  items: TodoItem[];
}

export interface BoardCardContent {
  targetBoardId: string;
}

export interface ColumnContent {
  headerDoc?: JSONContent;
}

export type CommentTone = 'yellow' | 'blue' | 'pink' | 'green' | 'white';

export interface CommentContent {
  doc: JSONContent;
  tone: CommentTone;
}

export interface TableContent {
  columns: number;
  hasHeader: boolean;
  /** rows x columns matrix of TipTap JSONContent docs */
  cells: JSONContent[][];
}

export interface ImageContent {
  assetId: string;
  /** Remote URL used when a Markdown/JSON import cannot store the binary locally */
  src?: string;
  name: string;
  mimeType: string;
  size: number;
  caption?: string;
  naturalWidth?: number;
  naturalHeight?: number;
}

export interface FileContent {
  assetId: string;
  name: string;
  mimeType: string;
  size: number;
}

export interface EmbedContent {
  url: string;
  providerId: string;
  embedUrl: string;
  title?: string;
  thumbnail?: string;
  aspectRatio?: number;
  /** If true, force showing fallback link preview card */
  fallback?: boolean;
  description?: string;
  siteName?: string;
  favicon?: string;
}

export interface DrawingStroke {
  points: [number, number][];
  color: string;
  size: number;
}

export interface DrawingContent {
  strokes: DrawingStroke[];
  /** Bounding box reference size used for scaling when resized */
  viewBoxWidth: number;
  viewBoxHeight: number;
}

export interface SwatchContent {
  hex: string;
  label?: string;
}

export interface DividerContent {
  orientation: 'horizontal' | 'vertical';
  thickness: number;
  dashed: boolean;
  color?: string;
}

export type HeadingAlign = 'left' | 'center' | 'right';

export interface HeadingContent {
  doc: JSONContent;
  description?: JSONContent;
  level: 1 | 2 | 3;
  align?: HeadingAlign;
  background?: string | null;
}

export type StyleCardVariant = 'paper' | 'soft' | 'outline' | 'ink' | 'editorial' | 'quote';

export interface StyleCardContent {
  variant: StyleCardVariant;
  doc: JSONContent;
}

export interface LocationContent {
  url: string;
  label: string;
  address?: string;
  lat?: number;
  lng?: number;
}

export type CardContentMap = {
  note: NoteContent;
  link: LinkContent;
  todo: TodoContent;
  board: BoardCardContent;
  column: ColumnContent;
  comment: CommentContent;
  table: TableContent;
  image: ImageContent;
  file: FileContent;
  embed: EmbedContent;
  drawing: DrawingContent;
  swatch: SwatchContent;
  divider: DividerContent;
  heading: HeadingContent;
  location: LocationContent;
  card: StyleCardContent;
};

export type CardContent = CardContentMap[CardType];

export interface Card<T extends CardContent = CardContent> {
  id: string;
  boardId: string;
  /** Set when nested inside a Column card */
  parentColumnId: string | null;
  columnOrder?: number;
  type: CardType;
  x: number;
  y: number;
  width: number;
  height: number;
  zIndex: number;
  title?: string;
  content: T;
  style: CardStyle;
  createdAt: number;
  updatedAt: number;
  deletedAt: number | null;
}

export type AnchorSide = 'top' | 'right' | 'bottom' | 'left' | 'center';

export interface ConnectionEndpoint {
  cardId?: string;
  side?: AnchorSide;
  x: number;
  y: number;
}

export interface ConnectionStyle {
  color: string;
  strokeWidth: number;
  dashed: boolean;
  startArrow: boolean;
  endArrow: boolean;
  curve: 'straight' | 'curved';
}

export interface Connection {
  id: string;
  boardId: string;
  from: ConnectionEndpoint;
  to: ConnectionEndpoint;
  label?: string;
  style: ConnectionStyle;
  createdAt: number;
  updatedAt: number;
  deletedAt: number | null;
}

export interface Asset {
  id: string;
  blob: Blob;
  mimeType: string;
  name: string;
  size: number;
  createdAt: number;
}

export type ActiveTool = 'select' | 'line' | 'draw' | 'pan';

export interface BoardSettings {
  theme: ThemeMode;
  showGrid: boolean;
  snapToGrid: boolean;
  gridSize: number;
  drawColor: string;
  drawSize: number;
  fontId: string;
}

export interface HistorySnapshot {
  boards: Record<string, Board>;
  cards: Record<string, Card>;
  connections: Record<string, Connection>;
}

export const EMPTY_DOC: JSONContent = {
  type: 'doc',
  content: [{ type: 'paragraph' }],
};

export function createParagraphDoc(text: string): JSONContent {
  return {
    type: 'doc',
    content: [
      {
        type: 'paragraph',
        content: text ? [{ type: 'text', text }] : undefined,
      },
    ],
  };
}
