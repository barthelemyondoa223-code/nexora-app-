import { createContext, useContext, useState, useCallback, useEffect, type ReactNode } from 'react';
import { useClerk, useUser } from '@clerk/react';
import { useLocation } from 'wouter';
import { productDetailPath, productHandleFromPath } from '@/lib/productRoutes';
import type { Page, CartItem, Product, User } from '@/types';
import { countries } from '@/data';
import { fetchSubscription, setTestPlan } from '@/lib/subscriptionsApi';
import type { PlanId, SubscriptionView } from '../../shared/subscriptions';

interface PageData {
  productId?: string;
  userId?: string;
  shopId?: string;
  [key: string]: unknown;
}

interface AccountProfile {
  clerkUserId: string;
  username: string | null;
  displayName: string;
  bio: string;
  avatarUrl: string | null;
  bannerUrl: string | null;
  creatorCategory: string | null;
  profileLinks: Array<{ label: string; url: string }>;
  profileSkills: string[];
  countryCode: string | null;
  role: 'member' | 'creator' | 'seller' | 'admin';
}

interface AppState {
  page: Page;
  pageData: PageData | null;
  navigate: (page: Page, data?: PageData) => void;
  goBack: () => void;
  canGoBack: boolean;

  isAuthenticated: boolean;
  currentUser: User | null;
  profileLoading: boolean;
  profileError: string | null;
  retryProfile: () => void;
  updateProfile: (updates: Partial<{ username: string; displayName: string; bio: string; countryCode: string | null; bannerUrl: string | null; creatorCategory: string | null; profileLinks: Array<{ label: string; url: string }>; profileSkills: string[] }>) => Promise<void>;
  logout: () => Promise<void>;
  subscription: SubscriptionView | null;
  subscriptionError: string | null;
  subscriptionLoading: boolean;
  refreshSubscription: () => Promise<void>;
  savePlanInterest: (planId: Exclude<PlanId, 'basic'> | null) => Promise<void>;
  switchTestPlan: (planId: Exclude<PlanId, 'vip'>) => Promise<void>;

  cart: CartItem[];
  addToCart: (product: Product, quantity?: number, variantId?: string) => void;
  removeFromCart: (productId: string, variantId?: string) => void;
  updateQuantity: (productId: string, quantity: number, variantId?: string) => void;
  clearCart: () => void;
  cartTotal: number;
  cartCount: number;

  country: typeof countries[0];
  setCountry: (code: string) => Promise<void>;

  likedProducts: Set<string>;
  toggleProductLike: (id: string) => void;

  followingShops: Set<string>;
  toggleShopFollow: (id: string) => void;

  toast: { message: string; type: 'success' | 'info' | 'error' } | null;
  showToast: (message: string, type?: 'success' | 'info' | 'error') => void;
}

const AppContext = createContext<AppState | undefined>(undefined);

