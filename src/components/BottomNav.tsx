import { useApp } from '@/context/AppContext';
import { useUnreadMessageCount } from '@/hooks/useUnreadMessageCount';
import type { Page } from '@/types';
import { Home, Users, Plus, User, MessageCircle, ShoppingBag, Clapperboard } from 'lucide-react';

const items: { page: Page; label: string; icon: typeof Home }[] = [
  { page: 'home', label: 'Accueil', icon: Home },
  { page: 'discover', label: 'Amis', icon: Users },
  { page: 'publish', label: 'Créer', icon: Plus },
  { page: 'ai-video-studio', label: 'AI Video', icon: Clapperboard },
  { page: 'marketplace', label: 'Boutique', icon: ShoppingBag },
  { page: 'messages', label: 'Messages', icon: MessageCircle },
  { page: 'profile', label: 'Profil', icon: User },
];

export default function BottomNav() {
  const { page, navigate } = useApp();
  const unreadCount=useUnreadMessageCount();

  return (
    <nav aria-label="Navigation principale" className="fixed bottom-0 left-0 right-0 z-50 border-t border-white/[.07] bg-[#080d19]/90 shadow-[0_-12px_40px_rgba(0,0,0,0.32)] backdrop-blur-2xl lg:hidden">
      <div className="safe-area flex items-center justify-between px-1 py-1.5">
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
               aria-label={item.page === 'ai-video-studio' ? 'AI Video Studio' : item.label}
               title={item.page === 'ai-video-studio' ? 'AI Video Studio' : item.label}
                className="group -mt-5 flex min-h-12 min-w-0 flex-1 flex-col items-center justify-center px-0.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent-blue"
              >
                <div className={`flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-blue shadow-lg transition-all duration-300 group-hover:-translate-y-0.5 group-active:scale-95 ${active ? 'glow-blue' : 'shadow-black/20'}`}>
                  <Icon size={22} className="text-ink-950" strokeWidth={2.5} />
                </div>
                <span className={`mt-1 text-[9px] font-semibold transition-colors ${active ? 'text-white' : 'text-ink-300 group-hover:text-ink-100'}`}>{item.label}</span>
              </button>
            );
          }

          return (
            <button
              key={item.page}
              onClick={() => navigate(item.page)}
              aria-current={active ? 'page' : undefined}
              aria-label={item.page === 'ai-video-studio' ? 'AI Video Studio' : item.label}
              title={item.page === 'ai-video-studio' ? 'AI Video Studio' : item.label}
              className="group relative flex min-h-12 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-xl px-0.5 py-1.5 transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent-blue"
            >
              <div className={`relative rounded-xl p-1 transition-all duration-300 group-active:scale-90 ${active ? 'bg-accent-blue/10 shadow-[0_0_20px_rgba(0,212,255,0.08)]' : 'group-hover:bg-white/[.04]'}`}>
                <Icon
                  size={22}
                  strokeWidth={active ? 2.5 : 2}
                  className={`transition-all duration-300 ${active ? 'scale-105 text-accent-blue' : 'text-ink-300 group-hover:text-white'}`}
                />
                {item.page === 'messages' && unreadCount > 0 && (
                  <span className="absolute -right-2 -top-2 flex h-4 min-w-4 items-center justify-center rounded-full bg-accent-pink px-1 text-[8px] font-bold text-white">
                    {unreadCount > 99 ? '99+' : unreadCount}
                  </span>
                )}
              </div>
              <span className={`whitespace-nowrap text-[8px] font-semibold transition-colors sm:text-[9px] ${active ? 'text-white' : 'text-ink-300 group-hover:text-ink-100'}`}>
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
