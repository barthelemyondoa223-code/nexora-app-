import { createContext, useContext, useState, useCallback, useEffect, type ReactNode } from 'react';
import { useClerk, useUser } from '@clerk/react';
import type { Page, CartItem, Product, User } from '@/types';
import { countries } from '@/data';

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
  updateProfile: (updates: { username: string; displayName: string; bio: string; countryCode: string | null }) => Promise<void>;
  logout: () => Promise<void>;

  cart: CartItem[];
  addToCart: (product: Product, quantity?: number) => void;
  removeFromCart: (productId: string) => void;
  updateQuantity: (productId: string, quantity: number) => void;
  clearCart: () => void;
  cartTotal: number;
  cartCount: number;

  country: typeof countries[0];
  setCountry: (code: string) => void;

  likedVideos: Set<string>;
  toggleVideoLike: (id: string) => void;
  savedVideos: Set<string>;
  toggleVideoSave: (id: string) => void;

  likedProducts: Set<string>;
  toggleProductLike: (id: string) => void;

  followingUsers: Set<string>;
  toggleFollow: (id: string) => void;

  followingShops: Set<string>;
  toggleShopFollow: (id: string) => void;

  toast: { message: string; type: 'success' | 'info' | 'error' } | null;
  showToast: (message: string, type?: 'success' | 'info' | 'error') => void;
}

const AppContext = createContext<AppState | undefined>(undefined);

export function AppProvider({ children }: { children: ReactNode }) {
  const { isLoaded, isSignedIn, user } = useUser();
  const clerkUserId = user?.id;
  const { signOut } = useClerk();
  const [page, setPage] = useState<Page>('home');
  const [pageData, setPageData] = useState<PageData | null>(null);
  const [history, setHistory] = useState<{ page: Page; data: PageData | null }[]>([]);
  const [profile, setProfile] = useState<AccountProfile | null>(null);
  const [profileLoading, setProfileLoading] = useState(true);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [profileAttempt, setProfileAttempt] = useState(0);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [countryCode, setCountryCode] = useState('CI');
  const [likedVideos, setLikedVideos] = useState<Set<string>>(new Set());
  const [savedVideos, setSavedVideos] = useState<Set<string>>(new Set());
  const [likedProducts, setLikedProducts] = useState<Set<string>>(new Set());
  const [followingUsers, setFollowingUsers] = useState<Set<string>>(new Set());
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
    country: countries.find((item) => item.code === profile.countryCode)?.nameFr || '',
    countryCode: profile.countryCode || '',
    followers: 0,
    following: 0,
    isVerified: false,
    isFollowing: false,
    isCreator: profile.role === 'creator',
    isSeller: profile.role === 'seller',
    isAdmin: profile.role === 'admin',
    subscriptionTier: 'none',
  } : null;

  const navigate = useCallback((nextPage: Page, data?: PageData) => {
    setHistory((items) => [...items, { page, data: pageData }]);
    setPage(nextPage);
    setPageData(data ?? null);
    window.scrollTo({ top: 0 });
  }, [page, pageData]);

  const goBack = useCallback(() => {
    setHistory((items) => {
      if (items.length === 0) return items;
      const previous = items[items.length - 1];
      setPage(previous.page);
      setPageData(previous.data);
      return items.slice(0, -1);
    });
  }, []);

  const addToCart = useCallback((product: Product, quantity = 1) => {
    setCart((items) => {
      const existing = items.find((item) => item.product.id === product.id);
      if (existing) {
        return items.map((item) => item.product.id === product.id
          ? { ...item, quantity: item.quantity + quantity }
          : item);
      }
      return [...items, { product, quantity }];
    });
    showToast(`${product.name} ajouté au panier`);
  }, [showToast]);

  const removeFromCart = useCallback((productId: string) => {
    setCart((items) => items.filter((item) => item.product.id !== productId));
  }, []);

  const updateQuantity = useCallback((productId: string, quantity: number) => {
    if (quantity <= 0) {
      removeFromCart(productId);
      return;
    }
    setCart((items) => items.map((item) => item.product.id === productId
      ? { ...item, quantity }
      : item));
  }, [removeFromCart]);

  const clearCart = useCallback(() => setCart([]), []);

  const toggleVideoLike = useCallback((id: string) => {
    setLikedVideos((items) => {
      const next = new Set(items);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  }, []);

  const toggleVideoSave = useCallback((id: string) => {
    setSavedVideos((items) => {
      const next = new Set(items);
      if (next.has(id)) {
        next.delete(id);
        showToast('Retiré des favoris', 'info');
      } else {
        next.add(id);
        showToast('Ajouté aux favoris');
      }
      return next;
    });
  }, [showToast]);

  const toggleProductLike = useCallback((id: string) => {
    setLikedProducts((items) => {
      const next = new Set(items);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  }, []);

  const toggleFollow = useCallback((id: string) => {
    setFollowingUsers((items) => {
      const next = new Set(items);
      if (next.has(id)) {
        next.delete(id);
        showToast('Désabonné', 'info');
      } else {
        next.add(id);
        showToast('Vous suivez maintenant cet utilisateur');
      }
      return next;
    });
  }, [showToast]);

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

  const cartTotal = cart.reduce((sum, item) => sum + item.product.price * item.quantity, 0);
  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);
  const country = countries.find((item) => item.code === countryCode) || countries[0];
  const setCountry = useCallback((code: string) => setCountryCode(code), []);
  const retryProfile = useCallback(() => setProfileAttempt((attempt) => attempt + 1), []);
  const updateProfile = useCallback(async (updates: { username: string; displayName: string; bio: string; countryCode: string | null }) => {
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
  const logout = useCallback(() => signOut({ redirectUrl: '/' }), [signOut]);

  return (
    <AppContext.Provider value={{
      page, pageData, navigate, goBack, canGoBack: history.length > 0,
      isAuthenticated: Boolean(isLoaded && isSignedIn),
      currentUser, profileLoading, profileError, retryProfile, updateProfile, logout,
      cart, addToCart, removeFromCart, updateQuantity, clearCart, cartTotal, cartCount,
      country, setCountry,
      likedVideos, toggleVideoLike, savedVideos, toggleVideoSave,
      likedProducts, toggleProductLike,
      followingUsers, toggleFollow,
      followingShops, toggleShopFollow,
      toast, showToast,
    }}>
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
}
