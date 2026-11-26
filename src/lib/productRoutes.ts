export const productDetailPath = (handle: string) => `/user-portal/boutique/${encodeURIComponent(handle)}`;

export function productHandleFromPath(path: string): string | null {
  const match = /^\/user-portal\/boutique\/([^/]+)\/?$/.exec(path);
  if (!match) return null;
  try {
    return decodeURIComponent(match[1]);
  } catch {
    return null;
  }
}
