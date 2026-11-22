import { useCallback, useEffect, useState } from 'react';
import { useApp } from '@/context/AppContext';
import { getNotifications, markAllNotificationsRead, markNotificationRead, type SocialNotification } from '@/lib/socialApi';
import { Heart, MessageCircle, UserPlus, CheckCircle2, Bell, Mail, RefreshCw } from 'lucide-react';

type Filter = 'all' | 'unread';

export default function Notifications() {
  const { navigate } = useApp();
  const [notifications, setNotifications] = useState<SocialNotification[]>([]);
  const [filter, setFilter] = useState<Filter>('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionError, setActionError] = useState('');
  const [updatingAll, setUpdatingAll] = useState(false);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const result = await getNotifications();
      setNotifications(result.notifications);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Les notifications ne peuvent pas être chargées.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);

  const unreadCount = notifications.filter(notification => !notification.read).length;
  const filtered = filter === 'all' ? notifications : notifications.filter(notification => !notification.read);

  async function openNotification(notification: SocialNotification) {
    setActionError('');
    if (!notification.read) {
      setNotifications(items => items.map(item => item.id === notification.id ? { ...item, read: true } : item));
      try {
        await markNotificationRead(notification.id);
        window.dispatchEvent(new Event('nexora:notifications-updated'));
      } catch {
        setNotifications(items => items.map(item => item.id === notification.id ? { ...item, read: false } : item));
        setActionError('Cette notification n’a pas pu être marquée comme lue. Réessayez.');
        return;
      }
    }
    if (notification.type === 'message') {
      navigate('messages', notification.conversationId ? { conversationId: notification.conversationId } : undefined);
    } else if (notification.type === 'follow' && notification.userId) {
      navigate('profile', { userId: notification.userId });
    } else if ((notification.type === 'like' || notification.type === 'comment') && notification.postId) {
      navigate('home', { postId: notification.postId });
    } else {
      navigate('home');
    }
  }

  async function markAllRead() {
    setUpdatingAll(true);
    setActionError('');
    setNotifications(items => items.map(item => ({ ...item, read: true })));
    try {
      await markAllNotificationsRead();
      window.dispatchEvent(new Event('nexora:notifications-updated'));
    } catch (failure) {
      setActionError(failure instanceof Error ? failure.message : 'Les notifications n’ont pas pu être mises à jour.');
      void refresh();
    } finally {
      setUpdatingAll(false);
    }
  }

  const iconFor = (type: string) => {
    if (type === 'like') return { icon: Heart, color: 'text-accent-pink bg-accent-pink/15' };
    if (type === 'comment') return { icon: MessageCircle, color: 'text-accent-blue bg-accent-blue/15' };
    if (type === 'follow') return { icon: UserPlus, color: 'text-accent-green bg-accent-green/15' };
    if (type === 'message') return { icon: Mail, color: 'text-accent-orange bg-accent-orange/15' };
    return { icon: Bell, color: 'text-nexora-400 bg-nexora-500/15' };
  };

  return (
    <div className="mx-auto max-w-2xl px-4 py-6 pb-24 lg:px-6 lg:pb-6">
      <div className="mb-6 flex items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-gradient">Notifications</h1>
          <p className="mt-1 text-xs text-ink-300">Événements réels de votre compte</p>
        </div>
        <div className="flex gap-2">
          {unreadCount > 0 && <button onClick={() => void markAllRead()} disabled={updatingAll} className="rounded-full glass px-3 py-2 text-xs text-ink-100 disabled:opacity-50">{updatingAll ? 'Mise à jour…' : 'Tout marquer lu'}</button>}
          <button onClick={() => void refresh()} aria-label="Actualiser" className="rounded-full glass p-2 text-ink-100"><RefreshCw size={16} /></button>
        </div>
      </div>

      <div className="mb-4 flex gap-2">
        <button onClick={() => setFilter('all')} className={`rounded-full px-3 py-1.5 text-sm ${filter === 'all' ? 'bg-gradient-accent text-white' : 'glass text-ink-200'}`}>Toutes</button>
        <button onClick={() => setFilter('unread')} className={`rounded-full px-3 py-1.5 text-sm ${filter === 'unread' ? 'bg-gradient-accent text-white' : 'glass text-ink-200'}`}>Non lues ({unreadCount})</button>
      </div>

      {error && <div role="alert" className="mb-4 rounded-xl border border-red-400/20 p-4 text-sm text-red-200">{error}<button onClick={() => void refresh()} className="ml-2 underline">Réessayer</button></div>}
      {actionError && <p role="alert" className="mb-4 rounded-xl border border-red-400/20 p-3 text-sm text-red-200">{actionError}</p>}
      {loading && <p role="status" className="py-12 text-center text-sm text-ink-300">Chargement des notifications…</p>}
      {!loading && !error && filtered.length === 0 && (
        <div className="py-20 text-center">
          <div className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-full bg-ink-700/40">
            <CheckCircle2 size={28} className="text-ink-300" />
          </div>
          <p className="text-ink-200">{filter === 'unread' ? 'Aucune notification non lue.' : 'Aucune notification pour le moment.'}</p>
        </div>
      )}
      <div className="space-y-2">
        {filtered.map(notification => {
          const { icon: Icon, color } = iconFor(notification.type);
          return (
            <button key={notification.id} onClick={() => void openNotification(notification)}
              className={`card flex w-full items-center gap-3 rounded-2xl p-4 text-left transition-all hover:border-nexora-500/30 ${!notification.read ? 'border-accent-blue/30 bg-accent-blue/5' : ''}`}>
              <div className="relative shrink-0">
                {notification.avatar
                  ? <img src={notification.avatar} alt="" className="h-11 w-11 rounded-full object-cover" />
                  : <div className={`flex h-11 w-11 items-center justify-center rounded-full ${color}`}><Icon size={20} /></div>}
                <div className={`absolute -bottom-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full border-2 border-ink-900 ${color}`}><Icon size={10} /></div>
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm text-white">
                  {notification.username && <span className="font-semibold">@{notification.username} </span>}
                  {notification.text}
                </p>
                <p className="mt-0.5 text-xs text-ink-300">{new Date(notification.time).toLocaleString()}</p>
              </div>
              {!notification.read && <div className="h-2 w-2 shrink-0 rounded-full bg-accent-blue" />}
            </button>
          );
        })}
      </div>
    </div>
  );
}
