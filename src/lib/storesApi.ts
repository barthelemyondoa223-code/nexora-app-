export interface SellerStore { id: string; owner_id: string; name: string; description: string }
export interface SellerProduct {
  id: string; store_id: string; name: string; description: string; price_cents: number;
  stock: number; image_url: string | null; published: boolean; store_name?: string; owner_id?: string;
}
export interface ProductInput { name: string; description: string; priceCents: number; stock: number; imageUrl: string; published: boolean }

export async function storeRequest<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  const response = await fetch(`/api/stores${path}`, {
    method, credentials: 'same-origin', headers: { Accept: 'application/json', ...(body ? { 'Content-Type': 'application/json' } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  if (response.status === 204) return undefined as T;
  const payload = await response.json().catch(() => null);
  if (!response.ok) throw new Error(payload?.error || 'Votre boutique ne peut pas être chargée.');
  return payload as T;
}
