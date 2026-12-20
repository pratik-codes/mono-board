import type { StorageSnapshot } from '../storage/StorageAdapter';

export type ImportKind = 'json' | 'markdown';

export function detectImportKind(file: File, text: string): ImportKind {
  const name = file.name.toLowerCase();
  const type = (file.type || '').toLowerCase();
  if (name.endsWith('.json') || type.includes('json')) return 'json';
  if (name.endsWith('.md') || name.endsWith('.markdown') || type.includes('markdown')) return 'markdown';

  const trimmed = text.trim();
  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    try {
      JSON.parse(trimmed);
      return 'json';
    } catch {
      return 'markdown';
    }
  }
  return 'markdown';
}

export function parseJsonSnapshot(text: string): StorageSnapshot {
  const parsed = JSON.parse(text) as StorageSnapshot;
  if (!parsed || !Array.isArray(parsed.boards) || !Array.isArray(parsed.cards)) {
    throw new Error('JSON file is not a mono/board backup');
  }
  return {
    version: parsed.version ?? 1,
    exportedAt: parsed.exportedAt ?? Date.now(),
    rootBoardId: parsed.rootBoardId,
    boards: parsed.boards,
    cards: parsed.cards,
    connections: Array.isArray(parsed.connections) ? parsed.connections : [],
    assets: Array.isArray(parsed.assets) ? parsed.assets : [],
  };
}
