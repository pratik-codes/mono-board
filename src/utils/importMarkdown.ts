import { nanoid } from 'nanoid';
import type { JSONContent } from '@tiptap/react';
import { matchEmbedUrl } from '../embeds/registry';
import {
  createParagraphDoc,
  type Card,
  type CardContent,
  type CardType,
  type HeadingContent,
  type ImageContent,
  type NoteContent,
  type TodoContent,
} from '../types/domain';
import { looksLikeUrl, normalizeUrl } from './format';

export interface MarkdownImportImage {
  url: string;
  name: string;
  caption?: string;
}

export interface MarkdownImportCard {
  type: CardType;
  title?: string;
  width: number;
  height: number;
  content: CardContent;
  imageUrl?: string;
}

export interface MarkdownImportPlan {
  title: string;
  cards: MarkdownImportCard[];
  images: MarkdownImportImage[];
}

interface ParsedLink {
  text: string;
  url: string;
}

const INVALID_URLS = new Set(['', 'undefined', 'null', '#']);

function titleFromFilename(filename?: string): string {
  if (!filename) return 'Imported board';
  return filename.replace(/\.(md|markdown|txt)$/i, '').replace(/[-_]+/g, ' ').trim() || 'Imported board';
}

function stripWrapping(text: string): string {
  return text.replace(/^\*+|\*+$/g, '').replace(/^_+|_+$/g, '').trim();
}

function isValidHttpUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed || INVALID_URLS.has(trimmed.toLowerCase())) return false;
  try {
    const url = new URL(normalizeUrl(trimmed));
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}

function findLastMarkdownTarget(line: string): { labelStart: number; label: string; url: string } | null {
  const close = line.lastIndexOf('](');
  if (close < 0) return null;
  const end = line.lastIndexOf(')');
  if (end <= close + 2) return null;
  const url = line.slice(close + 2, end).trim();
  const open = line[0] === '!' ? line.indexOf('[') : line.indexOf('[');
  if (open < 0 || open > close) return null;
  return { labelStart: open, label: line.slice(open + 1, close), url };
}

function parseStandaloneImage(line: string): { alt: string; url: string } | null {
  const trimmed = line.trim();
  if (!trimmed.startsWith('![')) return null;
  const parsed = findLastMarkdownTarget(trimmed);
  if (!parsed || !isValidHttpUrl(parsed.url)) return null;
  return { alt: parsed.label, url: parsed.url };
}

function parseStandaloneLink(line: string): ParsedLink | null {
  const trimmed = line.trim();
  if (!trimmed.startsWith('[')) return null;
  const parsed = findLastMarkdownTarget(trimmed);
  if (!parsed) return null;
  const after = trimmed.slice(trimmed.lastIndexOf(')') + 1).trim();
  if (after) return null;
  if (!isValidHttpUrl(parsed.url)) return null;
  return { text: parsed.label.trim() || parsed.url, url: parsed.url };
}

function parseHeading(line: string): { level: number; text: string } | null {
  const match = /^(#{1,6})\s*(.*)$/.exec(line.trim());
  if (!match) return null;
  return { level: match[1].length, text: stripWrapping(match[2]).trim() };
}

function parseTaskItem(line: string): { checked: boolean; text: string } | null {
  const match = /^\s*[-*+]\s+\[([ xX])\]\s?(.*)$/.exec(line);
  if (!match) return null;
  return { checked: match[1].toLowerCase() === 'x', text: match[2].trim() };
}

function parseBulletItem(line: string): string | null {
  const match = /^\s*[-*+]\s+(.*)$/.exec(line);
  if (!match) return null;
  if (/^\[[ xX]\]/.test(match[1])) return null;
  return match[1].trim();
}

function parseOrderedItem(line: string): string | null {
  const match = /^\s*\d+[.)]\s+(.*)$/.exec(line);
  return match ? match[1].trim() : null;
}

function isTableSeparator(line: string): boolean {
  return /^\s*\|?(\s*:?-{3,}:?\s*\|)+\s*:?-{3,}:?\s*\|?\s*$/.test(line);
}

function parseTableRow(line: string): string[] | null {
  const trimmed = line.trim();
  if (!trimmed.includes('|')) return null;
  const cells = trimmed.replace(/^\|/, '').replace(/\|$/, '').split('|').map((c) => c.trim());
  return cells.length >= 2 ? cells : null;
}

function isHorizontalRule(line: string): boolean {
  return /^\s*([-*_])\1{2,}\s*$/.test(line);
}

function isBlank(line: string): boolean {
  return line.trim() === '';
}

