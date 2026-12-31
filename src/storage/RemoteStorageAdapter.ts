import type { Asset, Board, Card, Connection } from '../types/domain';
import { apiFetch } from '../auth/api';
import { blobToDataUrl, dataUrlToBlob } from './codec';
import type { SerializedAsset, StorageAdapter, StorageSnapshot } from './StorageAdapter';

interface SerializedRemoteAsset {
  id: string;
  mimeType: string;
  name: string;
  size: number;
  createdAt: number;
  dataUrl: string;
}

function toAsset(row: SerializedRemoteAsset): Asset {
  return {
    id: row.id,
    mimeType: row.mimeType,
    name: row.name,
    size: row.size,
    createdAt: row.createdAt,
    blob: dataUrlToBlob(row.dataUrl, row.mimeType),
  };
}

/**
 * Remote StorageAdapter that talks to the authenticated /api backend.
 * Used only when VITE_USE_DATABASE is true.
 */
export class RemoteStorageAdapter implements StorageAdapter {
  async init(): Promise<void> {
    await apiFetch('/auth/me');
  }

  async listBoards(includeDeleted = true): Promise<Board[]> {
    const data = await apiFetch<{ items: Board[] }>('/boards');
    return includeDeleted ? data.items : data.items.filter((b) => b.deletedAt == null);
  }

  async upsertBoards(boards: Board[]): Promise<void> {
    if (boards.length === 0) return;
    await apiFetch('/boards', { method: 'PUT', body: JSON.stringify({ items: boards }) });
  }

  async deleteBoardsPermanently(ids: string[]): Promise<void> {
    if (ids.length === 0) return;
    await apiFetch('/boards', { method: 'DELETE', body: JSON.stringify({ ids }) });
  }

  async listCards(boardId?: string, includeDeleted = true): Promise<Card[]> {
    const query = boardId ? `?boardId=${encodeURIComponent(boardId)}` : '';
    const data = await apiFetch<{ items: Card[] }>(`/cards${query}`);
    return includeDeleted ? data.items : data.items.filter((c) => c.deletedAt == null);
  }

  async upsertCards(cards: Card[]): Promise<void> {
    if (cards.length === 0) return;
    await apiFetch('/cards', { method: 'PUT', body: JSON.stringify({ items: cards }) });
  }

  async deleteCardsPermanently(ids: string[]): Promise<void> {
    if (ids.length === 0) return;
    await apiFetch('/cards', { method: 'DELETE', body: JSON.stringify({ ids }) });
  }

  async listConnections(boardId?: string, includeDeleted = true): Promise<Connection[]> {
    const query = boardId ? `?boardId=${encodeURIComponent(boardId)}` : '';
    const data = await apiFetch<{ items: Connection[] }>(`/connections${query}`);
    return includeDeleted ? data.items : data.items.filter((c) => c.deletedAt == null);
  }

  async upsertConnections(connections: Connection[]): Promise<void> {
    if (connections.length === 0) return;
    await apiFetch('/connections', { method: 'PUT', body: JSON.stringify({ items: connections }) });
  }

  async deleteConnectionsPermanently(ids: string[]): Promise<void> {
    if (ids.length === 0) return;
    await apiFetch('/connections', { method: 'DELETE', body: JSON.stringify({ ids }) });
  }

  async getAsset(id: string): Promise<Asset | undefined> {
    try {
      const row = await apiFetch<SerializedRemoteAsset>(`/assets/${encodeURIComponent(id)}`);
      return toAsset(row);
    } catch {
      return undefined;
    }
  }

  async listAssets(): Promise<Asset[]> {
    const data = await apiFetch<{ items: SerializedRemoteAsset[] }>('/assets');
    return data.items.map(toAsset);
  }

  async putAsset(asset: Asset): Promise<void> {
    const dataUrl = await blobToDataUrl(asset.blob);
    await apiFetch(`/assets/${encodeURIComponent(asset.id)}`, {
      method: 'PUT',
      body: JSON.stringify({
        mimeType: asset.mimeType,
        name: asset.name,
        size: asset.size,
        createdAt: asset.createdAt,
        dataUrl,
      }),
    });
  }

  async deleteAssets(ids: string[]): Promise<void> {
    if (ids.length === 0) return;
    await apiFetch('/assets', { method: 'DELETE', body: JSON.stringify({ ids }) });
  }

  async exportSnapshot(rootBoardId?: string): Promise<StorageSnapshot> {
    const allBoards = await this.listBoards(true);
    const allCards = await this.listCards(undefined, true);
    const allConnections = await this.listConnections(undefined, true);

    let boards = allBoards;
    let cards = allCards;
    let connections = allConnections;

    if (rootBoardId) {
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
        assets.push({
          id: asset.id,
          mimeType: asset.mimeType,
          name: asset.name,
          size: asset.size,
          createdAt: asset.createdAt,
          dataUrl: await blobToDataUrl(asset.blob),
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
    if (snapshot.boards.length) await this.upsertBoards(snapshot.boards);
    if (snapshot.cards.length) await this.upsertCards(snapshot.cards);
    if (snapshot.connections.length) await this.upsertConnections(snapshot.connections);
    for (const asset of snapshot.assets ?? []) {
      await this.putAsset({
        id: asset.id,
        name: asset.name,
        mimeType: asset.mimeType,
        size: asset.size,
        createdAt: asset.createdAt,
        blob: dataUrlToBlob(asset.dataUrl, asset.mimeType),
      });
    }
  }

  async getSetting<T>(key: string): Promise<T | undefined> {
    const data = await apiFetch<{ value: T | null }>(`/settings/${encodeURIComponent(key)}`);
    return data.value == null ? undefined : data.value;
  }

  async setSetting<T>(key: string, value: T): Promise<void> {
    await apiFetch(`/settings/${encodeURIComponent(key)}`, {
      method: 'PUT',
      body: JSON.stringify({ value }),
    });
  }
}
