import { useState } from 'react';
import { useApp } from '@/context/AppContext';
import { adminStats, adminUsers, reports, products, shops, formatNumber } from '@/data';
import { Shield, Users, Store, DollarSign, Flag, Package, BarChart3, TrendingUp, TrendingDown, CheckCircle2, XCircle, Ban, Trash2, Eye, Settings } from 'lucide-react';

type AdminTab = 'dashboard' | 'users' | 'shops' | 'reports' | 'content' | 'settings';

export default function Admin() {
  const { showToast } = useApp();
  const [tab, setTab] = useState<AdminTab>('dashboard');

  const tabs: { key: AdminTab; label: string; icon: typeof Shield }[] = [
    { key: 'dashboard', label: 'Tableau de bord', icon: BarChart3 },
    { key: 'users', label: 'Utilisateurs', icon: Users },
    { key: 'shops', label: 'Boutiques', icon: Store },
    { key: 'reports', label: 'Signalements', icon: Flag },
    { key: 'content', label: 'Modération', icon: Package },
    { key: 'settings', label: 'Configuration', icon: Settings },
  ];

  const userStatusColors: Record<string, string> = {
    active: 'bg-accent-green/15 text-accent-green',
    suspended: 'bg-accent-orange/15 text-accent-orange',
    banned: 'bg-accent-red/15 text-accent-red',
  };
  const userStatusLabels: Record<string, string> = {
    active: 'Actif', suspended: 'Suspendu', banned: 'Banni',
  };

  return (
    <div className="max-w-6xl mx-auto px-4 lg:px-6 py-6 pb-24 lg:pb-6">
      <div className="flex items-center gap-3 mb-6">
        <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-accent-red to-accent-orange flex items-center justify-center">
          <Shield size={24} className="text-white" />
        </div>
        <div>
          <h1 className="text-2xl font-display font-bold text-gradient">Administration</h1>
          <p className="text-sm text-ink-300">Gestion de la plateforme NEXORA SOCIAL</p>
        </div>
      </div>

      <div className="flex gap-2 mb-6 overflow-x-auto scrollbar-hide">
        {tabs.map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              className={`flex items-center gap-2 px-4 py-2 rounded-full text-sm font-medium whitespace-nowrap transition-all ${
                tab === t.key ? 'bg-gradient-to-r from-accent-red to-accent-orange text-white' : 'glass text-ink-200 hover:text-white'
              }`}
            >
              <Icon size={16} /> {t.label}
            </button>
          );
        })}
      </div>

      {tab === 'dashboard' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
            {adminStats.map((s) => (
              <div key={s.label} className="card rounded-2xl p-4">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs text-ink-300">{s.label}</span>
                  <span className={`flex items-center gap-0.5 text-xs font-medium ${s.trend === 'up' ? 'text-accent-green' : 'text-accent-red'}`}>
                    {s.trend === 'up' ? <TrendingUp size={12} /> : <TrendingDown size={12} />}
                    {s.change}
                  </span>
                </div>
                <p className="text-xl font-bold text-white">{s.value}</p>
              </div>
            ))}
          </div>

          <div className="card rounded-2xl p-5">
            <h3 className="text-sm font-semibold text-white mb-4">Croissance mensuelle</h3>
            <div className="flex items-end gap-2 h-32">
              {[30, 45, 40, 55, 50, 65, 70, 85, 80, 95, 90, 100].map((h, i) => (
                <div key={i} className="flex-1 flex flex-col items-center gap-1">
                  <div className="w-full bg-gradient-to-t from-accent-red/60 to-accent-orange rounded-t-lg" style={{ height: `${h}%` }} />
                  <span className="text-[8px] text-ink-400">{['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'][i]}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="grid md:grid-cols-2 gap-4">
            <div className="card rounded-2xl p-5">
              <h3 className="text-sm font-semibold text-white mb-3 flex items-center gap-2">
                <Flag size={16} className="text-accent-red" /> Signalements récents
              </h3>
              <div className="space-y-2">
                {reports.filter(r => r.status === 'pending').slice(0, 3).map((r) => (
                  <div key={r.id} className="glass rounded-xl p-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-white font-medium">{r.target}</span>
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-accent-orange/15 text-accent-orange">En attente</span>
                    </div>
                    <p className="text-xs text-ink-300 mt-1">{r.reason} · par @{r.reporter}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="card rounded-2xl p-5">
              <h3 className="text-sm font-semibold text-white mb-3 flex items-center gap-2">
                <DollarSign size={16} className="text-accent-green" /> Revenus plateforme
              </h3>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between"><span className="text-ink-200">Commissions (5%)</span><span className="text-white font-medium">$1.13K</span></div>
                <div className="flex justify-between"><span className="text-ink-200">Abonnements</span><span className="text-white font-medium">$510</span></div>
                <div className="flex justify-between"><span className="text-ink-200">Publicités</span><span className="text-white font-medium">$287</span></div>
                <div className="h-px bg-nexora-500/15 my-2" />
                <div className="flex justify-between"><span className="font-semibold text-white">Total</span><span className="font-bold text-gradient">$1.93K</span></div>
              </div>
            </div>
          </div>
        </div>
      )}

      {tab === 'users' && (
        <div className="space-y-3">
          {adminUsers.map((u) => (
            <div key={u.id} className="card rounded-2xl p-4 flex items-center gap-3">
              <img src={u.avatar} alt="" className="w-11 h-11 rounded-full object-cover" />
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <p className="text-sm font-semibold text-white">@{u.username}</p>
                  <span className={`text-[10px] px-2 py-0.5 rounded-full ${userStatusColors[u.status]}`}>{userStatusLabels[u.status]}</span>
                </div>
                <p className="text-xs text-ink-300">{u.email} · {u.country}</p>
                <div className="flex items-center gap-2 mt-1">
                  <span className="text-[10px] text-ink-200">{u.role}</span>
                  <span className="text-[10px] text-nexora-300">{u.subscription}</span>
                </div>
              </div>
              <div className="flex gap-2 shrink-0">
                <button onClick={() => showToast('Profil utilisateur consulté', 'info')} className="w-9 h-9 rounded-xl glass flex items-center justify-center hover:bg-ink-700/60">
                  <Eye size={16} className="text-ink-100" />
                </button>
                {u.status === 'active' ? (
                  <button onClick={() => showToast('Utilisateur suspendu', 'error')} className="w-9 h-9 rounded-xl bg-accent-orange/15 flex items-center justify-center hover:bg-accent-orange/25">
                    <Ban size={16} className="text-accent-orange" />
                  </button>
                ) : (
                  <button onClick={() => showToast('Utilisateur réactivé')} className="w-9 h-9 rounded-xl bg-accent-green/15 flex items-center justify-center hover:bg-accent-green/25">
                    <CheckCircle2 size={16} className="text-accent-green" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'shops' && (
        <div className="grid md:grid-cols-2 gap-3">
          {shops.map((s) => (
            <div key={s.id} className="card rounded-2xl p-4 flex items-center gap-3">
              <img src={s.avatar} alt="" className="w-12 h-12 rounded-xl object-cover" />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-white">{s.name}</p>
                <p className="text-xs text-ink-300">{s.country} · {formatNumber(s.productCount)} produits · {formatNumber(s.salesCount)} ventes</p>
                <div className="flex items-center gap-2 mt-1">
                  <span className="text-[10px] text-accent-orange">★ {s.rating}</span>
                  {s.isVerified && <span className="text-[10px] text-accent-blue">Vérifiée</span>}
                </div>
              </div>
              <button onClick={() => showToast('Actions boutique — mode démonstration', 'info')} className="w-9 h-9 rounded-xl glass flex items-center justify-center hover:bg-ink-700/60 shrink-0">
                <Settings size={16} className="text-ink-100" />
              </button>
            </div>
          ))}
        </div>
      )}

      {tab === 'reports' && (
        <div className="space-y-3">
          {reports.map((r) => (
            <div key={r.id} className="card rounded-2xl p-4 flex items-center gap-3">
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                r.status === 'pending' ? 'bg-accent-orange/15' : r.status === 'resolved' ? 'bg-accent-green/15' : 'bg-ink-700/40'
              }`}>
                <Flag size={18} className={r.status === 'pending' ? 'text-accent-orange' : r.status === 'resolved' ? 'text-accent-green' : 'text-ink-300'} />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <p className="text-sm font-medium text-white">{r.target}</p>
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-nexora-500/15 text-nexora-300">{r.type}</span>
                </div>
                <p className="text-xs text-ink-300 mt-0.5">{r.reason} · par @{r.reporter} · {r.date}</p>
              </div>
              {r.status === 'pending' && (
                <div className="flex gap-2 shrink-0">
                  <button onClick={() => showToast('Signalement résolu')} className="w-9 h-9 rounded-xl bg-accent-green/15 flex items-center justify-center hover:bg-accent-green/25">
                    <CheckCircle2 size={16} className="text-accent-green" />
                  </button>
                  <button onClick={() => showToast('Signalement rejeté', 'info')} className="w-9 h-9 rounded-xl bg-ink-700/60 flex items-center justify-center hover:bg-ink-600/60">
                    <XCircle size={16} className="text-ink-200" />
                  </button>
                </div>
              )}
              {r.status !== 'pending' && (
                <span className={`text-xs px-3 py-1 rounded-full ${r.status === 'resolved' ? 'bg-accent-green/15 text-accent-green' : 'bg-ink-700/40 text-ink-300'}`}>
                  {r.status === 'resolved' ? 'Résolu' : 'Rejeté'}
                </span>
              )}
            </div>
          ))}
        </div>
      )}

      {tab === 'content' && (
        <div className="space-y-3">
          {products.slice(0, 6).map((p) => (
            <div key={p.id} className="card rounded-2xl p-4 flex items-center gap-3">
              <img src={p.images[0]} alt="" className="w-12 h-12 rounded-xl object-cover" />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-white truncate">{p.name}</p>
                <p className="text-xs text-ink-300">{p.shopName} · {p.category}</p>
              </div>
              <button onClick={() => showToast('Contenu approuvé')} className="w-9 h-9 rounded-xl bg-accent-green/15 flex items-center justify-center hover:bg-accent-green/25">
                <CheckCircle2 size={16} className="text-accent-green" />
              </button>
              <button onClick={() => showToast('Contenu supprimé', 'error')} className="w-9 h-9 rounded-xl bg-accent-red/15 flex items-center justify-center hover:bg-accent-red/25">
                <Trash2 size={16} className="text-accent-red" />
              </button>
            </div>
          ))}
        </div>
      )}

      {tab === 'settings' && (
        <div className="space-y-4">
          <div className="card rounded-2xl p-5">
            <h3 className="text-sm font-semibold text-white mb-4">Catégories de produits</h3>
            <div className="flex flex-wrap gap-2">
              {['Mode', 'Tech', 'Beauté', 'Alimentation', 'Chaussures', 'Accessoires', 'Maison', 'Décoration', 'Santé'].map((c) => (
                <span key={c} className="px-3 py-1.5 rounded-full bg-ink-700/40 text-xs text-ink-100">{c}</span>
              ))}
              <button onClick={() => showToast('Ajout de catégorie — mode démonstration', 'info')} className="px-3 py-1.5 rounded-full border border-dashed border-nexora-500/30 text-xs text-accent-blue">+ Ajouter</button>
            </div>
          </div>

          <div className="card rounded-2xl p-5">
            <h3 className="text-sm font-semibold text-white mb-4">Pays & devises</h3>
            <div className="grid md:grid-cols-2 gap-2">
              {['🇨🇮 Côte d\'Ivoire — USD', '🇸🇳 Sénégal — USD', '🇨🇲 Cameroun — USD', '🇳🇬 Nigeria — USD', '🇬🇭 Ghana — USD', '🇫🇷 France — USD', '🇺🇸 États-Unis — USD', '🇬🇧 Royaume-Uni — USD'].map((c) => (
                <div key={c} className="glass rounded-xl p-3 flex items-center justify-between">
                  <span className="text-xs text-ink-100">{c}</span>
                  <span className="text-[10px] text-accent-green">Actif</span>
                </div>
              ))}
            </div>
          </div>

          <div className="card rounded-2xl p-5">
            <h3 className="text-sm font-semibold text-white mb-4">Tarifs des abonnements</h3>
            <div className="space-y-2 text-sm">
              {['SOCIAL BASIC — Gratuit', 'SOCIAL PREMIUM — $7.99/mois', 'PRO SELLER — $15.99/mois', 'BUSINESS VIP — $24.99/mois'].map((t) => (
                <div key={t} className="glass rounded-xl p-3 flex items-center justify-between">
                  <span className="text-ink-100">{t}</span>
                  <button onClick={() => showToast('Édition de tarif — mode démonstration', 'info')} className="text-xs text-accent-blue">Modifier</button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