function imageNameFromUrl(url: string, alt: string): string {
  try {
    const path = new URL(normalizeUrl(url)).pathname;
    const last = path.split('/').filter(Boolean).pop();
    if (last) return decodeURIComponent(last);
  } catch {
    // ignore
  }
  const cleaned = alt.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').trim();
  return cleaned || 'Imported image';
}

function captionFromAlt(alt: string): string | undefined {
  const cleaned = alt.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/\s+/g, ' ').trim();
  return cleaned || undefined;
}

function inlineToContent(text: string): JSONContent[] {
  const nodes: JSONContent[] = [];
  const pattern =
    /(\*\*[^*]+\*\*|\*[^*]+\*|~~[^~]+~~|`[^`]+`|\[[^\]]+\]\([^)]+\))/g;
  let last = 0;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(text))) {
    if (match.index > last) {
      nodes.push({ type: 'text', text: text.slice(last, match.index) });
    }
    const token = match[0];
    if (token.startsWith('**')) {
      nodes.push({ type: 'text', marks: [{ type: 'bold' }], text: token.slice(2, -2) });
    } else if (token.startsWith('~~')) {
      nodes.push({ type: 'text', marks: [{ type: 'strike' }], text: token.slice(2, -2) });
    } else if (token.startsWith('`')) {
      nodes.push({ type: 'text', marks: [{ type: 'code' }], text: token.slice(1, -1) });
    } else if (token.startsWith('*')) {
      nodes.push({ type: 'text', marks: [{ type: 'italic' }], text: token.slice(1, -1) });
    } else {
      const link = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(token);
      if (link && isValidHttpUrl(link[2])) {
        nodes.push({
          type: 'text',
          marks: [{ type: 'link', attrs: { href: normalizeUrl(link[2]) } }],
          text: link[1],
        });
      } else {
        nodes.push({ type: 'text', text: token });
      }
    }
    last = match.index + token.length;
  }
  if (last < text.length) nodes.push({ type: 'text', text: text.slice(last) });
  return nodes;
}

export function markdownTextToDoc(markdown: string): JSONContent {
  const lines = markdown.replace(/\r\n/g, '\n').split('\n');
  const content: JSONContent[] = [];
  let i = 0;

  const pushParagraph = (text: string) => {
    content.push({
      type: 'paragraph',
      content: text ? inlineToContent(text) : undefined,
    });
  };

  while (i < lines.length) {
    const line = lines[i];
    if (isBlank(line)) {
      i += 1;
      continue;
    }

    const heading = parseHeading(line);
    if (heading && heading.text) {
      content.push({
        type: 'heading',
        attrs: { level: Math.min(3, heading.level) },
        content: inlineToContent(heading.text),
      });
      i += 1;
      continue;
    }

    if (parseTaskItem(line)) {
      const items: JSONContent[] = [];
      while (i < lines.length) {
        const task = parseTaskItem(lines[i]);
        if (!task) break;
        items.push({
          type: 'taskItem',
          attrs: { checked: task.checked },
          content: [{ type: 'paragraph', content: task.text ? inlineToContent(task.text) : undefined }],
        });
        i += 1;
      }
      content.push({ type: 'taskList', content: items });
      continue;
    }

    if (parseBulletItem(line) !== null) {
      const items: JSONContent[] = [];
      while (i < lines.length) {
        const bullet = parseBulletItem(lines[i]);
        if (bullet === null) break;
        items.push({
          type: 'listItem',
          content: [{ type: 'paragraph', content: bullet ? inlineToContent(bullet) : undefined }],
        });
        i += 1;
      }
      content.push({ type: 'bulletList', content: items });
      continue;
    }

    if (parseOrderedItem(line) !== null) {
      const items: JSONContent[] = [];
      while (i < lines.length) {
        const item = parseOrderedItem(lines[i]);
        if (item === null) break;
        items.push({
          type: 'listItem',
          content: [{ type: 'paragraph', content: item ? inlineToContent(item) : undefined }],
        });
        i += 1;
      }
      content.push({ type: 'orderedList', content: items });
      continue;
    }

    if (/^\s*>/.test(line)) {
      const quote: string[] = [];
      while (i < lines.length && /^\s*>/.test(lines[i])) {
        quote.push(lines[i].replace(/^\s*>\s?/, ''));
        i += 1;
      }
      content.push({
        type: 'blockquote',
        content: [{ type: 'paragraph', content: inlineToContent(quote.join(' ')) }],
      });
      continue;
    }

    const para: string[] = [line.trim()];
    i += 1;
    while (i < lines.length && !isBlank(lines[i]) && !parseHeading(lines[i]) && !parseTaskItem(lines[i]) && parseBulletItem(lines[i]) === null) {
      para.push(lines[i].trim());
      i += 1;
    }
    pushParagraph(para.join(' '));
  }

  if (content.length === 0) content.push({ type: 'paragraph' });
  return { type: 'doc', content };
}

