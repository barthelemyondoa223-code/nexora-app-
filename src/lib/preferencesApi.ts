export interface NotificationPreferences {
  likes: boolean;
  comments: boolean;
  follows: boolean;
  messages: boolean;
}

async function request<T>(init?: RequestInit): Promise<T> {
  const response = await fetch('/api/preferences', {
    ...init,
    credentials: 'same-origin',
    headers: {
      Accept: 'application/json',
      ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
      ...init?.headers,
    },
  });
  const payload = await response.json().catch(() => null) as ({ error?: string } & T) | null;
  if (!response.ok) throw new Error(payload?.error || 'Les préférences ne peuvent pas être enregistrées.');
  return payload as T;
}

export async function getNotificationPreferences() {
  return request<{ preferences: NotificationPreferences }>();
}

export async function updateNotificationPreferences(update: Partial<NotificationPreferences>) {
  return request<{ preferences: NotificationPreferences }>({
    method: 'PATCH',
    body: JSON.stringify(update),
  });
}
