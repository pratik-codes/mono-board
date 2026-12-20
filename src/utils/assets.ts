import { nanoid } from 'nanoid';
import { storageAdapter } from '../storage/DexieStorageAdapter';
import type { Asset } from '../types/domain';

const objectUrlCache = new Map<string, string>();
const inflight = new Map<string, Promise<string | null>>();

export async function saveFileAsAsset(file: File): Promise<Asset> {
  const asset: Asset = {
    id: nanoid(12),
    blob: file,
    mimeType: file.type || 'application/octet-stream',
    name: file.name || 'untitled',
    size: file.size,
    createdAt: Date.now(),
  };
  await storageAdapter.putAsset(asset);
  const url = URL.createObjectURL(asset.blob);
  objectUrlCache.set(asset.id, url);
  return asset;
}

export async function getAssetObjectUrl(assetId: string): Promise<string | null> {
  if (!assetId) return null;
  const cached = objectUrlCache.get(assetId);
  if (cached) return cached;

  const existing = inflight.get(assetId);
  if (existing) return existing;

  const promise = (async () => {
    try {
      const asset = await storageAdapter.getAsset(assetId);
      if (!asset) return null;
      const url = URL.createObjectURL(asset.blob);
      objectUrlCache.set(assetId, url);
      return url;
    } catch {
      return null;
    } finally {
      inflight.delete(assetId);
    }
  })();

  inflight.set(assetId, promise);
  return promise;
}

export function revokeAssetUrl(assetId: string) {
  const url = objectUrlCache.get(assetId);
  if (url) {
    URL.revokeObjectURL(url);
    objectUrlCache.delete(assetId);
  }
}

export function getImageDimensions(file: File): Promise<{ width: number; height: number } | null> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      resolve({ width: img.naturalWidth, height: img.naturalHeight });
      URL.revokeObjectURL(url);
    };
    img.onerror = () => {
      resolve(null);
      URL.revokeObjectURL(url);
    };
    img.src = url;
  });
}