function noteCard(title: string | undefined, body: string, tall = false): MarkdownImportCard {
  const lines = body.split('\n').length;
  return {
    type: 'note',
    title,
    width: 300,
    height: Math.min(360, Math.max(tall ? 180 : 140, 88 + lines * 22)),
    content: { doc: markdownTextToDoc(body) } satisfies NoteContent,
  };
}

function headingCard(text: string, level: number): MarkdownImportCard {
  const mapped = (level <= 1 ? 1 : level === 2 ? 2 : 3) as 1 | 2 | 3;
  return {
    type: 'heading',
    width: mapped === 1 ? 520 : 440,
    height: mapped === 1 ? 112 : mapped === 2 ? 96 : 84,
    content: {
      doc: createParagraphDoc(text),
      description: createParagraphDoc(''),
      level: mapped,
      align: 'center',
      background: null,
    } satisfies HeadingContent,
  };
}

function todoCard(title: string, items: { text: string; checked: boolean }[]): MarkdownImportCard {
  return {
    type: 'todo',
    title,
    width: 280,
    height: Math.min(420, 96 + Math.max(items.length, 1) * 36),
    content: {
      items: (items.length ? items : [{ text: '', checked: false }]).map((item) => ({
        id: nanoid(6),
        text: item.text,
        checked: item.checked,
      })),
    } satisfies TodoContent,
  };
}

function linkOrEmbedCard(link: ParsedLink): MarkdownImportCard {
  const url = normalizeUrl(link.url);
  const embed = matchEmbedUrl(url);
  if (embed) {
    return {
      type: 'embed',
      title: link.text,
      width: Math.min(embed.defaultWidth, 420),
      height: Math.min(embed.defaultHeight, 420),
      content: {
        url,
        providerId: embed.providerId,
        embedUrl: embed.embedUrl,
        title: link.text,
        thumbnail: embed.thumbnail,
        aspectRatio: embed.aspectRatio,
      },
    };
  }
  return {
    type: 'link',
    width: 290,
    height: 168,
    content: {
      url,
      title: link.text,
    },
  };
}

function imageCard(alt: string, url: string): MarkdownImportCard {
  const name = imageNameFromUrl(url, alt);
  return {
    type: 'image',
    width: 300,
    height: 230,
    imageUrl: url,
    content: {
      assetId: '',
      src: url,
      name,
      mimeType: 'image/jpeg',
      size: 0,
      caption: captionFromAlt(alt),
    } satisfies ImageContent,
  };
}

/**
 * Parse a Markdown document (including Milanote-style exports) into board cards.
 * Every heading, note, checklist, link, embed, image, and table is kept so the
 * imported board lists the full source document.
 */
