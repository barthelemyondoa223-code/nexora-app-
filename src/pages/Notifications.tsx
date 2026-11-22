import { useState } from 'react';
import { useApp } from '@/context/AppContext';
import { notifications } from '@/data';
import { Heart, MessageCircle, UserPlus, ShoppingBag, CreditCard, Settings, CheckCircle2 } from 'lucide-react';

export default function Notifications() {
  const { navigate } = useApp();
  const [filter, setFilter] = useState<'all' | 'unread'>('all');

  const filtered = filter === 'all' ? notifications : notifications.filter(n => !n.read);

  const iconFor = (type: string) => {
    const map: Record<string, { icon: typeof Heart; color: string }> = {
      like: { icon: Heart, color: 'text-accent-pink bg-accent-pink/15' },
      comment: { icon: MessageCircle, color: 'text-accent-blue bg-accent-blue/15' },
      follow: { icon: UserPlus, color: 'text-accent-green bg-accent-green/15' },
      order: { icon: ShoppingBag, color: 'text-accent-orange bg-accent-orange/15' },
      payment: { icon: CreditCard, color: 'text-accent-green bg-accent-green/15' },
      system: { icon: Settings, color: 'text-nexora-400 bg-nexora-500/15' },
    };
    return map[type] || map.system;
  };

  return (
    <div className="max-w-2xl mx-auto px-4 lg:px-6 py-6 pb-24 lg:pb-6">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-display font-bold text-gradient">Notifications</h1>
        <div className="flex gap-2">
          <button
            onClick={() => setFilter('all')}
            className={`px-3 py-1.5 rounded-full text-sm font-medium transition-all ${filter === 'all' ? 'bg-gradient-accent text-white' : 'glass text-ink-200'}`}
          >
            Toutes
          </button>
          <button
            onClick={() => setFilter('unread')}
            className={`px-3 py-1.5 rounded-full text-sm font-medium transition-all ${filter === 'unread' ? 'bg-gradient-accent text-white' : 'glass text-ink-200'}`}
          >
            Non lues ({notifications.filter(n => !n.read).length})
          </button>
        </div>
      </div>

      <div className="space-y-2">
        {filtered.map((n) => {
          const { icon: Icon, color } = iconFor(n.type);
          return (
            <button
              key={n.id}
              onClick={() => n.link && navigate(n.link)}
              className={`w-full card rounded-2xl p-4 flex items-center gap-3 text-left transition-all hover:border-nexora-500/30 ${
                !n.read ? 'border-accent-blue/30 bg-accent-blue/5' : ''
              }`}
            >
              <div className="relative shrink-0">
                {n.avatar ? (
                  <img src={n.avatar} alt={n.username} onClick={(e) => { if (n.userId) { e.stopPropagation(); navigate('profile', { userId: n.userId }); } }} className="w-11 h-11 rounded-full object-cover cursor-pointer hover:ring-2 hover:ring-accent-blue/50 transition-all" />
                ) : (
                  <div className={`w-11 h-11 rounded-full flex items-center justify-center ${color}`}>
                    <Icon size={20} />
                  </div>
                )}
                <div className={`absolute -bottom-1 -right-1 w-5 h-5 rounded-full flex items-center justify-center ${color} border-2 border-ink-900`}>
                  <Icon size={10} />
                </div>
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm text-white">
                  {n.username && <span className="font-semibold cursor-pointer hover:text-accent-blue transition-colors" onClick={(e) => { if (n.userId) { e.stopPropagation(); navigate('profile', { userId: n.userId }); } }}>@{n.username} </span>}
                  {n.text}
                </p>
                <p className="text-xs text-ink-300 mt-0.5">{n.time}</p>
              </div>
              {!n.read && <div className="w-2 h-2 rounded-full bg-accent-blue shrink-0" />}
            </button>
          );
        })}
      </div>

      {filtered.length === 0 && (
        <div className="text-center py-20">
          <div className="w-16 h-16 rounded-full bg-ink-700/40 flex items-center justify-center mx-auto mb-3">
            <CheckCircle2 size={28} className="text-ink-300" />
          </div>
          <p className="text-ink-200">Tout est à jour!</p>
        </div>
      )}
    </div>
  );
}