export function AppProvider({ children }: { children: ReactNode }) {
  const [location, setLocation] = useLocation();
  const { isLoaded, isSignedIn, user } = useUser();
  const clerkUserId = user?.id;
  const { signOut } = useClerk();
  const [page, setPage] = useState<Page>('home');
  const [pageData, setPageData] = useState<PageData | null>(null);
  const [history, setHistory] = useState<{ page: Page; data: PageData | null }[]>([]);
  useEffect(() => {
    const productHandle = productHandleFromPath(location);
    if (productHandle !== null) {
      setPage('product');
      setPageData({ productId: productHandle });
    } else if (location === '/user-portal') {
      setPage(current => current === 'product' ? 'marketplace' : current);
    }
  }, [location]);
  const [profile, setProfile] = useState<AccountProfile | null>(null);
  const [profileLoading, setProfileLoading] = useState(true);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [profileAttempt, setProfileAttempt] = useState(0);
  const [subscription, setSubscription] = useState<SubscriptionView | null>(null);
  const [subscriptionError, setSubscriptionError] = useState<string | null>(null);
  const [subscriptionLoading, setSubscriptionLoading] = useState(false);
  const refreshSubscription = useCallback(async (signal?: AbortSignal) => {
    setSubscriptionLoading(true);
    setSubscriptionError(null);
    try {
      const result = await fetchSubscription(undefined, signal);
      if (!signal?.aborted) setSubscription(result);
    }
    catch (error) {
      if (signal?.aborted) return;
      setSubscription(null);
      setSubscriptionError(error instanceof Error ? error.message : 'État indisponible.');
    } finally { if (!signal?.aborted) setSubscriptionLoading(false); }
  }, []);
  const savePlanInterest = useCallback(async (planId: Exclude<PlanId, 'basic'> | null) => {
    setSubscription(await fetchSubscription(planId));
  }, []);
  const switchTestPlan = useCallback(async (planId: Exclude<PlanId, 'vip'>) => {
    const next = await setTestPlan(planId);
    setSubscription(next);
    setSubscriptionError(null);
  }, []);
  useEffect(() => {
    if (!isLoaded || !isSignedIn) return;
    try {
      const postId = window.sessionStorage.getItem('nexora.pending-social-post');
      if (postId) {
        setPage('home');
        setPageData({ postId });
        window.sessionStorage.removeItem('nexora.pending-social-post');
        return;
      }
      const profileId = new URLSearchParams(window.location.search).get('profile');
      if (profileId) {
        setPage('profile');
        setPageData({ userId: profileId });
        const url = new URL(window.location.href);
        url.searchParams.delete('profile');
        window.history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`);
      }
    } catch { /* Keep authentication independent from optional deep-link storage. */ }
  }, [isLoaded, isSignedIn]);

  useEffect(() => {
    const controller = new AbortController();
    setSubscription(null);
    setSubscriptionError(null);
    if (isSignedIn && clerkUserId) void refreshSubscription(controller.signal);
    else setSubscriptionLoading(false);
    return () => controller.abort();
  }, [isSignedIn, clerkUserId, refreshSubscription]);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [countryCode, setCountryCode] = useState('CI');
  const [likedProducts, setLikedProducts] = useState<Set<string>>(new Set());
  const [followingShops, setFollowingShops] = useState<Set<string>>(new Set());
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'info' | 'error' } | null>(null);

  const showToast = useCallback((message: string, type: 'success' | 'info' | 'error' = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3000);
  }, []);

  useEffect(() => {
    if (!isLoaded || !isSignedIn || !clerkUserId) {
      setProfile(null);
      setProfileError(null);
      setProfileLoading(!isLoaded);
      return;
    }

    const controller = new AbortController();
    setProfileLoading(true);
    setProfileError(null);

    void fetch('/api/me', {
      credentials: 'same-origin',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    })
      .then(async (response) => {
        const payload = await response.json().catch(() => null) as { profile?: AccountProfile; error?: string } | null;
        if (!response.ok || !payload?.profile) {
          throw new Error(payload?.error || 'Impossible de charger votre profil.');
        }
        return payload.profile;
      })
      .then((nextProfile) => {
        setProfile(nextProfile);
        setCountryCode(nextProfile.countryCode || 'CI');
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === 'AbortError') return;
        setProfileError(error instanceof Error ? error.message : 'Impossible de charger votre profil.');
      })
      .finally(() => {
        if (!controller.signal.aborted) setProfileLoading(false);
      });

    return () => controller.abort();
  }, [isLoaded, isSignedIn, clerkUserId, profileAttempt]);

  const currentUser: User | null = user && profile ? {
    id: user.id,
    username: profile.username || user.username || `membre_${user.id.slice(-6)}`,
    displayName: profile.displayName || user.fullName || 'Nouveau membre',
    avatar: profile.avatarUrl || user.imageUrl,
    bio: profile.bio,
    bannerUrl: profile.bannerUrl,
    creatorCategory: profile.creatorCategory,
    profileLinks: profile.profileLinks,
    profileSkills: profile.profileSkills,
    country: countries.find((item) => item.code === profile.countryCode)?.nameFr || '',
    countryCode: profile.countryCode || '',
    followers: 0,
    following: 0,
    isVerified: subscription?.access.verifiedBadge ?? false,
    isFollowing: false,
    isCreator: profile.role === 'creator',
    isSeller: profile.role === 'seller',
    isAdmin: profile.role === 'admin',
    subscriptionTier: subscription?.effectivePlanId ?? 'none',
  } : null;

  const navigate = useCallback((nextPage: Page, data?: PageData) => {
    setHistory((items) => [...items, { page, data: pageData }]);
    setPage(nextPage);
    setPageData(data ?? null);
    if (nextPage === 'product' && typeof data?.productId === 'string') {
      setLocation(productDetailPath(data.productId));
    } else if (productHandleFromPath(location) !== null) {
      setLocation('/user-portal');
    }
    window.scrollTo({ top: 0 });
  }, [page, pageData, location, setLocation]);

  const goBack = useCallback(() => {
    const previous = history[history.length - 1];
    const fallbackPage: Page = page === 'product' || page === 'shop' || page === 'cart'
      ? 'marketplace'
      : 'home';
    const target = previous ?? { page: fallbackPage, data: null };
    if (previous) setHistory(history.slice(0, -1));
    else setHistory([]);
    setPage(target.page);
    setPageData(target.data);
    if (target.page === 'product' && typeof target.data?.productId === 'string') {
      setLocation(productDetailPath(target.data.productId));
    } else if (productHandleFromPath(location) !== null) {
      setLocation('/user-portal');
    }
    window.scrollTo({ top: 0 });
  }, [history, location, page, setLocation]);

  const addToCart = useCallback((product: Product, quantity = 1, variantId?: string) => {
    const variant = product.variants?.find((item) => item.id === variantId)
      ?? product.variants?.find((item) => item.availableForSale && (item.quantityAvailable === null || item.quantityAvailable > 0));
    if (product.variants?.length && (!variant || !variant.availableForSale)) {
      showToast('Cette variante n’est plus disponible.', 'error');
      return;
    }
    const selectedVariantId = variant?.id;
    const maximum = variant?.quantityAvailable && variant.quantityAvailable > 0
      ? variant.quantityAvailable
      : Number.POSITIVE_INFINITY;
    if (variant && !variant.availableForSale) {
      showToast('Ce produit est en rupture de stock.', 'error');
      return;
    }
    const safeQuantity = Math.min(quantity, maximum);
    setCart((items) => {
      const existing = items.find((item) => item.product.id === product.id && item.variantId === selectedVariantId);
      if (existing) {
        return items.map((item) => item.product.id === product.id && item.variantId === selectedVariantId
          ? { ...item, quantity: Math.min(maximum, item.quantity + safeQuantity) }
          : item);
      }
      return [...items, { product, quantity: safeQuantity, variantId: selectedVariantId }];
    });
    showToast(`${product.name} ajouté au panier`);
  }, [showToast]);

  const removeFromCart = useCallback((productId: string, variantId?: string) => {
    setCart((items) => items.filter((item) => !(item.product.id === productId && item.variantId === variantId)));
  }, []);

  const updateQuantity = useCallback((productId: string, quantity: number, variantId?: string) => {
    if (quantity <= 0) {
      removeFromCart(productId, variantId);
      return;
    }
    setCart((items) => items.map((item) => {
      if (item.product.id !== productId || item.variantId !== variantId) return item;
      const variant = item.product.variants?.find((candidate) => candidate.id === variantId);
      const maximum = variant?.quantityAvailable && variant.quantityAvailable > 0 ? variant.quantityAvailable : quantity;
      return { ...item, quantity: Math.min(quantity, maximum) };
    }
    ));
  }, [removeFromCart]);

  const clearCart = useCallback(() => setCart([]), []);

  const toggleProductLike = useCallback((id: string) => {
    setLikedProducts((items) => {
      const next = new Set(items);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  }, []);

  const toggleShopFollow = useCallback((id: string) => {
    setFollowingShops((items) => {
      const next = new Set(items);
      if (next.has(id)) {
        next.delete(id);
        showToast('Boutique désabonnée', 'info');
      } else {
        next.add(id);
        showToast('Vous suivez cette boutique');
      }
      return next;
    });
  }, [showToast]);

  const cartTotal = cart.reduce((sum, item) => {
    const variantPrice = item.product.variants?.find((variant) => variant.id === item.variantId)?.price;
    return sum + (variantPrice ?? item.product.price) * item.quantity;
  }, 0);
  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);
  const country = countries.find((item) => item.code === countryCode) || countries[0];
  const retryProfile = useCallback(() => setProfileAttempt((attempt) => attempt + 1), []);
  const updateProfile = useCallback(async (updates: Partial<{ username: string; displayName: string; bio: string; countryCode: string | null; bannerUrl: string | null; creatorCategory: string | null; profileLinks: Array<{ label: string; url: string }>; profileSkills: string[] }>) => {
    const response = await fetch('/api/me', {
      method: 'PATCH',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(updates),
    });
    const payload = await response.json() as { profile?: AccountProfile; error?: string };
    if (!response.ok || !payload.profile) throw new Error(payload.error || 'Enregistrement impossible.');
    setProfile(payload.profile);
    setCountryCode(payload.profile.countryCode || 'CI');
  }, []);
  const setCountry = useCallback(async (code: string) => {
    if (!profile || !countries.some((item) => item.code === code)) {
      showToast('Ce pays n’est pas pris en charge.', 'error');
      return;
    }
    try {
      await updateProfile({
        username: profile.username || user?.username || `membre_${profile.clerkUserId.slice(-6)}`,
        displayName: profile.displayName,
        bio: profile.bio,
        countryCode: code,
      });
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Le pays ne peut pas être enregistré.', 'error');
    }
  }, [profile, showToast, updateProfile, user?.username]);
  const logout = useCallback(() => signOut({ redirectUrl: '/' }), [signOut]);

  return (
    <AppContext.Provider value={{
      subscription, subscriptionError, subscriptionLoading, refreshSubscription, savePlanInterest, switchTestPlan,
      page, pageData, navigate, goBack, canGoBack: history.length > 0,
      isAuthenticated: Boolean(isLoaded && isSignedIn),
      currentUser, profileLoading, profileError, retryProfile, updateProfile, logout,
      cart, addToCart, removeFromCart, updateQuantity, clearCart, cartTotal, cartCount,
      country, setCountry,
      likedProducts, toggleProductLike,
      followingShops, toggleShopFollow,
      toast, showToast,
    }}>
      {children}
    </AppContext.Provider>
  );
}

// This hook intentionally shares the provider module to keep the app context API together.
// eslint-disable-next-line react-refresh/only-export-components
export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
}
