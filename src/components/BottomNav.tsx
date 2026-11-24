import { useApp } from '@/context/AppContext';
import { useUnreadMessageCount } from '@/hooks/useUnreadMessageCount';
import type { Page } from '@/types';
import { Home, Users, Plus, User, MessageCircle, ShoppingBag } from 'lucide-react';

const items: { page: Page; label: string; icon: typeof Home }[] = [
  { page: 'home', label: 'Accueil', icon: Home },
  { page: 'discover', label: 'Amis', icon: Users },
  { page: 'publish', label: 'Créer', icon: Plus },
  { page: 'marketplace', label: 'Boutique', icon: ShoppingBag },
  { page: 'messages', label: 'Messages', icon: MessageCircle },
  { page: 'profile', label: 'Profil', icon: User },
];

export default function BottomNav() {
  const { page, navigate } = useApp();
  const unreadCount=useUnreadMessageCount();

  return (
    <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-50 glass-strong border-t border-nexora-500/20">
      <div className="flex items-center justify-between px-1 py-1.5 safe-area">
        {items.map((item) => {
          const Icon = item.icon;
          const active = page === item.page;
          const isPublish = item.page === 'publish';

          if (isPublish) {
            return (
              <button
                key={item.page}
                onClick={() => navigate(item.page)}
                aria-current={active ? 'page' : undefined}
                className="flex min-w-0 flex-1 flex-col items-center justify-center -mt-5 px-0.5"
              >
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-accent shadow-lg glow-blue">
                  <Icon size={22} className="text-white" strokeWidth={2.5} />
                </div>
                <span className="text-[9px] text-ink-300 mt-1 font-medium">{item.label}</span>
              </button>
            );
          }

          return (
            <button
              key={item.page}
              onClick={() => navigate(item.page)}
              aria-current={active ? 'page' : undefined}
              className="relative flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 px-0.5 py-1.5"
            >
              <div className="relative">
                <Icon
                  size={22}
                  strokeWidth={active ? 2.5 : 2}
                  className={active ? 'text-accent-blue' : 'text-ink-300'}
                />
                {item.page === 'messages' && unreadCount > 0 && (
                  <span className="absolute -right-2 -top-2 flex h-4 min-w-4 items-center justify-center rounded-full bg-accent-pink px-1 text-[8px] font-bold text-white">
                    {unreadCount > 99 ? '99+' : unreadCount}
                  </span>
                )}
              </div>
              <span className={`whitespace-nowrap text-[8px] font-medium sm:text-[9px] ${active ? 'text-white' : 'text-ink-300'}`}>
                {item.label}
              </span>
              {active && <div className="absolute -top-0 w-8 h-0.5 rounded-full bg-accent-blue glow-blue" />}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
