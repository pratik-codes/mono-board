import { isDatabaseMode } from '../config/features';
import { DexieStorageAdapter } from './DexieStorageAdapter';
import { RemoteStorageAdapter } from './RemoteStorageAdapter';
import type { StorageAdapter } from './StorageAdapter';

export const storageAdapter: StorageAdapter = isDatabaseMode()
  ? new RemoteStorageAdapter()
  : new DexieStorageAdapter();

export { DexieStorageAdapter } from './DexieStorageAdapter';
export type { StorageAdapter, StorageSnapshot } from './StorageAdapter';
