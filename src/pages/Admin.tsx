import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle, BarChart3, BellOff, CreditCard, Flag, RefreshCw, Search, Shield,
  UserRound, Users, WalletCards,
} from 'lucide-react';
import { getAdminOverview, getAdminUsers, type AdminCounts, type AdminUser } from '@/lib/adminApi';

type AdminTab = 'overview' | 'users' | 'services';

function number(value: number) {
  return new Intl.NumberFormat('fr-FR').format(value);
}

function dateLabel(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleDateString('fr-FR');
}

export default function Admin() {
  const [tab, setTab] = useState<AdminTab>('overview');
  const [counts, setCounts] = useState<AdminCounts | null>(null);
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [usersLoading, setUsersLoading] = useState(false);
  const [error, setError] = useState('');
  const [usersError, setUsersError] = useState('');

  const refresh = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const result = await getAdminOverview();
      setCounts(result.counts);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Les statistiques réelles ne peuvent pas être chargées.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);
  useEffect(() => {
    if (tab !== 'users') return;
    let cancelled = false;
    const timer = window.setTimeout(() => {
      setUsersLoading(true);
      setUsersError('');
      void getAdminUsers(search)
        .then(result => { if (!cancelled) setUsers(result.users); })
        .catch(failure => { if (!cancelled) setUsersError(failure instanceof Error ? failure.message : 'Les comptes ne peuvent pas être chargés.'); })
        .finally(() => { if (!cancelled) setUsersLoading(false); });
    }, 180);
    return () => { cancelled = true; window.clearTimeout(timer); };
  }, [search, tab]);

  const cards = [
    { label: 'Comptes', value: counts?.users, icon: Users },
    { label: 'Vendeurs', value: counts?.sellers, icon: UserRound },
    { label: 'Publications', value: counts?.posts, icon: BarChart3 },
    { label: 'Commentaires', value: counts?.comments, icon: Flag },
    { label: 'Messages', value: counts?.messages, icon: BellOff },
    { label: 'Abonnements sociaux', value: counts?.follows, icon: Users },
  ];
  const tabs: Array<{ id: AdminTab; label: string }> = [
    { id: 'overview', label: 'Vue d’ensemble' },
    { id: 'users', label: 'Comptes' },
    { id: 'services', label: 'Fonctions non connectées' },
  ];

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 pb-24 lg:px-6 lg:pb-6">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-accent-red to-accent-orange"><Shield size={24} className="text-white" /></div>
          <div><h1 className="font-display text-2xl font-bold text-gradient">Administration</h1><p className="text-sm text-ink-300">Données réelles · accès réservé aux administrateurs</p></div>
        </div>
        <button onClick={() => void refresh()} disabled={loading} className="inline-flex items-center gap-2 rounded-xl glass px-4 py-2.5 text-sm text-white disabled:opacity-50"><RefreshCw size={15} className={loading ? 'animate-spin' : ''} /> Actualiser</button>
      </div>

      {error && <div role="alert" className="mb-5 rounded-2xl border border-red-400/20 p-4 text-sm text-red-200">{error}<button onClick={() => void refresh()} className="ml-2 underline">Réessayer</button></div>}
      {loading && !counts && <p role="status" className="py-10 text-center text-sm text-ink-300">Chargement des indicateurs réels…</p>}

      <div className="mb-6 flex gap-2 overflow-x-auto scrollbar-hide">
        {tabs.map(item => <button key={item.id} onClick={() => setTab(item.id)} className={`shrink-0 rounded-full px-4 py-2 text-sm ${tab === item.id ? 'bg-gradient-to-r from-accent-red to-accent-orange text-white' : 'glass text-ink-200'}`}>{item.label}</button>)}
      </div>

      {tab === 'overview' && (
        <>
          <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-3">
            {cards.map(({ label, value, icon: Icon }) => <div key={label} className="card rounded-2xl p-4">
              <div className="flex items-center justify-between gap-2"><span className="text-xs text-ink-300">{label}</span><Icon size={15} className="text-accent-blue" /></div>
              <p className="mt-2 text-xl font-bold text-white">{value === undefined ? '—' : number(value)}</p>
            </div>)}
          </div>
          <div className="card rounded-2xl p-5">
            <h2 className="text-sm font-semibold text-white">Limites actuelles de l’administration</h2>
            <p className="mt-2 text-sm leading-relaxed text-ink-300">Les comptes et volumes affichés viennent de PostgreSQL. Aucun chiffre de revenu, rapport, bannissement ou modération n’est inventé : ces services n’ont pas encore de registre réel connecté.</p>
            <button onClick={() => setTab('services')} className="mt-4 text-sm text-accent-blue">Voir les fonctions indisponibles</button>
          </div>
        </>
      )}

      {tab === 'users' && (
        <section>
          <label className="relative mb-4 block">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-300" />
            <input value={search} onChange={event => setSearch(event.target.value)} placeholder="Rechercher un nom ou un identifiant"
              className="w-full rounded-xl border border-nexora-500/10 bg-ink-800/60 py-3 pl-10 pr-4 text-sm text-white outline-none focus:border-accent-blue/40" />
          </label>
          {usersError && <div role="alert" className="mb-4 rounded-xl border border-red-400/20 p-4 text-sm text-red-200">{usersError}</div>}
          {usersLoading && <p role="status" className="py-8 text-center text-sm text-ink-300">Recherche des comptes…</p>}
          {!usersLoading && !usersError && users.length === 0 && <div className="card rounded-2xl py-12 text-center text-sm text-ink-300">Aucun compte trouvé.</div>}
          {!usersLoading && users.length > 0 && <div className="space-y-2">
            {users.map(user => <article key={user.id} className="card flex min-w-0 items-center gap-3 rounded-2xl p-4">
              <img src={user.avatar} alt="" className="h-10 w-10 shrink-0 rounded-full object-cover" />
              <div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold text-white">{user.displayName}</p><p className="truncate text-xs text-ink-300">@{user.username || 'identifiant non défini'} · {user.role}</p></div>
              <span className="shrink-0 text-xs text-ink-400">{dateLabel(user.createdAt)}</span>
            </article>)}
            <p className="pt-2 text-center text-xs text-ink-400">Liste limitée aux 50 comptes les plus récents. Les actions de sanction ne sont pas activées.</p>
          </div>}
        </section>
      )}

      {tab === 'services' && (
        <section>
          <p className="mb-4 text-sm leading-relaxed text-ink-300">Ces fonctions ne sont pas connectées à un stockage ou prestataire réel. Elles restent désactivées au lieu d’afficher de fausses confirmations.</p>
          <div className="grid gap-3 md:grid-cols-2">
            <UnavailableCard icon={Flag} title="Signalements et modération" detail="Aucun registre de signalements ni outil de revue n’est configuré." />
            <UnavailableCard icon={Shield} title="Suspension de comptes" detail="Aucun système d’état de compte ou journal de sanctions n’est configuré." />
            <UnavailableCard icon={CreditCard} title="Tarifs et abonnements" detail="Aucun prestataire de facturation ni plan payant actif n’est connecté." />
            <UnavailableCard icon={WalletCards} title="Revenus et portefeuille" detail="Aucun registre de paiements confirmé n’est disponible." />
          </div>
        </section>
      )}
    </div>
  );
}

function UnavailableCard({ icon: Icon, title, detail }: { icon: typeof Flag; title: string; detail: string }) {
  return <article className="card flex items-start gap-3 rounded-2xl p-5">
    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent-orange/10 text-accent-orange"><Icon size={18} /></div>
    <div className="min-w-0"><h2 className="text-sm font-semibold text-white">{title}</h2><p className="mt-1 text-xs leading-relaxed text-ink-300">{detail}</p><span className="mt-3 inline-flex items-center gap-1.5 text-[10px] font-medium text-accent-orange"><AlertTriangle size={12} /> Indisponible</span></div>
  </article>;
}
