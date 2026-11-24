import { useCallback, useEffect, useState } from 'react';

/**
 * Sandbox-only adapters for the extracted NEXORA profile. These examples are
 * local in-memory state; they never authenticate, navigate the app, or call APIs.
 */
export interface Product {
  id: string;
  source: 'local';
  name: string;
  description: string;
  price: number;
  currency: string;
  images: string[];
  category: string;
  shopId: string;
  shopName: string;
  shopAvatar: string;
  shopVerified: boolean;
  rating: number;
  reviewsCount: number;
  stock: number;
  sold: number;
  tags: string[];
  country: string;
}

export interface ProfileHighlight {
  id: string;
  title: string;
  postId: string;
  mediaType: 'text' | 'image' | 'video';
  coverUrl: string | null;
  caption: string;
}

export interface ProfilePin {
  postId: string;
  position: number;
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

export interface SocialPost {
  id: string;
  userId: string;
  authorId: string;
  caption: string;
  mediaType: 'text' | 'image' | 'video';
  mediaUrl: string | null;
  posterUrl?: string | null;
  createdAt: string;
  likes: number;
  views: number;
  shares: number;
  commentsCount: number;
  music?: string | null;
  status: 'published' | 'draft';
  visibility: 'public' | 'followers' | 'private';
  reposted: boolean;
  isFeatured?: boolean;
  liked: boolean;
  saved: boolean;
}

interface ProfileLink {
  label: string;
  url: string;
}

export interface SocialUser {
  id: string;
  username: string;
  displayName: string;
  avatar: string;
  bannerUrl: string;
  bio: string;
  countryCode: string;
  country: string;
  isCreator: boolean;
  isSeller: boolean;
  isVerified: boolean;
  isFollowing: boolean;
  following: number;
  followers: number;
  likesCount: number;
  postsCount: number;
  createdAt: string;
  creatorCategory: string;
  profileLinks: ProfileLink[];
  featuredProduct: {
    id: string;
    name: string;
    storeName: string;
    imageUrl: string | null;
    priceCents: number;
  } | null;
}

export const currentUser = { id: 'creator-nora' };

const creator: SocialUser = {
  id: currentUser.id,
  username: 'norastudio',
  displayName: 'Nora Diallo',
  avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=320&q=85',
  bannerUrl: 'https://images.unsplash.com/photo-1524504388940-b1c1722653e1?auto=format&fit=crop&w=1800&q=85',
  bio: 'Créatrice vidéo & fondatrice de Nora Studio ✨\nBeauté, style et inspirations du quotidien depuis Dakar.',
  countryCode: 'SN',
  country: 'Sénégal',
  isCreator: true,
  isSeller: true,
  isVerified: true,
  isFollowing: false,
  following: 384,
  followers: 128400,
  likesCount: 962300,
  postsCount: 18,
  createdAt: '2021-08-14T12:00:00.000Z',
  creatorCategory: 'Beauté & lifestyle',
  profileLinks: [
    { label: 'Instagram', url: 'https://instagram.com/' },
    { label: 'Nora Studio', url: 'https://example.com/nora-studio' },
  ],
  featuredProduct: {
    id: 'product-nora-01',
    name: 'Huile éclat botanique',
    storeName: 'NORA STUDIO',
    imageUrl: 'https://images.unsplash.com/photo-1608248543803-ba4f8c70ae0b?auto=format&fit=crop&w=240&q=85',
    priceCents: 1850,
  },
};

const samplePosts: SocialPost[] = [
  {
    id: 'post-01', userId: creator.id, authorId: creator.id,
    caption: 'Une routine éclat toute simple, avec les trésors botaniques de chez nous 🌿',
    mediaType: 'image',
    mediaUrl: 'https://images.unsplash.com/photo-1611930022073-b7a4ba5fcccd?auto=format&fit=crop&w=900&q=85',
    createdAt: '2025-05-18T10:30:00.000Z', likes: 18400, views: 86400,
    shares: 212, commentsCount: 386, status: 'published', visibility: 'public',
    reposted: false, liked: true, saved: true, isFeatured: true,
  },
  {
    id: 'post-02', userId: creator.id, authorId: creator.id,
    caption: 'Get ready with me ✨ Un look lumineux pour une belle journée à Dakar.',
    mediaType: 'video',
    mediaUrl: 'https://videos.pexels.com/video-files/3998394/3998394-hd_1080_1920_25fps.mp4',
    posterUrl: 'https://images.unsplash.com/photo-1524504388940-b1c1722653e1?auto=format&fit=crop&w=900&q=85',
    createdAt: '2025-05-14T16:15:00.000Z', likes: 32600, views: 218000,
    shares: 728, commentsCount: 912, music: 'Afrobeat du moment',
    status: 'published', visibility: 'public', reposted: false, liked: true, saved: false,
  },
  {
    id: 'post-03', userId: creator.id, authorId: creator.id,
    caption: 'Les petits détails font toute la différence 💜',
    mediaType: 'image',
    mediaUrl: 'https://images.unsplash.com/photo-1529139574466-a303027c1d8b?auto=format&fit=crop&w=900&q=85',
    createdAt: '2025-05-10T12:00:00.000Z', likes: 12700, views: 73200,
    shares: 154, commentsCount: 247, status: 'published', visibility: 'public',
    reposted: false, liked: false, saved: true,
  },
  {
    id: 'post-04', userId: creator.id, authorId: creator.id,
    caption: 'Dans les coulisses de la nouvelle collection Nora Studio 🌸',
    mediaType: 'image',
    mediaUrl: 'https://images.unsplash.com/photo-1608248543803-ba4f8c70ae0b?auto=format&fit=crop&w=900&q=85',
    createdAt: '2025-05-05T09:20:00.000Z', likes: 9800, views: 51200,
    shares: 108, commentsCount: 192, status: 'published', visibility: 'public',
    reposted: false, liked: false, saved: false,
  },
  {
    id: 'post-05', userId: creator.id, authorId: creator.id,
    caption: 'Une petite pause douceur au soleil ☀️',
    mediaType: 'image',
    mediaUrl: 'https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?auto=format&fit=crop&w=900&q=85',
    createdAt: '2025-04-29T14:05:00.000Z', likes: 24100, views: 146000,
    shares: 491, commentsCount: 643, status: 'published', visibility: 'public',
    reposted: true, liked: false, saved: false,
  },
  {
    id: 'post-06', userId: creator.id, authorId: creator.id,
    caption: 'Préparer le prochain shooting — moodboard et idées en cours…',
    mediaType: 'text', mediaUrl: null, createdAt: '2025-05-19T08:45:00.000Z',
    likes: 0, views: 0, shares: 0, commentsCount: 0, status: 'draft',
    visibility: 'private', reposted: false, liked: false, saved: false,
  },
];

let highlights: ProfileHighlight[] = [
  { id: 'highlight-01', title: 'Beauté', postId: 'post-01', mediaType: 'image',
    coverUrl: 'https://images.unsplash.com/photo-1611930022073-b7a4ba5fcccd?auto=format&fit=crop&w=200&q=80',
    caption: 'Mes essentiels beauté 🌿' },
  { id: 'highlight-02', title: 'En coulisses', postId: 'post-04', mediaType: 'image',
    coverUrl: 'https://images.unsplash.com/photo-1608248543803-ba4f8c70ae0b?auto=format&fit=crop&w=200&q=80',
    caption: 'Nora Studio' },
  { id: 'highlight-03', title: 'Looks', postId: 'post-03', mediaType: 'image',
    coverUrl: 'https://images.unsplash.com/photo-1529139574466-a303027c1d8b?auto=format&fit=crop&w=200&q=80',
    caption: 'Mes inspirations' },
];

let pins: ProfilePin[] = [{ postId: 'post-01', position: 0 }];

const products: ProfileProduct[] = [
  {
    id: 'product-nora-01', name: 'Huile éclat botanique',
    description: 'Une huile légère aux extraits botaniques pour une peau lumineuse, inspirée des rituels de Dakar.',
    priceCents: 1850, currency: 'USD', stock: 24,
    imageUrl: 'https://images.unsplash.com/photo-1608248543803-ba4f8c70ae0b?auto=format&fit=crop&w=900&q=85',
    storeId: 'store-nora', storeName: 'NORA STUDIO', ownerId: creator.id,
  },
  {
    id: 'product-nora-02', name: 'Coffret rituel douceur',
    description: 'Les essentiels Nora Studio réunis dans un coffret pensé pour votre routine quotidienne.',
    priceCents: 4200, currency: 'USD', stock: 8,
    imageUrl: 'https://images.unsplash.com/photo-1608248543803-ba4f8c70ae0b?auto=format&fit=crop&w=900&q=85',
    storeId: 'store-nora', storeName: 'NORA STUDIO', ownerId: creator.id,
  },
];

export const countries = [{ code: 'SN', nameFr: 'Sénégal' }];

export function formatNumber(value: number): string {
  return new Intl.NumberFormat('fr-FR', { notation: 'compact', maximumFractionDigits: 1 }).format(value);
}

export function formatPrice(value: number, currency: string): string {
  return new Intl.NumberFormat('fr-FR', { style: 'currency', currency }).format(value);
}

export function useApp() {
  const navigate = useCallback((route: string, data?: Record<string, string>) => {
    window.dispatchEvent(new CustomEvent('nexora:mock-navigation', { detail: { route, data } }));
    showSandboxToast(`Sandbox : navigation vers ${route}.`);
  }, []);
  const showToast = useCallback((message: string, type?: string) => {
    showSandboxToast(message, type);
  }, []);
  const addToCart = useCallback((product: Product, quantity: number) => {
    window.dispatchEvent(new CustomEvent('nexora:mock-cart-add', { detail: { product, quantity } }));
    showSandboxToast(`${product.name} ajouté au panier Sandbox.`);
  }, []);

  return {
    pageData: null as { userId?: string } | null,
    navigate,
    showToast,
    currentUser,
    addToCart,
  };
}

function showSandboxToast(message: string, type?: string) {
  window.dispatchEvent(new CustomEvent('nexora:mock-toast', { detail: { message, type } }));
}

export function useSocialPosts(options: {
  mine?: boolean;
  authorId?: string;
  query?: string;
  saved?: boolean;
  liked?: boolean;
  postId?: string;
  mediaType?: 'text' | 'image' | 'video' | 'non-video';
  collection?: 'posts' | 'drafts' | 'reposts';
  feed?: 'discover' | 'following';
  sort?: 'recent' | 'popular' | 'for-you';
  enabled?: boolean;
} = {}) {
  const {
    authorId, saved, liked, postId, mediaType, collection, enabled = true,
  } = options;
  const [posts, setPosts] = useState<SocialPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    if (!enabled) {
      setPosts([]);
      setLoading(false);
      return;
    }
    const result = samplePosts.filter((post) => {
      if (authorId && post.authorId !== authorId) return false;
      if (postId && post.id !== postId) return false;
      if (collection === 'drafts' && !(post.status === 'draft' || post.visibility !== 'public')) return false;
      if (collection !== 'drafts' && post.status !== 'published') return false;
      if (collection === 'reposts' && !post.reposted) return false;
      if (saved && !post.saved) return false;
      if (liked && !post.liked) return false;
      if (mediaType === 'video' && post.mediaType !== 'video') return false;
      if (mediaType === 'non-video' && post.mediaType === 'video') return false;
      if (mediaType === 'image' && post.mediaType !== 'image') return false;
      if (mediaType === 'text' && post.mediaType !== 'text') return false;
      return true;
    });
    setPosts(result.map((post) => ({ ...post })));
    setLoading(false);
  }, [authorId, collection, enabled, liked, mediaType, postId, saved]);

  useEffect(() => { void refresh(); }, [refresh]);

  return { posts, setPosts, loading, error, refresh };
}