export function parseMarkdownImport(markdown: string, filename?: string): MarkdownImportPlan {
  const lines = markdown.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').split('\n');
  const cards: MarkdownImportCard[] = [];
  const images: MarkdownImportImage[] = [];
  let title = titleFromFilename(filename);
  let titleLocked = false;
  let i = 0;
  let lastHeading = '';

  const pushImage = (alt: string, url: string) => {
    cards.push(imageCard(alt, url));
    images.push({ url, name: imageNameFromUrl(url, alt), caption: captionFromAlt(alt) });
  };

  while (i < lines.length) {
    const raw = lines[i];
    const line = raw.trim();

    if (isBlank(raw) || isHorizontalRule(raw)) {
      i += 1;
      continue;
    }

    const heading = parseHeading(raw);
    if (heading) {
      if (!heading.text) {
        i += 1;
        continue;
      }
      if (!titleLocked && heading.level === 1) {
        title = heading.text;
        titleLocked = true;
      }
      lastHeading = heading.text;
      cards.push(headingCard(heading.text, heading.level));
      i += 1;
      continue;
    }

    const image = parseStandaloneImage(line);
    if (image) {
      pushImage(image.alt, image.url);
      i += 1;
      continue;
    }

    const standalone = parseStandaloneLink(line);
    if (standalone) {
      cards.push(linkOrEmbedCard(standalone));
      i += 1;
      continue;
    }

    if (line.startsWith('[') && findLastMarkdownTarget(line)) {
      // Broken markdown links such as [undefined](undefined) stay visible as notes.
      cards.push(noteCard(lastHeading || undefined, line));
      i += 1;
      continue;
    }

    if (parseTaskItem(raw)) {
      const items: { text: string; checked: boolean }[] = [];
      while (i < lines.length && (parseTaskItem(lines[i]) || isBlank(lines[i]))) {
        const task = parseTaskItem(lines[i]);
        if (task) items.push(task);
        else if (items.length && !isBlank(lines[i + 1] ?? '') && !parseTaskItem(lines[i + 1] ?? '')) break;
        i += 1;
      }
      cards.push(todoCard(lastHeading || 'Checklist', items));
      continue;
    }

    if (parseBulletItem(raw) !== null || parseOrderedItem(raw) !== null) {
      const block: string[] = [];
      const ordered = parseOrderedItem(raw) !== null;
      while (i < lines.length) {
        if (isBlank(lines[i])) {
          if (ordered ? parseOrderedItem(lines[i + 1] ?? '') === null : parseBulletItem(lines[i + 1] ?? '') === null) break;
          i += 1;
          continue;
        }
        if (ordered) {
          const item = parseOrderedItem(lines[i]);
          if (item === null) break;
          block.push(`${block.length + 1}. ${item}`);
        } else {
          const item = parseBulletItem(lines[i]);
          if (item === null) break;
          block.push(`- ${item}`);
        }
        i += 1;
      }
      cards.push(noteCard(lastHeading || undefined, block.join('\n') || '-', true));
      continue;
    }

    const tableRow = parseTableRow(raw);
    if (tableRow && (isTableSeparator(lines[i + 1] ?? '') || parseTableRow(lines[i + 1] ?? ''))) {
      const rows: string[][] = [];
      while (i < lines.length) {
        if (isTableSeparator(lines[i])) {
          i += 1;
          continue;
        }
        const row = parseTableRow(lines[i]);
        if (!row) break;
        rows.push(row);
        i += 1;
      }
      const columns = Math.max(...rows.map((r) => r.length), 1);
      cards.push({
        type: 'table',
        title: lastHeading || 'Table',
        width: Math.min(640, 140 * columns + 40),
        height: Math.min(360, 72 + rows.length * 42),
        content: {
          columns,
          hasHeader: true,
          cells: rows.map((row) =>
            Array.from({ length: columns }, (_, idx) => createParagraphDoc(row[idx] ?? ''))
          ),
        },
      });
      continue;
    }

    const para: string[] = [line];
    i += 1;
    while (i < lines.length) {
      const next = lines[i];
      if (
        isBlank(next) ||
        parseHeading(next) ||
        parseStandaloneImage(next.trim()) ||
        parseStandaloneLink(next.trim()) ||
        parseTaskItem(next) ||
        parseBulletItem(next) !== null ||
        parseOrderedItem(next) !== null ||
        isHorizontalRule(next)
      ) {
        break;
      }
      para.push(next.trim());
      i += 1;
    }

    const body = para.join('\n');
    if (looksLikeUrl(body) && isValidHttpUrl(body)) {
      cards.push(linkOrEmbedCard({ text: body, url: body }));
    } else {
      cards.push(noteCard(undefined, body));
    }
  }

  if (!titleLocked && cards[0]?.type === 'heading') {
    const heading = cards[0].content as HeadingContent;
    const text = heading.doc.content?.[0]?.content?.[0];
    if (text && 'text' in text && text.text) title = text.text;
  }

  if (cards.length === 0 && markdown.trim()) {
    cards.push(noteCard(title, markdown.trim(), true));
  }

  return { title, cards, images };
}

export function layoutMarkdownCards(
  boardId: string,
  plan: MarkdownImportPlan,
  startZ = 1
): Card[] {
  const START_X = 48;
  const START_Y = 40;
  const GAP_X = 28;
  const GAP_Y = 24;
  const MAX_ROW_W = 1180;
  const now = Date.now();

  let x = START_X;
  let y = START_Y;
  let rowH = 0;
  let z = startZ;
  const cards: Card[] = [];

  const place = (spec: MarkdownImportCard) => {
    if (spec.type === 'heading') {
      if (x !== START_X) {
        x = START_X;
        y += rowH + GAP_Y + 12;
        rowH = 0;
      }
      cards.push(makeCard(spec, x, y, z++));
      y += spec.height + GAP_Y;
      x = START_X;
      rowH = 0;
      return;
    }

    if (x !== START_X && x + spec.width > START_X + MAX_ROW_W) {
      x = START_X;
      y += rowH + GAP_Y;
      rowH = 0;
    }

    cards.push(makeCard(spec, x, y, z++));
    x += spec.width + GAP_X;
    rowH = Math.max(rowH, spec.height);
  };

  const makeCard = (spec: MarkdownImportCard, px: number, py: number, zIndex: number): Card => ({
    id: nanoid(12),
    boardId,
    parentColumnId: null,
    type: spec.type,
    x: px,
    y: py,
    width: spec.width,
    height: spec.height,
    zIndex,
    title: spec.title,
    content: spec.content,
    style: {},
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
  });

  for (const spec of plan.cards) place(spec);
  return cards;
}
