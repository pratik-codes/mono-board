import { DexieStorageAdapter } from './DexieStorageAdapter';
import type { StorageAdapter } from './StorageAdapter';

/**
 * One-time copy of the local IndexedDB workspace into the signed-in remote account
 * when the remote workspace is still empty.
 */
export async function migrateLocalDataIfRemoteEmpty(remote: StorageAdapter): Promise<boolean> {
  const remoteBoards = await remote.listBoards(true);
  if (remoteBoards.length > 0) return false;

  const local = new DexieStorageAdapter();
  await local.init();
  const [boards, cards, connections, assets, settings, lastBoardId] = await Promise.all([
    local.listBoards(true),
    local.listCards(undefined, true),
    local.listConnections(undefined, true),
    local.listAssets(),
    local.getSetting('settings'),
    local.getSetting('lastBoardId'),
  ]);

  if (boards.length === 0 && cards.length === 0 && connections.length === 0) {
    return false;
  }

  if (boards.length) await remote.upsertBoards(boards);
  if (cards.length) await remote.upsertCards(cards);
  if (connections.length) await remote.upsertConnections(connections);
  for (const asset of assets) {
    try {
      await remote.putAsset(asset);
    } catch (err) {
      console.error('mono/board asset migration failed:', asset.id, err);
    }
  }
  if (settings !== undefined) await remote.setSetting('settings', settings);
  if (lastBoardId !== undefined) await remote.setSetting('lastBoardId', lastBoardId);
  return true;
}
