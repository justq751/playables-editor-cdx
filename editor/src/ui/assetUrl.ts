import { useEffect, useState } from 'react';
import { blobs } from '../project/blobs';
export function useAssetUrl(id: string | null | undefined) {
  const blob = id ? blobs.get(id) : undefined;
  const [url, setUrl] = useState<string>();
  useEffect(() => {
    if (!blob) { setUrl(undefined); return; }
    const url = URL.createObjectURL(blob);
    setUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [blob]);
  return url;
}
