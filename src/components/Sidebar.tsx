import { useApp } from '@/context/AppContext';
import type { Page } from '@/types';
import { plans, statusLabels } from '../../shared/subscriptions';
import { useUnreadMessageCount } from '@/hooks/useUnreadMessageCount';
import { Home, Users, Plus, ShoppingBag, MessageCircle, User, Wallet, Store, Bot, Shield, Crown, Settings, Network, Video, Clapperboard } from 'lucide-react';

interface NavItem {
  page: Page;
  label: string;
  icon: typeof Home;
  badge?: number;
}

const navItems: NavItem[] = [
  { page: 'home', label: 'Accueil', icon: Home },
  { page: 'discover', label: 'Amis', icon: Users },
  { page: 'publish', label: 'Créer', icon: Plus },
  { page: 'ai-video-studio', label: 'AI Video Studio', icon: Clapperboard },
  { page: 'marketplace', label: 'Boutique', icon: ShoppingBag },
  { page: 'messages', label: 'Messages', icon: MessageCircle },
  { page: 'profile', label: 'Profil', icon: User },
];

const secondaryItems: NavItem[] = [
  { page: 'creator-studio', label: 'Studio Créateur', icon: Video },
  { page: 'subscriptions', label: 'Abonnements', icon: Crown },
  { page: 'wallet', label: 'NexWallet', icon: Wallet },
  { page: 'seller-studio', label: 'Studio Vendeur', icon: Store },
  { page: 'nexora-ai', label: 'NEXORA AI', icon: Bot },
  { page: 'command-center', label: 'Command Center', icon: Network },
  { page: 'admin', label: 'Administration', icon: Shield },
  { page: 'settings', label: 'Paramètres', icon: Settings },
];

export default function Sidebar() {
  const { page, navigate, cartCount, currentUser, subscription, subscriptionLoading } = useApp();
  const unreadCount=useUnreadMessageCount();
  const isActive = (p: Page) => page === p;
  const visibleSecondaryItems = secondaryItems.filter((item) => {
    if (item.page === 'admin') return currentUser?.isAdmin;
    if (item.page === 'command-center') return currentUser?.isAdmin || subscription?.access.commandCenter;
    if (item.page === 'seller-studio') return currentUser?.isSeller || currentUser?.isAdmin || subscription?.access.sellerStudio;
    return true;
  });

  return (
    <aside className="hidden lg:flex flex-col w-64 shrink-0 h-screen sticky top-0 overflow-y-auto glass-strong border-r border-nexora-500/15 p-4 z-40">
      <div className="flex items-center gap-2.5 px-2 py-4 mb-2">
        <div className="w-10 h-10 rounded-xl bg-gradient-accent flex items-center justify-center shadow-lg glow-blue">
          <span className="font-display font-bold text-white text-lg">N</span>
        </div>
        <div>
          <h1 className="font-display font-bold text-lg leading-none text-gradient">NEXORA</h1>
          <p className="text-[10px] text-ink-300 tracking-widest font-medium">SOCIAL</p>
        </div>
      </div>

      <nav className="flex flex-col gap-1 mt-2">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = isActive(item.page);
          return (
            <button
              key={item.page}
              onClick={() => navigate(item.page)}
              aria-current={active ? 'page' : undefined}
              className={`group flex items-center gap-3 rounded-xl border px-3 py-2.5 transition-all duration-300 focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent-blue ${
                active
                  ? 'border-accent-blue/15 bg-gradient-to-r from-accent-blue/10 via-blue-600/5 to-transparent text-white shadow-[inset_0_0_22px_rgba(0,212,255,0.035)]'
                  : 'border-transparent text-ink-200 hover:bg-ink-700/40 hover:text-white'
              }`}
            >
              <div className={`relative rounded-lg p-1 transition-all duration-300 group-hover:-translate-y-0.5 ${active ? 'bg-accent-blue/10 text-accent-blue shadow-[0_0_20px_rgba(0,212,255,0.12)]' : ''}`}>
                <Icon size={19} strokeWidth={active ? 2.5 : 2} className="transition-transform duration-300 group-active:scale-90"/>
                {item.page === 'messages' && unreadCount > 0 && (
                  <span className="absolute -right-2 -top-2 flex h-4 min-w-4 items-center justify-center rounded-full bg-accent-pink px-1 text-[9px] font-bold text-white">
                    {unreadCount > 99 ? '99+' : unreadCount}
                  </span>
                )}
                {item.page === 'marketplace' && cartCount > 0 && (
                  <span className="absolute -right-2 -top-2 flex h-4 min-w-4 items-center justify-center rounded-full bg-accent-pink px-1 text-[9px] font-bold text-white">
                    {cartCount > 99 ? '99+' : cartCount}
                  </span>
                )}
              </div>
              <span className="text-sm font-medium">{item.label}</span>
              {active && <div className="ml-auto w-1.5 h-1.5 rounded-full bg-accent-blue glow-blue" />}
            </button>
          );
        })}
      </nav>

      <div className="h-px bg-nexora-500/15 my-3" />

      <nav className="flex flex-col gap-1">
        {visibleSecondaryItems.map((item) => {
          const Icon = item.icon;
          const active = isActive(item.page);
          return (
            <button
              key={item.page}
              onClick={() => navigate(item.page)}
              aria-current={active ? 'page' : undefined}
              className={`group flex items-center gap-3 rounded-xl border px-3 py-2.5 transition-all duration-300 focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent-blue ${
                active
                  ? 'border-accent-blue/15 bg-gradient-to-r from-accent-blue/10 via-blue-600/5 to-transparent text-white'
                  : 'border-transparent text-ink-200 hover:bg-ink-700/40 hover:text-white'
              }`}
            >
              <div className={`relative rounded-lg p-1 transition-all duration-300 group-hover:-translate-y-0.5 ${active ? 'bg-accent-blue/10 text-accent-blue shadow-[0_0_20px_rgba(0,212,255,0.12)]' : ''}`}>
                <Icon size={19} strokeWidth={active ? 2.5 : 2} className="transition-transform duration-300 group-active:scale-90"/>
              </div>
              <span className="text-sm font-medium">{item.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="mt-auto">
        <div className="card p-3 rounded-xl">
          <div className="flex items-center gap-2 mb-2">
            <div className="w-8 h-8 rounded-lg bg-gradient-purple flex items-center justify-center">
              <Crown size={16} className="text-white" />
            </div>
            <div>
              <p className="text-xs font-semibold text-white">{subscription ? plans.find(plan => plan.id === subscription.effectivePlanId)?.name : subscriptionLoading ? 'Chargement de l’offre…' : 'État non disponible'}</p>
              <p className="text-[10px] text-ink-300">{currentUser?.displayName}</p>
            </div>
          </div>
          <p className="text-[10px] text-ink-300">{subscription?.testPlanId ? 'Palier de test interne · sans paiement' : subscription ? statusLabels[subscription.status] : 'Votre accès reste inchangé'}</p>
        </div>
      </div>
    </aside>
  );
}
