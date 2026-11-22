import { useApp } from '@/context/AppContext';
import type { Page } from '@/types';
import { Home, Compass, PlusSquare, ShoppingBag, User, MessageCircle } from 'lucide-react';

const items: { page: Page; label: string; icon: typeof Home }[] = [
  { page: 'home', label: 'Accueil', icon: Home },
  { page: 'discover', label: 'Découvrir', icon: Compass },
  { page: 'publish', label: 'Publier', icon: PlusSquare },
  { page: 'marketplace', label: 'Boutique', icon: ShoppingBag },
  { page: 'messages', label: 'Chat', icon: MessageCircle },
  { page: 'profile', label: 'Profil', icon: User },
];

export default function BottomNav() {
  const { page, navigate, cartCount } = useApp();

  return (
    <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-50 glass-strong border-t border-nexora-500/20">
      <div className="flex items-center justify-around px-2 py-1.5 safe-area">
        {items.map((item) => {
          const Icon = item.icon;
          const active = page === item.page;
          const isPublish = item.page === 'publish';

          if (isPublish) {
            return (
              <button
                key={item.page}
                onClick={() => navigate(item.page)}
                className="flex flex-col items-center justify-center -mt-5"
              >
                <div className="w-12 h-12 rounded-2xl bg-gradient-accent flex items-center justify-center shadow-lg glow-blue">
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
              className="flex flex-col items-center justify-center gap-0.5 py-1.5 px-3 relative"
            >
              <div className="relative">
                <Icon
                  size={22}
                  strokeWidth={active ? 2.5 : 2}
                  className={active ? 'text-accent-blue' : 'text-ink-300'}
                />
                {item.page === 'marketplace' && cartCount > 0 && (
                  <span className="absolute -top-1.5 -right-2 bg-accent-pink text-white text-[8px] font-bold rounded-full min-w-[15px] h-[15px] flex items-center justify-center px-0.5">
                    {cartCount}
                  </span>
                )}
              </div>
              <span className={`text-[9px] font-medium ${active ? 'text-white' : 'text-ink-300'}`}>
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
