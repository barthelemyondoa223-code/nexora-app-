export interface VideoProductRef {
  id: string;
  source: 'local' | 'shopify';
  name: string;
  price: number;
  currency: string;
  image: string;
  shopName: string;
}

export interface CreatorVideo {
  id: string;
  owner_id: string;
  title: string;
  caption: string;
  media_url: string;
  poster_url: string | null;
  featured: boolean;
  is_reel: boolean;
  post_id: string | null;
  created_at: string;
  updated_at: string;
  author_name?: string;
  username?: string;
  effective_featured?: boolean;
  product?: VideoProductRef | null;
}

export interface CreatorVideosMine {
  videos: CreatorVideo[];
  canFeature: boolean;
  canSimulate: boolean;
  localSimulationAvailable: boolean;
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, {
    ...init,
    credentials: 'same-origin',
    headers: {
      Accept: 'application/json',
      ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
      ...init?.headers,
    },
  });
  if (response.status === 204) return undefined as T;
  const payload = await response.json().catch(() => null) as ({ error?: string } & T) | null;
  if (!response.ok) throw new Error(payload?.error || 'Le service vidéo est momentanément indisponible.');
  return payload as T;
}

export function getMyCreatorVideos() {
  return request<CreatorVideosMine>('/api/creator-videos/mine');
}

export function getCreatorVideoCatalog() {
  return request<{ videos: CreatorVideo[] }>('/api/creator-videos/catalog');
}

export function getVideoProductOptions(source: 'local' | 'shopify') {
  return request<{ products: VideoProductRef[] }>(`/api/creator-videos/product-options?source=${source}`);
}

export function setCreatorVideoProduct(id: string, source: 'local' | 'shopify', productId: string) {
  return request<{ product: VideoProductRef }>(`/api/creator-videos/${encodeURIComponent(id)}/product`, {
    method: 'PUT', body: JSON.stringify({ source, productId }),
  });
}

export function removeCreatorVideoProduct(id: string) {
  return request<void>(`/api/creator-videos/${encodeURIComponent(id)}/product`, { method: 'DELETE' });
}

export interface CreatorVideoInput {
  title: string;
  caption: string;
  mediaUrl: string;
  posterUrl: string | null;
  featured: boolean;
  isReel: boolean;
}

export function createCreatorVideo(input: CreatorVideoInput) {
  return request<{ video: CreatorVideo }>('/api/creator-videos', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export function updateCreatorVideo(id: string, input: CreatorVideoInput) {
  return request<{ video: CreatorVideo }>(`/api/creator-videos/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body: JSON.stringify(input),
  });
}

export function publishCreatorVideo(id: string) {
  return request<{ video: CreatorVideo }>(`/api/creator-videos/${encodeURIComponent(id)}/publish`, {
    method: 'POST',
  });
}

export function deleteCreatorVideo(id: string) {
  return request<void>(`/api/creator-videos/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

export function simulateCreatorVideoMission(id: string, input: { agentId: 'creator' | 'executive'; requireApproval: boolean }) {
  return request<{ mission: { id: string; status: string; execution_mode: 'local_test' }; approval?: object }>(
    `/api/creator-videos/${encodeURIComponent(id)}/simulate`,
    { method: 'POST', body: JSON.stringify(input) },
  );
}
