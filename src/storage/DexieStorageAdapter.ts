import type { Asset, Board, Card, Connection } from '../types/domain';
import { BoardlyDB, db as defaultDb } from './db';
import type { SerializedAsset, StorageAdapter, StorageSnapshot } from './StorageAdapter';

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error ?? new Error('Failed to encode asset'));
    reader.readAsDataURL(blob);
  });
}

function dataUrlToBlob(dataUrl: string, fallbackMime = 'application/octet-stream'): Blob {
  const parts = dataUrl.split(',');
  if (parts.length < 2) return new Blob([], { type: fallbackMime });
  const mimeMatch = parts[0].match(/data:([^;]+);/);
  const mime = mimeMatch?.[1] ?? fallbackMime;
  const binary = atob(parts[1]);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mime });
}

/**
 * IndexedDB implementation of StorageAdapter powered by Dexie.js.
 */
export class DexieStorageAdapter implements StorageAdapter {
  private db: BoardlyDB;

  constructor(database: BoardlyDB = defaultDb) {
    this.db = database;
  }

  async init(): Promise<void> {
    await this.db.open();
  }

  async listBoards(includeDeleted = true): Promise<Board[]> {
    const all = await this.db.boards.toArray();
    return includeDeleted ? all : all.filter((b) => b.deletedAt == null);
  }

  async upsertBoards(boards: Board[]): Promise<void> {
    if (boards.length === 0) return;
    await this.db.boards.bulkPut(boards);
  }

  async deleteBoardsPermanently(ids: string[]): Promise<void> {
    if (ids.length === 0) return;
    await this.db.boards.bulkDelete(ids);
  }

  async listCards(boardId?: string, includeDeleted = true): Promise<Card[]> {
    const rows = boardId
      ? await this.db.cards.where('boardId').equals(boardId).toArray()
      : await this.db.cards.toArray();
    return includeDeleted ? rows : rows.filter((c) => c.deletedAt == null);
  }

  async upsertCards(cards: Card[]): Promise<void> {
    if (cards.length === 0) return;
    await this.db.cards.bulkPut(cards);
  }

  async deleteCardsPermanently(ids: string[]): Promise<void> {
    if (ids.length === 0) return;
    await this.db.cards.bulkDelete(ids);
  }

  async listConnections(boardId?: string, includeDeleted = true): Promise<Connection[]> {
    const rows = boardId
      ? await this.db.connections.where('boardId').equals(boardId).toArray()
      : await this.db.connections.toArray();
    return includeDeleted ? rows : rows.filter((c) => c.deletedAt == null);
  }

  async upsertConnections(connections: Connection[]): Promise<void> {
    if (connections.length === 0) return;
    await this.db.connections.bulkPut(connections);
  }

  async deleteConnectionsPermanently(ids: string[]): Promise<void> {
    if (ids.length === 0) return;
    await this.db.connections.bulkDelete(ids);
  }

  async getAsset(id: string): Promise<Asset | undefined> {
    return this.db.assets.get(id);
  }

  async listAssets(): Promise<Asset[]> {
    return this.db.assets.toArray();
  }

  async putAsset(asset: Asset): Promise<void> {
    await this.db.assets.put(asset);
  }

  async deleteAssets(ids: string[]): Promise<void> {
    if (ids.length === 0) return;
    await this.db.assets.bulkDelete(ids);
  }

  async exportSnapshot(rootBoardId?: string): Promise<StorageSnapshot> {
    const allBoards = await this.listBoards(true);
    const allCards = await this.listCards(undefined, true);
    const allConnections = await this.listConnections(undefined, true);

    let boards = allBoards;
    let cards = allCards;
    let connections = allConnections;

    if (rootBoardId) {
      // Collect subtree starting at rootBoardId
      const boardIds = new Set<string>([rootBoardId]);
      let added = true;
      while (added) {
        added = false;
        for (const b of allBoards) {
          if (b.parentBoardId && boardIds.has(b.parentBoardId) && !boardIds.has(b.id)) {
            boardIds.add(b.id);
            added = true;
          }
        }
      }
      boards = allBoards.filter((b) => boardIds.has(b.id));
      cards = allCards.filter((c) => boardIds.has(c.boardId));
      connections = allConnections.filter((c) => boardIds.has(c.boardId));
    }

    const assetIds = new Set<string>();
    for (const card of cards) {
      if ((card.type === 'image' || card.type === 'file') && 'assetId' in card.content) {
        assetIds.add(card.content.assetId);
      }
    }

    const assets: SerializedAsset[] = [];
    for (const id of assetIds) {
      const asset = await this.getAsset(id);
      if (asset) {
        const dataUrl = await blobToDataUrl(asset.blob);
        assets.push({
          id: asset.id,
          mimeType: asset.mimeType,
          name: asset.name,
          size: asset.size,
          createdAt: asset.createdAt,
          dataUrl,
        });
      }
    }

    return {
      version: 1,
      exportedAt: Date.now(),
      rootBoardId,
      boards,
      cards,
      connections,
      assets,
    };
  }

  async importSnapshot(snapshot: StorageSnapshot): Promise<void> {
    const assets: Asset[] = (snapshot.assets ?? []).map((a) => ({
      id: a.id,
      name: a.name,
      mimeType: a.mimeType,
      size: a.size,
      createdAt: a.createdAt,
      blob: dataUrlToBlob(a.dataUrl, a.mimeType),
    }));

    await this.db.transaction(
      'rw',
      [this.db.boards, this.db.cards, this.db.connections, this.db.assets],
      async () => {
        if (snapshot.boards.length) await this.db.boards.bulkPut(snapshot.boards);
        if (snapshot.cards.length) await this.db.cards.bulkPut(snapshot.cards);
        if (snapshot.connections.length) await this.db.connections.bulkPut(snapshot.connections);
        if (assets.length) await this.db.assets.bulkPut(assets);
      }
    );
  }

  async getSetting<T>(key: string): Promise<T | undefined> {
    const row = await this.db.settings.get(key);
    return row?.value as T | undefined;
  }

  async setSetting<T>(key: string, value: T): Promise<void> {
    await this.db.settings.put({ key, value });
  }
}

export const storageAdapter: StorageAdapter = new DexieStorageAdapter();
