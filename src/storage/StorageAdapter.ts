import type { Asset, Board, Card, Connection } from '../types/domain';

export interface SerializedAsset {
  id: string;
  mimeType: string;
  name: string;
  size: number;
  createdAt: number;
  dataUrl: string;
}

export interface StorageSnapshot {
  version: number;
  exportedAt: number;
  rootBoardId?: string;
  boards: Board[];
  cards: Card[];
  connections: Connection[];
  assets: SerializedAsset[];
}

/**
 * Repository interface decoupling all state & UI code from the persistence backend.
 * Swap DexieStorageAdapter for a REST/Supabase/Cloud adapter without changing UI code.
 */
export interface StorageAdapter {
  init(): Promise<void>;

  // Boards
  listBoards(includeDeleted?: boolean): Promise<Board[]>;
  upsertBoards(boards: Board[]): Promise<void>;
  deleteBoardsPermanently(ids: string[]): Promise<void>;

  // Cards
  listCards(boardId?: string, includeDeleted?: boolean): Promise<Card[]>;
  upsertCards(cards: Card[]): Promise<void>;
  deleteCardsPermanently(ids: string[]): Promise<void>;

  // Connections
  listConnections(boardId?: string, includeDeleted?: boolean): Promise<Connection[]>;
  upsertConnections(connections: Connection[]): Promise<void>;
  deleteConnectionsPermanently(ids: string[]): Promise<void>;

  // Binary assets (images, uploaded files)
  getAsset(id: string): Promise<Asset | undefined>;
  listAssets(): Promise<Asset[]>;
  putAsset(asset: Asset): Promise<void>;
  deleteAssets(ids: string[]): Promise<void>;

  // Full backup & restore
  exportSnapshot(rootBoardId?: string): Promise<StorageSnapshot>;
  importSnapshot(snapshot: StorageSnapshot): Promise<void>;

  // Key-value app settings
  getSetting<T>(key: string): Promise<T | undefined>;
  setSetting<T>(key: string, value: T): Promise<void>;
}
