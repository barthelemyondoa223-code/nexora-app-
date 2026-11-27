export type Page =
  | 'home'
  | 'discover'
  | 'publish'
  | 'ai-video-studio'
  | 'marketplace'
  | 'product'
  | 'cart'
  | 'messages'
  | 'notifications'
  | 'profile'
  | 'subscriptions'
  | 'wallet'
  | 'seller-studio'
  | 'nexora-ai'
  | 'admin'
  | 'settings'
  | 'shop'
  | 'command-center'
  | 'creator-studio'
  | 'local-product';

export interface User {
  id: string;
  username: string;
  displayName: string;
  avatar: string;
  bio: string;
  country: string;
  countryCode: string;
  bannerUrl?: string | null;
  creatorCategory?: string | null;
  profileLinks?: Array<{ label: string; url: string }>;
  profileSkills?: string[];
  followers: number;
  following: number;
  isVerified: boolean;
  isFollowing: boolean;
  isCreator: boolean;
  isSeller: boolean;
  isAdmin: boolean;
  subscriptionTier: 'basic' | 'premium' | 'pro' | 'vip' | 'none';
}

export interface Comment {
  id: string;
  userId: string;
  username: string;
  avatar: string;
  text: string;
  likes: number;
  createdAt: string;
  liked?: boolean;
}

export interface VideoPost {
  id: string;
  userId: string;
  username: string;
  displayName: string;
  avatar: string;
  isVerified: boolean;
  videoUrl: string;
  posterUrl: string;
  caption: string;
  hashtags: string[];
  likes: number;
  comments: Comment[];
  shares: number;
  saves: number;
  liked?: boolean;
  saved?: boolean;
  products: ProductRef[];
  music: string;
  views: number;
  country: string;
  mediaType?: 'text' | 'image' | 'video';
  mediaUrl?: string | null;
  createdAt?: string;
  isFollowing?: boolean;
}

export interface ProductRef {
  source?: 'local' | 'shopify';
  id: string;
  name: string;
  price: number;
  currency: string;
  image: string;
  shopName: string;
}

export interface Product {
  id: string;
  source?: 'local' | 'shopify';
  name: string;
  description: string;
  price: number;
  oldPrice?: number;
  currency: string;
  images: string[];
  videoUrl?: string;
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
  liked?: boolean;
  handle?: string;
  shopifyProductId?: string;
  availableForSale?: boolean;
  variants?: ShopifyProductVariant[];
}

export interface ShopifyProductVariant {
  id: string;
  title: string;
  price: number;
  currency: string;
  compareAtPrice?: number;
  availableForSale: boolean;
  quantityAvailable: number | null;
}

export interface Shop {
  id: string;
  name: string;
  avatar: string;
  banner: string;
  description: string;
  country: string;
  followers: number;
  rating: number;
  productCount: number;
  salesCount: number;
  isVerified: boolean;
  isFollowing: boolean;
  categories: string[];
}

export interface CartItem {
  product: Product;
  quantity: number;
  variantId?: string;
}

export interface Conversation {
  id: string;
  userId: string;
  username: string;
  displayName?: string;
  avatar: string;
  isVerified: boolean;
  lastMessage: string;
  lastTime: string;
  unread: number;
  online: boolean;
  isSeller: boolean;
  shopName?: string;
}

export interface Message {
  id: string;
  senderId: string;
  text: string;
  time: string;
  type: 'text' | 'image' | 'order' | 'product';
}

export interface NotificationItem {
  id: string;
  type: 'like' | 'comment' | 'follow' | 'order' | 'system' | 'payment' | 'comment_video' | 'message';
  userId?: string;
  username?: string;
  avatar?: string;
  text: string;
  time: string;
  read: boolean;
  link?: Page;
}

export interface Transaction {
  id: string;
  type: 'income' | 'expense' | 'withdrawal' | 'commission' | 'subscription';
  title: string;
  amount: number;
  currency: string;
  method: string;
  status: 'completed' | 'pending' | 'failed';
  date: string;
}

export interface SubscriptionPlan {
  id: string;
  tier: 'basic' | 'premium' | 'pro' | 'vip';
  name: string;
  tagline: string;
  priceMonthly: number;
  priceYearly: number;
  currency: string;
  color: string;
  features: string[];
  popular?: boolean;
}

export interface Country {
  code: string;
  name: string;
  nameFr: string;
  currency: string;
  currencySymbol: string;
  flag: string;
}

export interface Order {
  id: string;
  productImage: string;
  productName: string;
  buyerName: string;
  buyerAvatar: string;
  amount: number;
  currency: string;
  status: 'pending' | 'processing' | 'shipped' | 'delivered' | 'cancelled';
  date: string;
  country: string;
}

export interface Review {
  id: string;
  username: string;
  avatar: string;
  rating: number;
  text: string;
  date: string;
}

export interface AdminStat {
  label: string;
  value: string;
  change: string;
  trend: 'up' | 'down' | 'stable';
}

export interface AdminUser {
  id: string;
  username: string;
  email: string;
  avatar: string;
  country: string;
  role: string;
  status: 'active' | 'suspended' | 'banned';
  joinedDate: string;
  subscription: string;
}

export interface Report {
  id: string;
  reporter: string;
  target: string;
  type: string;
  reason: string;
  date: string;
  status: 'pending' | 'resolved' | 'dismissed';
}

