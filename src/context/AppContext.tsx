import { createContext, useContext, useState, useCallback, type ReactNode } from 'react';
import type { Page, CartItem, Product } from '@/types';
import { currentUser, countries } from '@/data';

interface PageData {
  productId?: string;
  userId?: string;
  shopId?: string;
  [key: string]: unknown;
}

interface AppState {
  page: Page;
  pageData: PageData | null;
  navigate: (page: Page, data?: PageData) => void;
  goBack: () => void;
  canGoBack: boolean;

  isAuthenticated: boolean;
  login: () => void;
  logout: () => void;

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
  const [page, setPage] = useState<Page>('home');
  const [pageData, setPageData] = useState<PageData | null>(null);
  const [history, setHistory] = useState<{ page: Page; data: PageData | null }[]>([]);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [countryCode, setCountryCode] = useState('CI');
  const [likedVideos, setLikedVideos] = useState<Set<string>>(new Set());
  const [savedVideos, setSavedVideos] = useState<Set<string>>(new Set());
  const [likedProducts, setLikedProducts] = useState<Set<string>>(new Set(['p2', 'p6']));
  const [followingUsers, setFollowingUsers] = useState<Set<string>>(new Set(['u1', 'u3']));
  const [followingShops, setFollowingShops] = useState<Set<string>>(new Set(['s1', 's3']));
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'info' | 'error' } | null>(null);

  const navigate = useCallback((p: Page, data?: PageData) => {
    setHistory((h) => [...h, { page, data: pageData }]);
    setPage(p);
    setPageData(data ?? null);
    window.scrollTo({ top: 0 });
  }, [page, pageData]);

  const goBack = useCallback(() => {
    setHistory((h) => {
      if (h.length === 0) return h;
      const prev = h[h.length - 1];
      setPage(prev.page);
      setPageData(prev.data);
      return h.slice(0, -1);
    });
  }, []);

  const showToast = useCallback((message: string, type: 'success' | 'info' | 'error' = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3000);
  }, []);

  const addToCart = useCallback((product: Product, quantity = 1) => {
    setCart((c) => {
      const existing = c.find((i) => i.product.id === product.id);
      if (existing) {
        return c.map((i) => i.product.id === product.id ? { ...i, quantity: i.quantity + quantity } : i);
      }
      return [...c, { product, quantity }];
    });
    showToast(`${product.name} ajouté au panier`);
  }, [showToast]);

  const removeFromCart = useCallback((productId: string) => {
    setCart((c) => c.filter((i) => i.product.id !== productId));
  }, []);

  const updateQuantity = useCallback((productId: string, quantity: number) => {
    if (quantity <= 0) {
      removeFromCart(productId);
      return;
    }
    setCart((c) => c.map((i) => i.product.id === productId ? { ...i, quantity } : i));
  }, [removeFromCart]);

  const clearCart = useCallback(() => setCart([]), []);

  const toggleVideoLike = useCallback((id: string) => {
    setLikedVideos((s) => {
      const next = new Set(s);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  }, []);

  const toggleVideoSave = useCallback((id: string) => {
    setSavedVideos((s) => {
      const next = new Set(s);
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
    setLikedProducts((s) => {
      const next = new Set(s);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  }, []);

  const toggleFollow = useCallback((id: string) => {
    setFollowingUsers((s) => {
      const next = new Set(s);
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
    setFollowingShops((s) => {
      const next = new Set(s);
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

  const cartTotal = cart.reduce((sum, i) => sum + i.product.price * i.quantity, 0);
  const cartCount = cart.reduce((sum, i) => sum + i.quantity, 0);

  const country = countries.find((c) => c.code === countryCode) || countries[0];
  const setCountry = useCallback((code: string) => setCountryCode(code), []);

  return (
    <AppContext.Provider value={{
      page, pageData, navigate, goBack, canGoBack: history.length > 0,
      isAuthenticated, login: () => setIsAuthenticated(true), logout: () => setIsAuthenticated(false),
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

export { currentUser };
