import type { AssetId } from '../scenario/types';

// Kept outside undo history so restoring metadata also restores access to its bytes.
export const blobs = new Map<AssetId, Blob>();
