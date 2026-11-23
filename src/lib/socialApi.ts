import type { Comment, NotificationItem, User, VideoPost, Conversation, Message } from '@/types';

export interface SocialPost extends VideoPost {
  mediaType: 'text' | 'image' | 'video';
  mediaUrl: string | null;
  createdAt: string;
  isFollowing: boolean;
  commentsCount: number;
}

export interface SocialUser extends User {
  isFollowing: boolean;
  postsCount?: number;
}

export interface SocialMessage extends Message {
  username?: string;
}

export interface SocialNotification extends NotificationItem {
  postId?: string;
  conversationId?: string;
}
async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`/api/social${path}`, {
    ...init,
    credentials: 'same-origin',
    headers: {
      Accept: 'application/json',
      ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
      ...init?.headers,
    },
  });
  if (response.status === 204) return undefined as T;
  const payload = await response.json().catch(() => null) as { error?: string } & T | null;
  if (!response.ok) throw new Error(payload?.error || 'Le service social est momentanément indisponible.');
  return payload as T;
}

export function getPosts(options: { mine?: boolean; authorId?: string; query?: string; saved?: boolean; liked?: boolean; postId?: string; mediaType?: 'text' | 'image' | 'video' } = {}) {
  const params = new URLSearchParams();
  if (options.mine) params.set('mine', 'true');
  if (options.authorId) params.set('authorId', options.authorId);
  if (options.saved) params.set('saved', 'true');
  if (options.liked) params.set('liked', 'true');
  if (options.query?.trim()) params.set('q', options.query.trim());
  if (options.postId) params.set('postId', options.postId);
  if (options.mediaType) params.set('mediaType', options.mediaType);
  const suffix = params.size ? `?${params.toString()}` : '';
  return request<{ posts: SocialPost[] }>(`/posts${suffix}`);
}

export function recordPostShare(postId: string) {
  return request<{ shares: number }>(`/posts/${encodeURIComponent(postId)}/share`, { method: 'POST' });
}

export function createPost(input: {
  caption: string;
  type: 'text' | 'image' | 'video';
  mediaUrl?: string;
  hashtags: string[];
  category?: string;
  location?: string;
  music?: string;
}) {
  return request<{ id: string; createdAt: string }>('/posts', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export function addComment(postId: string, content: string) {
  return request<{ comment: Comment }>('/posts/' + encodeURIComponent(postId) + '/comments', {
    method: 'POST',
    body: JSON.stringify({ content }),
  });
}

export function setPostLike(postId: string, liked: boolean) {
  return request<{ liked: boolean; count: number }>(`/posts/${encodeURIComponent(postId)}/like`, {
    method: 'PUT',
    body: JSON.stringify({ liked }),
  });
}

export function setPostSave(postId: string, saved: boolean) {
  return request<{ saved: boolean; count: number }>(`/posts/${encodeURIComponent(postId)}/save`, {
    method: 'PUT',
    body: JSON.stringify({ saved }),
  });
}

export function getSocialUsers(query = '') {
  const suffix = query.trim() ? `?q=${encodeURIComponent(query.trim())}` : '';
  return request<{ users: SocialUser[] }>(`/users${suffix}`);
}

export function getSocialUser(userId: string) {
  return request<{ user: SocialUser }>(`/users/${encodeURIComponent(userId)}`);
}

export function setUserFollow(userId: string, following: boolean) {
  return request<{ following: boolean }>(`/users/${encodeURIComponent(userId)}/follow`, {
    method: 'PUT',
    body: JSON.stringify({ following }),
  });
}

export function getConversations() {
  return request<{ conversations: Conversation[] }>('/conversations');
}

export function openConversation(userId: string) {
  return request<{ id: string }>('/conversations', {
    method: 'POST',
    body: JSON.stringify({ userId }),
  });
}

export function getMessages(conversationId: string) {
  return request<{ messages: SocialMessage[] }>(`/conversations/${encodeURIComponent(conversationId)}/messages`);
}

export function sendMessage(conversationId: string, content: string) {
  return request<{ message: SocialMessage }>(`/conversations/${encodeURIComponent(conversationId)}/messages`, {
    method: 'POST',
    body: JSON.stringify({ content }),
  });
}

export function getNotifications() {
  return request<{ notifications: SocialNotification[] }>('/notifications');
}

export function markNotificationRead(notificationId: string) {
  return request<void>(`/notifications/${encodeURIComponent(notificationId)}/read`, { method: 'PUT' });
}

export function markAllNotificationsRead() {
  return request<void>('/notifications/read-all', { method: 'PUT' });
}
