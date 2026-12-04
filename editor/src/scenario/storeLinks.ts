export function normalizeAppStoreUrl(input: string): string | null {
  const value = input.trim();
  const id = /^\d{6,}$/.test(value) ? value : value.match(/\bid(\d{6,})\b/)?.[1];
  return id ? `https://apps.apple.com/app/id${id}` : null;
}
export function normalizeGooglePlayUrl(input: string): string | null {
  const value = input.trim();
  let id = value;
  if (value.includes('/')) {
    try { id = new URL(value.includes('://') ? value : 'https://' + value).searchParams.get('id') ?? ''; }
    catch { return null; }
  }
  return /^[a-zA-Z][\w]*(\.[a-zA-Z][\w]*)+$/.test(id)
    ? `https://play.google.com/store/apps/details?id=${id}` : null;
}

