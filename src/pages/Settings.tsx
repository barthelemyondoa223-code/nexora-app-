import { useCallback, useEffect, useState } from 'react';
import { useClerk } from '@clerk/react';
import ProfileEditor from '@/components/ProfileEditor';
import { useApp } from '@/context/AppContext';
import { countries } from '@/data';
import { plans } from '../../shared/subscriptions';
import {
  Bell, ChevronRight, Crown, Globe, Lock, LogOut, MessageCircle,
  Moon, Shield, User,
} from 'lucide-react';
import {
  getNotificationPreferences, updateNotificationPreferences,
  type NotificationPreferences,
} from '@/lib/preferencesApi';

type PreferenceKey = keyof NotificationPreferences;

const notificationOptions: Array<{ key: PreferenceKey; label: string; icon: typeof Bell }> = [
  { key: 'likes', label: 'Mentions J’aime', icon: Bell },
  { key: 'comments', label: 'Commentaires', icon: MessageCircle },
  { key: 'follows', label: 'Nouveaux abonnés', icon: User },
  { key: 'messages', label: 'Nouveaux messages', icon: MessageCircle },
];

export default function Settings() {
  const { navigate, country, setCountry, showToast, logout, currentUser, subscription } = useApp();
  const { openUserProfile } = useClerk();
  const [editingProfile, setEditingProfile] = useState(false);
  const [preferences, setPreferences] = useState<NotificationPreferences | null>(null);
  const [loadingPreferences, setLoadingPreferences] = useState(true);
  const [saving, setSaving] = useState<PreferenceKey | null>(null);
  const [error, setError] = useState('');
  const [signingOut, setSigningOut] = useState(false);

  const loadPreferences = useCallback(async () => {
    setLoadingPreferences(true);
    setError('');
    try {
      setPreferences((await getNotificationPreferences()).preferences);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Les préférences ne peuvent pas être chargées.');
    } finally {
      setLoadingPreferences(false);
    }
  }, []);

  useEffect(() => { void loadPreferences(); }, [loadPreferences]);

  async function togglePreference(key: PreferenceKey) {
    if (!preferences || saving) return;
    const previous = preferences;
    const value = !previous[key];
    setPreferences({ ...previous, [key]: value });
    setSaving(key);
    setError('');
    try {
      setPreferences((await updateNotificationPreferences({ [key]: value })).preferences);
    } catch (failure) {
      setPreferences(previous);
      setError(failure instanceof Error ? failure.message : 'Le réglage n’a pas été enregistré.');
    } finally {
      setSaving(null);
    }
  }

  async function handleCountryChange(code: string) {
    await setCountry(code);
  }

  async function handleLogout() {
    setSigningOut(true);
    try {
      await logout();
    } catch {
      showToast('Déconnexion impossible. Réessayez.', 'error');
      setSigningOut(false);
    }
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-6 pb-24 lg:px-6 lg:pb-6">
      <h1 className="mb-6 font-display text-2xl font-bold text-gradient">Paramètres</h1>
      {editingProfile && <ProfileEditor onClose={() => setEditingProfile(false)} />}
      {error && <div role="alert" className="mb-5 rounded-xl border border-red-400/20 p-3 text-sm text-red-200">{error}<button onClick={() => void loadPreferences()} className="ml-2 underline">Réessayer</button></div>}

      <section className="mb-6">
        <h2 className="mb-3 px-1 text-xs font-semibold uppercase tracking-wider text-ink-300">Compte</h2>
        <div className="card overflow-hidden rounded-2xl">
          <button onClick={() => setEditingProfile(true)} className="flex w-full items-center gap-3 p-4 text-left transition-colors hover:bg-ink-700/30">
            <SettingIcon icon={User} /><span className="flex-1 text-sm text-white">Informations personnelles</span><ChevronRight size={17} className="text-ink-400" />
          </button>
          <button onClick={() => openUserProfile()} className="flex w-full items-center gap-3 border-t border-nexora-500/10 p-4 text-left transition-colors hover:bg-ink-700/30">
            <SettingIcon icon={Lock} /><span className="flex-1 text-sm text-white">Sécurité et mot de passe</span><ChevronRight size={17} className="text-ink-400" />
          </button>
          <button onClick={() => navigate('subscriptions')} className="flex w-full items-center gap-3 border-t border-nexora-500/10 p-4 text-left transition-colors hover:bg-ink-700/30">
            <SettingIcon icon={Crown} /><span className="flex-1 text-sm text-white">Abonnement / test interne</span><span className="text-xs text-ink-300">{subscription ? plans.find(plan => plan.id === subscription.effectivePlanId)?.name : 'État indisponible'}</span><ChevronRight size={17} className="text-ink-400" />
          </button>
        </div>
      </section>

      <section className="mb-6">
        <h2 className="mb-3 px-1 text-xs font-semibold uppercase tracking-wider text-ink-300">Pays et devise</h2>
        <div className="card rounded-2xl p-4">
          <label className="block text-sm text-white" htmlFor="settings-country">Pays de votre profil</label>
          <select id="settings-country" value={country.code} onChange={event => void handleCountryChange(event.target.value)}
            className="mt-2 w-full rounded-xl border border-nexora-500/10 bg-ink-800/60 px-4 py-3 text-sm text-white outline-none focus:border-accent-blue/40">
            {countries.map(item => <option key={item.code} value={item.code} className="bg-ink-850">{item.flag} {item.nameFr} · {item.currency}</option>)}
          </select>
          <p className="mt-2 text-xs text-ink-400">Ce choix est enregistré sur votre profil. Les prix de Shopify restent dans la devise définie par la boutique.</p>
        </div>
      </section>

      <section className="mb-6">
        <h2 className="mb-3 px-1 text-xs font-semibold uppercase tracking-wider text-ink-300">Notifications dans l’application</h2>
        <div className="card overflow-hidden rounded-2xl">
          {loadingPreferences && <p role="status" className="p-4 text-sm text-ink-300">Chargement des préférences…</p>}
          {!loadingPreferences && notificationOptions.map(({ key, label, icon }) => {
            const Icon = icon;
            const checked = Boolean(preferences?.[key]);
            return <div key={key} className="flex items-center gap-3 border-b border-nexora-500/10 p-4 last:border-0">
              <SettingIcon icon={Icon} />
              <span className="flex-1 text-sm text-white">{label}</span>
              <button type="button" role="switch" aria-label={label} aria-checked={checked} disabled={!preferences || saving !== null}
                onClick={() => void togglePreference(key)}
                className={`relative h-6 w-11 rounded-full transition-colors disabled:opacity-50 ${checked ? 'bg-accent-blue' : 'bg-ink-600'}`}>
                <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white transition-transform ${checked ? 'translate-x-5' : 'translate-x-0.5'}`} />
              </button>
              {saving === key && <span className="sr-only">Enregistrement…</span>}
            </div>;
          })}
          <p className="border-t border-nexora-500/10 px-4 py-3 text-xs text-ink-400">Ces préférences sont enregistrées et contrôlent les nouvelles notifications sociales. Les notifications de commande et système ne sont pas encore connectées.</p>
        </div>
      </section>

      <section className="mb-6">
        <h2 className="mb-3 px-1 text-xs font-semibold uppercase tracking-wider text-ink-300">Confidentialité et affichage</h2>
        <div className="card overflow-hidden rounded-2xl">
          <UnavailableSetting icon={Shield} label="Compte privé" detail="Indisponible : les demandes d’abonnement et leur validation ne sont pas implémentées." />
          <UnavailableSetting icon={Moon} label="Thème" detail="Thème sombre fixe pour le moment." />
          <UnavailableSetting icon={Globe} label="Langue" detail="Interface disponible en français pour le moment." />
        </div>
      </section>

      <section className="mb-6">
        <h2 className="mb-3 px-1 text-xs font-semibold uppercase tracking-wider text-ink-300">Aide et informations</h2>
        <div className="card rounded-2xl p-4">
          <p className="text-sm text-white">Les pages d’aide et les documents légaux ne sont pas encore publiés.</p>
          <p className="mt-1 text-xs text-ink-400">Aucun lien factice n’est proposé. Contactez l’administrateur du projet pour ces informations.</p>
        </div>
      </section>

      <button onClick={() => void handleLogout()} disabled={signingOut} className="flex w-full items-center justify-center gap-2 rounded-2xl border border-red-400/30 p-4 text-accent-red transition-colors hover:bg-accent-red/10 disabled:opacity-50">
        <LogOut size={18} />{signingOut ? 'Déconnexion…' : 'Se déconnecter'}
      </button>
      <p className="mt-6 text-center text-[10px] text-ink-400">Connecté en tant que {currentUser?.displayName || 'membre Nexora'}</p>
    </div>
  );
}

function SettingIcon({ icon: Icon }: { icon: typeof Bell }) {
  return <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-ink-700/40"><Icon size={17} className="text-ink-100" /></span>;
}

function UnavailableSetting({ icon, label, detail }: { icon: typeof Shield; label: string; detail: string }) {
  return <div className="flex items-start gap-3 border-b border-nexora-500/10 p-4 last:border-0">
    <SettingIcon icon={icon} /><div className="flex-1"><p className="text-sm text-white">{label}</p><p className="mt-1 text-xs text-ink-400">{detail}</p></div><span className="mt-1 shrink-0 rounded-full bg-ink-700/60 px-2 py-1 text-[10px] text-ink-300">Indisponible</span>
  </div>;
}
