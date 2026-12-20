import Dexie, { type Table } from 'dexie';
import type { Asset, Board, Card, Connection } from '../types/domain';

export interface SettingRow {
  key: string;
  value: unknown;
}

/**
 * Dexie.js database schema for local-first IndexedDB storage.
 */
export class BoardlyDB extends Dexie {
  boards!: Table<Board, string>;
  cards!: Table<Card, string>;
  connections!: Table<Connection, string>;
  assets!: Table<Asset, string>;
  settings!: Table<SettingRow, string>;

  constructor(name = 'boardly-db') {
    super(name);
    this.version(1).stores({
      boards: 'id, parentBoardId, deletedAt, updatedAt',
      cards: 'id, boardId, parentColumnId, type, deletedAt, updatedAt',
      connections: 'id, boardId, deletedAt, updatedAt',
      assets: 'id, mimeType, createdAt',
      settings: 'key',
    });
  }
}

export const db = new BoardlyDB();
