import { useEffect, useState } from 'react';
import { useApp } from '@/context/AppContext';
import { useSocialPosts } from '@/hooks/useSocialPosts';
import { getSocialUsers, type SocialUser } from '@/lib/socialApi';
import { Search, Users, Video, Heart, MessageCircle, CheckCircle2 } from 'lucide-react';
import { formatNumber, formatPrice } from '@/data';
import type { Product } from '@/types';

type Tab = 'all' | 'friends' | 'posts' | 'creators';

export default function Discover() {
  const { navigate } = useApp();
  const [query, setQuery] = useState('');
  const [tab, setTab] = useState<Tab>('friends');
  const [users, setUsers] = useState<SocialUser[]>([]);
  const [usersLoading, setUsersLoading] = useState(true);
  const [usersError, setUsersError] = useState('');
  const { posts, loading: postsLoading, error: postsError, refresh } = useSocialPosts({ query });

  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      setUsersLoading(true);
      setUsersError('');
      void getSocialUsers(query,tab==='friends')
        .then(result => { if (!controller.signal.aborted) setUsers(result.users); })
        .catch(error => { if (!controller.signal.aborted) setUsersError(error instanceof Error ? error.message : 'Les profils ne peuvent pas être chargés.'); })
        .finally(() => { if (!controller.signal.aborted) setUsersLoading(false); });
    }, 180);
    return () => { controller.abort(); window.clearTimeout(timer); };
  }, [query,tab]);

  const visiblePosts = tab === 'creators'||tab==='friends' ? [] : posts;
  const visibleUsers = tab === 'posts' ? [] : tab==='creators'?users.filter(user=>user.isCreator):users;
  const hashtags = [...new Set(posts.flatMap(post => post.hashtags))].slice(0, 12);

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 pb-24 lg:px-6 lg:pb-6">
      <div className="mb-5"><h1 className="font-display text-2xl font-bold text-white">{tab==='friends'?'Amis':tab==='creators'?'Créateurs':'Découvrir'}</h1><p className="mt-1 text-sm text-ink-300">{tab==='friends'?'Retrouvez les comptes que vous suivez.':'Explorez les membres, créateurs et publications de NEXORA.'}</p></div>
      <div className="relative mb-5">
        <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-ink-300" />
        <input value={query} onChange={event => setQuery(event.target.value)} placeholder="Rechercher des publications ou des créateurs"
          className="w-full rounded-full border border-nexora-500/10 bg-ink-800/60 py-3 pl-11 pr-4 text-sm text-white outline-none focus:border-accent-blue/40" />
      </div>

      <div className="mb-5 flex gap-2">
        {([{ key: 'friends', label: 'Amis' }, { key: 'all', label: 'Tout' }, { key: 'posts', label: 'Publications' }, { key: 'creators', label: 'Créateurs' }] as { key: Tab; label: string }[]).map(item => (
          <button key={item.key} onClick={() => setTab(item.key)} className={`rounded-full px-4 py-2 text-sm ${tab === item.key ? 'bg-gradient-accent text-white' : 'glass text-ink-200'}`}>{item.label}</button>
        ))}
      </div>

      {hashtags.length > 0 && tab !== 'creators' && tab !== 'friends' && (
        <div className="mb-6 flex flex-wrap gap-2">
          {hashtags.map(tag => <button key={tag} onClick={() => setQuery(tag)} className="rounded-full bg-ink-800 px-3 py-1.5 text-xs text-accent-blue">#{tag}</button>)}
        </div>
      )}

      {(tab === 'all' || tab === 'posts') && (
        <section className="mb-8">
          <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-white"><Video size={16} className="text-accent-blue" /> Publications récentes</h2>
          {postsError && <div role="alert" className="rounded-xl border border-red-400/20 p-4 text-sm text-red-200">{postsError}<button onClick={() => void refresh()} className="ml-3 underline">Réessayer</button></div>}
          {postsLoading && <p className="py-8 text-center text-sm text-ink-300" role="status">Recherche des publications…</p>}
          {!postsLoading && !postsError && visiblePosts.length === 0 && <p className="py-8 text-center text-sm text-ink-300">Aucune publication trouvée.</p>}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {visiblePosts.map(post => (
              <button key={post.id} onClick={() => navigate('profile', { userId: post.userId })} className="card card-hover overflow-hidden rounded-2xl text-left">
                {post.mediaUrl ? (
                  post.mediaType === 'video'
                    ? <video src={post.mediaUrl} muted className="aspect-video w-full bg-black object-cover" />
                    : <img src={post.mediaUrl} alt="" className="aspect-video w-full object-cover" />
                ) : <div className="flex aspect-video items-center justify-center bg-gradient-to-br from-ink-800 to-nexora-900 px-5 text-center text-sm text-white">{post.caption}</div>}
                <div className="p-3">
                  <span className="text-xs text-accent-blue">@{post.username}</span>
                  <p className="mt-1 line-clamp-2 text-sm text-ink-100">{post.caption}</p>
                  <div className="mt-2 flex gap-3 text-xs text-ink-300">
                    <span><Heart size={12} className="mr-1 inline" />{formatNumber(post.likes)}</span>
                    <span><MessageCircle size={12} className="mr-1 inline" />{formatNumber(post.commentsCount)}</span>
                  </div>
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      {(tab === 'all' || tab === 'creators' || tab==='friends') && (
        <section>
          <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-white"><Users size={16} className="text-accent-green" /> {tab==='friends'?'Comptes que vous suivez':tab==='creators'?'Créateurs vidéo':'Membres et créateurs'}</h2>
          {usersError && <p role="alert" className="py-4 text-sm text-red-200">{usersError}</p>}
          {usersLoading && <p className="py-8 text-center text-sm text-ink-300" role="status">Recherche des profils…</p>}
          {!usersLoading && !usersError && visibleUsers.length === 0 && <p className="py-8 text-center text-sm text-ink-300">{tab==='friends'?'Vous ne suivez personne pour le moment.':tab==='creators'?'Aucun créateur trouvé.':'Aucun membre trouvé.'}</p>}
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4">
            {visibleUsers.map(user => (
              <button key={user.id} onClick={() => navigate('profile', { userId: user.id })} className="card card-hover rounded-2xl p-4 text-center">
                <img src={user.avatar} alt="" className="mx-auto mb-2 h-16 w-16 rounded-full border border-nexora-500/30 object-cover" />
                <span className="flex items-center justify-center gap-1 text-sm font-semibold text-white">{user.displayName}{user.isVerified && <CheckCircle2 size={13} className="text-accent-blue" />}</span>
                <span className="text-xs text-ink-300">@{user.username}</span>
                <span className="mt-1 block text-xs text-ink-200">{formatNumber(user.followers)} abonnés</span>
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

export function ProductCard({ product, onClick }: { product: Product; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="card card-hover group w-full cursor-pointer overflow-hidden rounded-2xl text-left">
      <div className="relative aspect-square overflow-hidden">
        <img src={product.images[0]} alt={product.name} className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105" />
        {product.oldPrice && <span className="absolute left-2 top-2 rounded-lg bg-accent-pink px-2 py-1 text-[10px] font-bold text-white">-{Math.round((1 - product.price / product.oldPrice) * 100)}%</span>}
      </div>
      <div className="p-3">
        <p className="mb-1 line-clamp-2 text-xs font-medium text-white">{product.name}</p>
        <p className="mb-1 flex items-center gap-1 text-xs text-ink-300">{product.shopName}{product.shopVerified && <CheckCircle2 size={10} className="text-accent-blue" />}</p>
        <p className="flex items-center gap-1.5"><span className="text-sm font-bold text-gradient-blue">{formatPrice(product.price, product.currency)}</span>{product.oldPrice && <span className="text-xs text-ink-400 line-through">{formatPrice(product.oldPrice, product.currency)}</span>}</p>
        <p className={`mt-1 text-[10px] ${product.availableForSale ?? product.stock > 0 ? 'text-emerald-300' : 'text-ink-400'}`}>
          {product.availableForSale ?? product.stock > 0 ? 'Disponible' : 'Épuisé'}
        </p>
      </div>
    </button>
  );
}
