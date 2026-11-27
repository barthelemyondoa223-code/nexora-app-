import { useCallback, useEffect, useState } from 'react';
import { useApp } from '@/context/AppContext';
import { countries } from '@/data';
import { ArrowLeft, Search, Bell, ShoppingCart } from 'lucide-react';
import { getNotifications } from '@/lib/socialApi';
import MobileQuickLinks from '@/components/MobileQuickLinks';

export default function TopBar() {
  const { page, navigate, goBack, country, setCountry, cartCount } = useApp();
  const pageHasOwnBackButton = ['product', 'local-product', 'command-center', 'shop'].includes(page);
  const [unreadCount, setUnreadCount] = useState(0);

  const refreshUnreadCount = useCallback(() => {
    void getNotifications()
      .then(result => setUnreadCount(result.notifications.filter(item => !item.read).length))
      .catch(() => setUnreadCount(0));
  }, []);

  useEffect(() => {
    refreshUnreadCount();
    window.addEventListener('nexora:notifications-updated', refreshUnreadCount);
    return () => window.removeEventListener('nexora:notifications-updated', refreshUnreadCount);
  }, [page, refreshUnreadCount]);

  return (
    <header className="sticky top-0 z-30 glass-strong border-b border-nexora-500/10 px-4 lg:px-6 py-3 flex items-center gap-3">
      {page !== 'home' && page !== 'messages' && !pageHasOwnBackButton && (
        <button
          onClick={goBack}
          aria-label="Retour à la page précédente"
          title="Retour"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full glass text-ink-100 transition hover:border-accent-blue/35 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent-blue"
        >
          <ArrowLeft size={18} />
        </button>
      )}
      <div className="lg:hidden flex items-center gap-2 shrink-0">
        <div className="w-8 h-8 rounded-lg bg-gradient-accent flex items-center justify-center">
          <span className="font-display font-bold text-white text-sm">N</span>
        </div>
        <h1 className="font-display font-bold text-base text-gradient">NEXORA</h1>
      </div>

      <button
        onClick={() => navigate('discover')}
        className="hidden md:flex items-center gap-2 bg-ink-800/60 hover:bg-ink-700/60 transition-colors rounded-full px-4 py-2 flex-1 max-w-md border border-nexora-500/10"
      >
        <Search size={16} className="text-ink-300" />
        <span className="text-sm text-ink-300">Rechercher des publications ou des créateurs…</span>
      </button>

      <div className="flex-1 md:hidden" />

      <div className="flex items-center gap-2 shrink-0">
        <div className="relative hidden sm:block">
          <select
            value={country.code}
            onChange={(e) => setCountry(e.target.value)}
            className="appearance-none bg-ink-800/60 hover:bg-ink-700/60 text-sm rounded-full pl-7 pr-6 py-2 border border-nexora-500/10 cursor-pointer text-ink-100 outline-none"
          >
            {countries.map((c) => (
              <option key={c.code} value={c.code} className="bg-ink-850 text-white">
                {c.flag} {c.nameFr} — {c.currency}
              </option>
            ))}
          </select>
          <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs pointer-events-none">{country.flag}</span>
        </div>

        <button
          onClick={() => navigate('notifications')}
          aria-label={unreadCount ? `${unreadCount} notifications non lues` : 'Notifications'}
          className="relative w-10 h-10 rounded-full glass hover:bg-ink-700/60 flex items-center justify-center transition-colors"
        >
          <Bell size={18} className="text-ink-100" />
          {unreadCount > 0 && <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-accent-pink px-1 text-[9px] font-bold text-white">{unreadCount > 99 ? '99+' : unreadCount}</span>}
        </button>

        <button
          onClick={() => navigate('cart')}
          aria-label={cartCount ? `Ouvrir le panier, ${cartCount} article${cartCount > 1 ? 's' : ''}` : 'Ouvrir le panier'}
          title="Ouvrir le panier"
          className="relative w-10 h-10 rounded-full glass hover:bg-ink-700/60 flex items-center justify-center transition-colors"
        >
          <ShoppingCart size={18} className="text-ink-100" />
          {cartCount > 0 && (
            <span className="absolute -top-0.5 -right-0.5 bg-accent-pink text-white text-[9px] font-bold rounded-full min-w-[18px] h-[18px] flex items-center justify-center px-1">
              {cartCount}
            </span>
          )}
        </button>
        <MobileQuickLinks className="relative md:hidden"/>
      </div>
    </header>
  );
}