export async function getSocialUser(_userId: string): Promise<{ user: SocialUser }> {
  return { user: { ...creator, profileLinks: [...creator.profileLinks] } };
}

export async function getProfileHighlights(_userId: string): Promise<{ highlights: ProfileHighlight[] }> {
  return { highlights: [...highlights] };
}

export async function getProfilePins(_userId: string): Promise<{ pins: ProfilePin[] }> {
  return { pins: [...pins] };
}

export async function getProfileProducts(_userId: string): Promise<{ products: ProfileProduct[] }> {
  return { products: [...products] };
}

export async function setUserFollow(_userId: string, following: boolean): Promise<void> {
  creator.isFollowing = following;
  creator.followers = Math.max(0, creator.followers + (following ? 1 : -1));
}

export async function openConversation(_userId: string): Promise<{ id: string }> {
  return { id: 'sandbox-conversation-nora' };
}

export async function sendMessage(_conversationId: string, _content: string): Promise<void> {}

export async function recordPostView(postId: string): Promise<void> {
  const post = samplePosts.find((item) => item.id === postId);
  if (post) post.views += 1;
}

export async function addProfileHighlight(
  _userId: string,
  input: { postId: string; title: string },
): Promise<{ highlight: ProfileHighlight }> {
  const post = samplePosts.find((item) => item.id === input.postId);
  if (!post || post.status !== 'published' || post.visibility !== 'public') {
    throw new Error('Choisissez une publication publique déjà publiée.');
  }
  const highlight: ProfileHighlight = {
    id: `sandbox-highlight-${Date.now()}`,
    title: input.title,
    postId: post.id,
    mediaType: post.mediaType,
    coverUrl: post.posterUrl || post.mediaUrl,
    caption: post.caption,
  };
  highlights = [...highlights, highlight];
  return { highlight };
}

export async function deleteProfileHighlight(_userId: string, highlightId: string): Promise<void> {
  highlights = highlights.filter((item) => item.id !== highlightId);
}

export async function addProfilePin(_userId: string, postId: string): Promise<{ pin: ProfilePin }> {
  if (pins.some((item) => item.postId === postId)) throw new Error('Cette publication est déjà épinglée.');
  const pin = { postId, position: pins.length };
  pins = [...pins, pin];
  return { pin };
}

export async function removeProfilePin(_userId: string, postId: string): Promise<void> {
  pins = pins.filter((item) => item.postId !== postId).map((item, position) => ({ ...item, position }));
}

export async function publishDraft(postId: string, _visibility: string): Promise<void> {
  const post = samplePosts.find((item) => item.id === postId);
  if (post) {
    post.status = 'published';
    post.visibility = 'public';
    creator.postsCount += 1;
  }
}

export async function setRepost(postId: string, reposted: boolean): Promise<void> {
  const post = samplePosts.find((item) => item.id === postId);
  if (post) post.reposted = reposted;
}
