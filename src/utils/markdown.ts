import type { JSONContent } from '@tiptap/react';
import type {
  Board,
  Card,
  CommentContent,
  DividerContent,
  EmbedContent,
  HeadingContent,
  StyleCardContent,
  ImageContent,
  LinkContent,
  LocationContent,
  NoteContent,
  SwatchContent,
  TableContent,
  TodoContent,
} from '../types/domain';

/**
 * Extracts plain text from a TipTap JSON document for search indexing & previews.
 */
export function tiptapToPlainText(node?: JSONContent | null): string {
  if (!node) return '';
  if (node.text) return node.text;
  if (!node.content) return '';
  return node.content
    .map((child) => tiptapToPlainText(child))
    .join(node.type === 'paragraph' || node.type === 'heading' ? '\n' : ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/**
 * Serializes a TipTap JSONContent node tree into clean Markdown.
 */
export function tiptapToMarkdown(node?: JSONContent | null): string {
  if (!node) return '';
  if (node.type === 'text') {
    let text = node.text ?? '';
    for (const mark of node.marks ?? []) {
      switch (mark.type) {
        case 'bold':
          text = `**${text}**`;
          break;
        case 'italic':
          text = `*${text}*`;
          break;
        case 'strike':
          text = `~~${text}~~`;
          break;
        case 'code':
          text = `\`${text}\``;
          break;
        case 'link':
          text = `[${text}](${mark.attrs?.href ?? ''})`;
          break;
        default:
          break;
      }
    }
    return text;
  }

  const children = (node.content ?? []).map((c) => tiptapToMarkdown(c));

  switch (node.type) {
    case 'doc':
      return children.join('\n\n').trim();
    case 'paragraph':
      return children.join('');
    case 'heading': {
      const level = Math.min(6, Math.max(1, Number(node.attrs?.level ?? 1)));
      return `${'#'.repeat(level)} ${children.join('')}`;
    }
    case 'bulletList':
      return (node.content ?? []).map((li) => `- ${tiptapToMarkdown(li)}`).join('\n');
    case 'orderedList':
      return (node.content ?? []).map((li, i) => `${i + 1}. ${tiptapToMarkdown(li)}`).join('\n');
    case 'taskList':
      return (node.content ?? [])
        .map((ti) => `- [${ti.attrs?.checked ? 'x' : ' '}] ${tiptapToMarkdown(ti)}`)
        .join('\n');
    case 'listItem':
    case 'taskItem':
      return children.join(' ').trim();
    case 'blockquote':
      return children
        .join('\n')
        .split('\n')
        .map((line) => `> ${line}`)
        .join('\n');
    case 'codeBlock': {
      const lang = node.attrs?.language ?? '';
      return `\`\`\`${lang}\n${children.join('')}\n\`\`\``;
    }
    case 'horizontalRule':
      return '---';
    case 'hardBreak':
      return '\n';
    case 'image':
      return `![${node.attrs?.alt ?? ''}](${node.attrs?.src ?? ''})`;
    default:
      return children.join('');
  }
}

export function cardToSearchText(card: Card): string {
  const parts: string[] = [];
  if (card.title) parts.push(card.title);
  switch (card.type) {
    case 'note':
      parts.push(tiptapToPlainText((card.content as NoteContent).doc));
      break;
    case 'comment':
      parts.push(tiptapToPlainText((card.content as CommentContent).doc));
      break;
    case 'heading':
      parts.push(tiptapToPlainText((card.content as HeadingContent).doc));
      if ((card.content as HeadingContent).description) {
        parts.push(tiptapToPlainText((card.content as HeadingContent).description!));
      }
      break;
    case 'card':
      parts.push(tiptapToPlainText((card.content as StyleCardContent).doc));
      break;
    case 'todo':
      for (const item of (card.content as TodoContent).items) parts.push(item.text);
      break;
    case 'link': {
      const c = card.content as LinkContent;
      parts.push(c.url, c.title ?? '', c.description ?? '', c.siteName ?? '');
      break;
    }
    case 'embed': {
      const c = card.content as EmbedContent;
      parts.push(c.url, c.title ?? '', c.description ?? '', c.providerId);
      break;
    }
    case 'table': {
      const c = card.content as TableContent;
      for (const row of c.cells) for (const cell of row) parts.push(tiptapToPlainText(cell));
      break;
    }
    case 'image':
      parts.push((card.content as ImageContent).name, (card.content as ImageContent).caption ?? '');
      break;
    case 'file':
      parts.push((card.content as { name: string }).name);
      break;
    case 'swatch':
      parts.push((card.content as SwatchContent).hex, (card.content as SwatchContent).label ?? '');
      break;
    case 'location':
      parts.push((card.content as LocationContent).label, (card.content as LocationContent).address ?? '');
      break;
    default:
      break;
  }
  return parts.join(' ').toLowerCase();
}

export function boardToMarkdown(
  board: Board,
  cards: Card[],
  allBoards: Record<string, Board>,
  depth = 1
): string {
  const heading = '#'.repeat(Math.min(6, depth));
  const lines: string[] = [`${heading} ${board.title}`];

  if (board.description) {
    const desc = tiptapToMarkdown(board.description);
    if (desc) lines.push(desc);
  }

  const boardCards = cards
    .filter((c) => c.boardId === board.id && c.deletedAt == null && !c.parentColumnId)
    .sort((a, b) => a.y - b.y || a.x - b.x);

  for (const card of boardCards) {
    const md = cardToMarkdown(card, cards, allBoards, depth + 1);
    if (md) lines.push(md);
  }

  return lines.join('\n\n');
}

function cardToMarkdown(
  card: Card,
  allCards: Card[],
  allBoards: Record<string, Board>,
  depth: number
): string {
  const h = '#'.repeat(Math.min(6, depth));
  switch (card.type) {
    case 'note': {
      const body = tiptapToMarkdown((card.content as NoteContent).doc);
      return card.title ? `${h} ${card.title}\n\n${body}` : body;
    }
    case 'heading': {
      const c = card.content as HeadingContent;
      const title = `${'#'.repeat(Math.min(6, c.level + 1))} ${tiptapToPlainText(c.doc)}`;
      const desc = c.description ? tiptapToMarkdown(c.description) : '';
      return desc ? `${title}\n\n${desc}` : title;
    }
    case 'card': {
      const body = tiptapToMarkdown((card.content as StyleCardContent).doc);
      return card.title ? `**${card.title}**\n\n${body}` : body;
    }
    case 'todo': {
      const c = card.content as TodoContent;
      const items = c.items.map((i) => `- [${i.checked ? 'x' : ' '}] ${i.text}`).join('\n');
      return card.title ? `${h} ${card.title}\n\n${items}` : items;
    }
    case 'link': {
      const c = card.content as LinkContent;
      const title = c.title || c.url;
      return `[${title}](${c.url})${c.description ? `\n\n> ${c.description}` : ''}`;
    }
    case 'embed': {
      const c = card.content as EmbedContent;
      return `[${c.title || c.providerId}](${c.url})`;
    }
    case 'comment': {
      const body = tiptapToMarkdown((card.content as CommentContent).doc);
      return `> **Comment:** ${body}`;
    }
    case 'table': {
      const c = card.content as TableContent;
      if (c.cells.length === 0) return '';
      const rows = c.cells.map((row) =>
        `| ${row.map((cell) => tiptapToPlainText(cell).replace(/\n/g, ' ')).join(' | ')} |`
      );
      if (rows.length > 0) {
        const sep = `| ${Array(c.columns).fill('---').join(' | ')} |`;
        rows.splice(1, 0, sep);
      }
      return (card.title ? `${h} ${card.title}\n\n` : '') + rows.join('\n');
    }
    case 'column': {
      const children = allCards
        .filter((c) => c.parentColumnId === card.id && c.deletedAt == null)
        .sort((a, b) => (a.columnOrder ?? 0) - (b.columnOrder ?? 0));
      const parts = [`${h} ${card.title || 'Column'}`];
      for (const child of children) {
        parts.push(cardToMarkdown(child, allCards, allBoards, depth + 1));
      }
      return parts.join('\n\n');
    }
    case 'board': {
      const targetId = (card.content as { targetBoardId: string }).targetBoardId;
      const target = allBoards[targetId];
      if (!target || target.deletedAt != null) return '';
      return boardToMarkdown(target, allCards, allBoards, depth);
    }
    case 'swatch': {
      const c = card.content as SwatchContent;
      return `- Color swatch: \`${c.hex}\`${c.label ? ` — ${c.label}` : ''}`;
    }
    case 'divider':
      return (card.content as DividerContent).orientation === 'horizontal' ? '---' : '';
    case 'location': {
      const c = card.content as LocationContent;
      return `[📍 ${c.label}](${c.url})`;
    }
    case 'image': {
      const c = card.content as ImageContent;
      if (c.src) return `![${c.caption || c.name}](${c.src})`;
      return `*[Image: ${c.name}]*${c.caption ? ` — ${c.caption}` : ''}`;
    }
    case 'file': {
      const c = card.content as { name: string };
      return `*[File: ${c.name}]*`;
    }
    case 'drawing':
      return `*[Drawing]*`;
    default:
      return '';
  }
}
