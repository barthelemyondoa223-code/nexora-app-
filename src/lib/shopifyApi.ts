import type { Product } from '@/types';

export interface ShopifyCatalog {
  connectionStatus: 'connected' | 'unavailable';
  connectionMessage?: string;
  store: { name: string; storefrontUrl: string };
  products: Product[];
}

export interface ShopifySellerOrder {
  id: string;
  name: string;
  createdAt: string;
  financialStatus: string;
  fulfillmentStatus: string;
  total: number;
  currency: string;
  items: Array<{ title: string; quantity: number }>;
}

export interface ShopifySellerProduct {
  id: string;
  title: string;
  handle: string;
  status: string;
  totalInventory: number;
  imageUrl: string;
  variants: Array<{ id: string; title: string; price: string; inventoryQuantity: number; availableForSale: boolean }>;
}

export interface ShopifySellerDashboard {
  shopName: string;
  adminProductsUrl: string;
  adminOrdersUrl: string;
  products: ShopifySellerProduct[];
  orders: ShopifySellerOrder[];
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`/api/shopify${path}`, {
    ...init,
    credentials: 'same-origin',
    headers: {
      Accept: 'application/json',
      ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
      ...init?.headers,
    },
  });
  const payload = await response.json().catch(() => null) as ({ error?: string } & T) | null;
  if (!response.ok) throw new Error(payload?.error || 'Le service Shopify est momentanément indisponible.');
  return payload as T;
}

export function getShopifyCatalog() {
  return request<ShopifyCatalog>('/products');
}

export function getShopifyProduct(handle: string) {
  return request<{ store: ShopifyCatalog['store']; product: Product }>(`/product?handle=${encodeURIComponent(handle)}`);
}

export function createShopifyCheckout(lines: Array<{ variantId: string; quantity: number }>) {
  return request<{ checkoutUrl: string }>('/checkout', {
    method: 'POST',
    body: JSON.stringify({ lines }),
  });
}

export function getShopifySellerDashboard() {
  return request<ShopifySellerDashboard>('/seller/dashboard');
}
