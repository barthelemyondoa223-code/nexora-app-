import type { Comment, NotificationItem, User, VideoPost, Conversation, Message } from '@/types';

export interface SocialPost extends VideoPost {
  mediaType: 'text' | 'image' | 'video';
  isReel: boolean;
  mediaUrl: string | null;
  createdAt: string;
  isFollowing: boolean;
  commentsCount: number;
  status: 'published' | 'draft';
  visibility: 'public' | 'followers' | 'private' | 'subscribers';
  reposted: boolean;
  isFeatured?: boolean;
}

export interface ProfileLink {
  label: string;
  url: string;
}

export interface SocialUser extends User {
  isFollowing: boolean;
  postsCount?: number;
  likesCount?: number;
  createdAt?: string | null;
  featuredProduct?: { id: string; name: string; storeName: string; imageUrl: string | null; priceCents: number } | null;
  recommendationReason?: 'Pour vous' | 'Tendance';
}

export interface ProfileProduct {
  id: string;
  name: string;
  description: string;
  priceCents: number;
  currency: string;
  stock: number;
  imageUrl: string | null;
  storeId: string;
  storeName: string;
  ownerId: string;
}

export interface ProfilePin {
  postId: string;
  position: number;
}

export interface ProfileHighlight {
  id: string;
  title: string;
  postId: string | null;
  mediaType: 'text' | 'image' | 'video';
  mediaUrl: string | null;
  coverUrl: string | null;
  caption: string;
}

export interface CreatorAnalytics {
  summary: {
    followers: number;
    following: number;
    posts: number;
    videos: number;
    reels: number;
    views: number;
    likes: number;
    comments: number;
    shares: number;
    engagements: number;
    engagementRate: number | null;
    followerChange30d: number;
    views30d: number;
    likes30d: number;
    comments30d: number;
    shares30d: number;
  };
  followerTrend: Array<{ recordedAt: string; followers: number }>;
  trendTrackingStartedAt: string;
  audienceCountries: Array<{ countryCode: string; followers: number }>;
  topPosts: Array<{
    id: string;
    caption: string;
    mediaType: 'text' | 'image' | 'video';
    isReel: boolean;
    visibility: 'public' | 'followers' | 'private' | 'subscribers';
    views: number;
    likes: number;
    comments: number;
    shares: number;
  }>;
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

export function getPosts(options: { mine?: boolean; authorId?: string; query?: string; saved?: boolean; liked?: boolean; postId?: string; mediaType?: 'text' | 'image' | 'video' | 'reel' | 'non-video'; collection?: 'posts'|'drafts'|'reposts'; feed?:'discover'|'following'; sort?:'recent'|'popular'|'for-you' } = {}) {
  const params = new URLSearchParams();
  if (options.mine) params.set('mine', 'true');
  if (options.authorId) params.set('authorId', options.authorId);
  if (options.saved) params.set('saved', 'true');
  if (options.liked) params.set('liked', 'true');
  if (options.query?.trim()) params.set('q', options.query.trim());
  if (options.postId) params.set('postId', options.postId);
  if (options.mediaType) params.set('mediaType', options.mediaType);
  if (options.feed) params.set('feed',options.feed);
  if (options.sort) params.set('sort',options.sort);
  if (options.collection && options.collection !== 'posts') params.set('collection', options.collection);
  const suffix = params.size ? `?${params.toString()}` : '';
  return request<{ posts: SocialPost[] }>(`/posts${suffix}`);
}

export function recordPostShare(postId: string) {
  return request<{ shares: number }>(`/posts/${encodeURIComponent(postId)}/share`, { method: 'POST' });
}

export function createPost(input: {
  caption: string;
  type: 'text' | 'image' | 'video';
  isReel?: boolean;
  mediaUrl?: string;
  hashtags: string[];
  category?: string;
  location?: string;
  music?: string;
  status?: 'published'|'draft';
  visibility?: 'public'|'followers'|'private'|'subscribers';
}) {
  return request<{ id: string; createdAt: string; status: 'published' | 'draft'; visibility: 'public' | 'followers' | 'private' | 'subscribers' }>('/posts', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export function publishDraft(postId:string,visibility:'public'|'followers'|'private'|'subscribers'='public'){
  return request<{id:string;status:'published';visibility:string}>(`/posts/${encodeURIComponent(postId)}/publish`,{method:'POST',body:JSON.stringify({visibility})});
}

export function setRepost(postId:string,reposted:boolean){
  return request<{reposted:boolean}>(`/posts/${encodeURIComponent(postId)}/repost`,{method:'PUT',body:JSON.stringify({reposted})});
}

export function recordPostView(postId:string){
  return request<{views:number}>(`/posts/${encodeURIComponent(postId)}/view`,{method:'POST'});
}

export function getProfileHighlights(userId:string){
  return request<{highlights:ProfileHighlight[]}>(`/users/${encodeURIComponent(userId)}/highlights`);
}

export function addProfileHighlight(userId:string,input:
  | {postId:string;title:string}
  | {mediaUrl:string;mediaType:'image'|'video';title:string}
){
  return request<{highlight:{id:string;title:string}}>(`/users/${encodeURIComponent(userId)}/highlights`,{method:'POST',body:JSON.stringify(input)});
}

export function deleteProfileHighlight(userId:string,highlightId:string){
  return request<void>(`/users/${encodeURIComponent(userId)}/highlights/${encodeURIComponent(highlightId)}`,{method:'DELETE'});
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

export function getSocialUsers(query = '', followingOnly = false) {
  const params=new URLSearchParams();
  if(query.trim())params.set('q',query.trim());
  if(followingOnly)params.set('following','true');
  const suffix=params.size?`?${params.toString()}`:'';
  return request<{ users: SocialUser[] }>(`/users${suffix}`);
}

export function getRecommendedCreators() {
  return request<{ creators: SocialUser[] }>('/discover/creators');
}

export function getSocialUser(userId: string) {
  return request<{ user: SocialUser }>(`/users/${encodeURIComponent(userId)}`);
}

export function getCreatorAnalytics(userId: string) {
  return request<CreatorAnalytics>(`/users/${encodeURIComponent(userId)}/analytics`);
}

export function getProfileProducts(userId:string) {
  return request<{products:ProfileProduct[]}>(`/users/${encodeURIComponent(userId)}/products`);
}

export function getProfilePins(userId:string) {
  return request<{pins:ProfilePin[]}>(`/users/${encodeURIComponent(userId)}/pins`);
}

export function addProfilePin(userId:string,postId:string) {
  return request<{pin:ProfilePin}>(`/users/${encodeURIComponent(userId)}/pins`,{method:'POST',body:JSON.stringify({postId})});
}

export function removeProfilePin(userId:string,postId:string) {
  return request<void>(`/users/${encodeURIComponent(userId)}/pins/${encodeURIComponent(postId)}`,{method:'DELETE'});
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

export function getUnreadMessageCount(){
  return request<{count:number}>('/messages/unread-count');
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
