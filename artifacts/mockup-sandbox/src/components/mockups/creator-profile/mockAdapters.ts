import { useCallback } from 'react';

export interface ProfileHighlight {
  id: string;
  title: string;
  postId: string;
  mediaType: 'text' | 'image' | 'video';
  coverUrl: string | null;
  caption: string;
}

export interface SocialPost {
  id: string;
  authorId: string;
  caption: string;
  mediaType: 'text' | 'image' | 'video';
  mediaUrl: string | null;
  posterUrl?: string | null;
  createdAt: string;
  likes: number;
  views: number;
  music?: string | null;
  status: 'published' | 'draft';
  visibility: 'public' | 'followers' | 'private';
  reposted: boolean;
}

export interface SocialUser {
  id: string;
  username: string;
  displayName: string;
  avatar: string;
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
  featuredProduct: {
    id: 'product-nora-01',
    name: 'Huile éclat botanique',
    storeName: 'NORA STUDIO',
    imageUrl: 'https://images.unsplash.com/photo-1608248543803-ba4f8c70ae0b?auto=format&fit=crop&w=240&q=85',
    priceCents: 1850,
  },
};

const publishedPosts: SocialPost[] = [
  {
    id: 'post-01',
    authorId: creator.id,
    caption: 'Une routine éclat toute simple, avec les trésors botaniques de chez nous 🌿',
    mediaType: 'image',
    mediaUrl: 'https://images.unsplash.com/photo-1611930022073-b7a4ba5fcccd?auto=format&fit=crop&w=900&q=85',
    createdAt: '2025-05-18T10:30:00.000Z',
    likes: 18400,
    views: 86400,
    status: 'published',
    visibility: 'public',
    reposted: false,
  },
  {
    id: 'post-02',
    authorId: creator.id,
    caption: 'Get ready with me ✨ Un look lumineux pour une belle journée à Dakar.',
    mediaType: 'video',
    mediaUrl: 'https://videos.pexels.com/video-files/3998394/3998394-hd_1080_1920_25fps.mp4',
    posterUrl: 'https://images.unsplash.com/photo-1524504388940-b1c1722653e1?auto=format&fit=crop&w=900&q=85',
    createdAt: '2025-05-14T16:15:00.000Z',
    likes: 32600,
    views: 218000,
    music: 'Afrobeat du moment',
    status: 'published',
    visibility: 'public',
    reposted: false,
  },
  {
    id: 'post-03',
    authorId: creator.id,
    caption: 'Les petits détails font toute la différence 💜',
    mediaType: 'image',
    mediaUrl: 'https://images.unsplash.com/photo-1529139574466-a303027c1d8b?auto=format&fit=crop&w=900&q=85',
    createdAt: '2025-05-10T12:00:00.000Z',
    likes: 12700,
    views: 73200,
    status: 'published',
    visibility: 'public',
    reposted: false,
  },
  {
    id: 'post-04',
    authorId: creator.id,
    caption: 'Dans les coulisses de la nouvelle collection Nora Studio 🌸',
    mediaType: 'image',
    mediaUrl: 'https://images.unsplash.com/photo-1608248543803-ba4f8c70ae0b?auto=format&fit=crop&w=900&q=85',
    createdAt: '2025-05-05T09:20:00.000Z',
    likes: 9800,
    views: 51200,
    status: 'published',
    visibility: 'public',
    reposted: false,
  },
  {
    id: 'post-05',
    authorId: creator.id,
    caption: 'Une petite pause douceur au soleil ☀️',
    mediaType: 'image',
    mediaUrl: 'https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?auto=format&fit=crop&w=900&q=85',
    createdAt: '2025-04-29T14:05:00.000Z',
    likes: 24100,
    views: 146000,
    status: 'published',
    visibility: 'public',
    reposted: true,
  },
  {
    id: 'post-06',
    authorId: creator.id,
    caption: 'Préparer le prochain shooting — moodboard et idées en cours…',
    mediaType: 'text',
    mediaUrl: null,
    createdAt: '2025-05-19T08:45:00.000Z',
    likes: 0,
    views: 0,
    status: 'draft',
    visibility: 'private',
    reposted: false,
  },
];

let highlights: ProfileHighlight[] = [
  {
    id: 'highlight-01',
    title: 'Beauté',
    postId: 'post-01',
    mediaType: 'image',
    coverUrl: 'https://images.unsplash.com/photo-1611930022073-b7a4ba5fcccd?auto=format&fit=crop&w=200&q=80',
    caption: 'Mes essentiels beauté 🌿',
  },
  {
    id: 'highlight-02',
    title: 'En coulisses',
    postId: 'post-04',
    mediaType: 'image',
    coverUrl: 'https://images.unsplash.com/photo-1608248543803-ba4f8c70ae0b?auto=format&fit=crop&w=200&q=80',
    caption: 'Nora Studio',
  },
  {
    id: 'highlight-03',
    title: 'Looks',
    postId: 'post-03',
    mediaType: 'image',
    coverUrl: 'https://images.unsplash.com/photo-1529139574466-a303027c1d8b?auto=format&fit=crop&w=200&q=80',
    caption: 'Mes inspirations',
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
  const navigate = useCallback((_route: string, _data?: Record<string, string>) => {}, []);
  const showToast = useCallback((_message: string, _type?: string) => {}, []);
  return {
    pageData: null as { userId?: string } | null,
    navigate,
    showToast,
    currentUser,
  };
}

export function useSocialPosts(options: {
  authorId?: string;
  collection?: 'drafts' | 'reposts';
  liked?: boolean;
  saved?: boolean;
  enabled?: boolean;
}) {
  const refresh = useCallback(async () => {}, []);
  let posts = publishedPosts.filter((post) => post.status === 'published');

  if (options.collection === 'drafts') {
    posts = publishedPosts.filter((post) => post.status === 'draft');
  } else if (options.collection === 'reposts') {
    posts = publishedPosts.filter((post) => post.reposted);
  } else if (options.liked || options.saved) {
    posts = publishedPosts.filter((post) => post.status === 'published').slice(0, 3);
  }

  if (options.enabled === false) posts = [];
  return { posts, loading: false, error: '', refresh };
}

export async function getSocialUser(_userId: string): Promise<{ user: SocialUser }> {
  return { user: creator };
}

export async function getProfileHighlights(_userId: string): Promise<{ highlights: ProfileHighlight[] }> {
  return { highlights: [...highlights] };
}

export async function setUserFollow(_userId: string, _following: boolean): Promise<void> {}
export async function openConversation(_userId: string): Promise<{ id: string }> {
  return { id: 'mock-conversation' };
}
export async function recordPostView(_postId: string): Promise<void> {}
export async function addProfileHighlight(
  _userId: string,
  input: { postId: string; title: string },
): Promise<void> {
  const post = publishedPosts.find((item) => item.id === input.postId);
  if (!post) return;
  highlights = [...highlights, {
    id: `highlight-${Date.now()}`,
    title: input.title,
    postId: post.id,
    mediaType: post.mediaType,
    coverUrl: post.mediaUrl,
    caption: post.caption,
  }];
}
export async function deleteProfileHighlight(_userId: string, highlightId: string): Promise<void> {
  highlights = highlights.filter((item) => item.id !== highlightId);
}
export async function publishDraft(postId: string, _visibility: string): Promise<void> {
  const post = publishedPosts.find((item) => item.id === postId);
  if (post) {
    post.status = 'published';
    post.visibility = 'public';
  }
}
export async function setRepost(postId: string, reposted: boolean): Promise<void> {
  const post = publishedPosts.find((item) => item.id === postId);
  if (post) post.reposted = reposted;
}
