export interface AdminCounts {
  users: number;
  sellers: number;
  posts: number;
  comments: number;
  messages: number;
  follows: number;
}

export interface AdminUser {
  id: string;
  username: string | null;
  displayName: string;
  avatar: string;
  countryCode: string | null;
  role: string;
  createdAt: string;
}

async function request<T>(path: string): Promise<T> {
  const response = await fetch(`/api/admin${path}`, {
    credentials: 'same-origin',
    headers: { Accept: 'application/json' },
  });
  const payload = await response.json().catch(() => null) as ({ error?: string } & T) | null;
  if (!response.ok) throw new Error(payload?.error || 'Les données d’administration sont indisponibles.');
  return payload as T;
}

export function getAdminOverview() {
  return request<{ counts: AdminCounts; capabilities: Record<string, boolean> }>('/overview');
}

export function getAdminUsers(query = '') {
  const params = new URLSearchParams();
  if (query.trim()) params.set('q', query.trim());
  return request<{ users: AdminUser[] }>(`/users${params.size ? `?${params.toString()}` : ''}`);
}
