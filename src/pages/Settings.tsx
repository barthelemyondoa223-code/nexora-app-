import { useState } from 'react';
import { useClerk } from '@clerk/react';
import ProfileEditor from '@/components/ProfileEditor';
import { useApp } from '@/context/AppContext';
import { User, Globe, Bell, Shield, Crown, LogOut, ChevronRight, Moon, Type, HelpCircle, FileText, Lock, Eye } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

interface SettingItem {
  icon: LucideIcon;
  label: string;
  value?: string;
  action?: () => void;
  toggle?: boolean;
  onToggle?: () => void;
}

interface SettingSection {
  title: string;
  items: SettingItem[];
}

export default function Settings() {
  const { navigate, country, showToast, logout } = useApp();
  const { openUserProfile } = useClerk();
  const [editingProfile, setEditingProfile] = useState(false);
  const [notifications2, setNotifications] = useState({ likes: true, comments: true, follows: true, orders: true, system: false });
  const [privateAccount, setPrivateAccount] = useState(false);

  const sections: SettingSection[] = [
    {
      title: 'Compte',
      items: [
        { icon: User, label: 'Informations personnelles', action: () => setEditingProfile(value => !value) },
        { icon: Lock, label: 'Sécurité & mot de passe', action: () => openUserProfile() },
        { icon: Crown, label: 'Mon abonnement', value: 'Aucun abonnement actif', action: () => navigate('subscriptions') },
      ],
    },
    {
      title: 'Préférences',
      items: [
        { icon: Globe, label: 'Pays & devise', value: `${country.flag} ${country.currency}`, action: () => showToast('Sélectionnez votre pays en haut de page', 'info') },
        { icon: Bell, label: 'Notifications', action: () => showToast('Paramètres de notifications ci-dessous', 'info') },
        { icon: Moon, label: 'Thème', value: 'Sombre', action: () => showToast('Thème par défaut — sombre', 'info') },
        { icon: Type, label: 'Langue', value: 'Français', action: () => showToast('Architecture multilingue — français par défaut', 'info') },
      ],
    },
    {
      title: 'Confidentialité',
      items: [
        { icon: Shield, label: 'Compte privé', toggle: privateAccount, onToggle: () => setPrivateAccount(!privateAccount) },
        { icon: Eye, label: 'Qui peut voir mes vidéos', value: 'Tout le monde', action: () => showToast('Paramètres de visibilité — mode démonstration', 'info') },
      ],
    },
    {
      title: 'Support',
      items: [
        { icon: HelpCircle, label: 'Centre d\'aide', action: () => showToast('Centre d\'aide — mode démonstration', 'info') },
        { icon: FileText, label: 'Conditions d\'utilisation', action: () => showToast('Conditions — mode démonstration', 'info') },
        { icon: Shield, label: 'Politique de confidentialité', action: () => showToast('Politique de confidentialité — mode démonstration', 'info') },
      ],
    },
  ];

  return (
    <div className="max-w-2xl mx-auto px-4 lg:px-6 py-6 pb-24 lg:pb-6">
      <h1 className="text-2xl font-display font-bold text-gradient mb-6">Paramètres</h1>
      {editingProfile && <ProfileEditor onClose={() => setEditingProfile(false)} />}

      {sections.map((section) => (
        <div key={section.title} className="mb-6">
          <h3 className="text-xs font-semibold text-ink-300 uppercase tracking-wider mb-3 px-1">{section.title}</h3>
          <div className="card rounded-2xl overflow-hidden">
            {section.items.map((item, i) => {
              const Icon = item.icon;
              return (
                <button
                  key={i}
                  onClick={item.onToggle ? item.onToggle : item.action}
                  className={`w-full flex items-center gap-3 p-4 text-left transition-colors hover:bg-ink-700/30 ${i > 0 ? 'border-t border-nexora-500/10' : ''}`}
                >
                  <div className="w-9 h-9 rounded-xl bg-ink-700/40 flex items-center justify-center shrink-0">
                    <Icon size={18} className="text-ink-100" />
                  </div>
                  <span className="text-sm text-white flex-1">{item.label}</span>
                  {item.value && <span className="text-xs text-ink-300">{item.value}</span>}
                  {item.toggle !== undefined && (
                    <div className={`w-11 h-6 rounded-full transition-colors relative ${item.toggle ? 'bg-accent-blue' : 'bg-ink-600'}`}>
                      <div className={`absolute top-0.5 w-5 h-5 rounded-full bg-white transition-transform ${item.toggle ? 'translate-x-5' : 'translate-x-0.5'}`} />
                    </div>
                  )}
                  {item.toggle === undefined && !item.value && <ChevronRight size={18} className="text-ink-400" />}
                </button>
              );
            })}
          </div>
        </div>
      ))}

      <div className="mb-6">
        <h3 className="text-xs font-semibold text-ink-300 uppercase tracking-wider mb-3 px-1">Notifications</h3>
        <div className="card rounded-2xl p-4 space-y-3">
          {Object.entries(notifications2).map(([key, val]) => (
            <div key={key} className="flex items-center justify-between">
              <span className="text-sm text-white capitalize">
                {key === 'likes' ? 'J\'aime' : key === 'comments' ? 'Commentaires' : key === 'follows' ? 'Nouveaux abonnés' : key === 'orders' ? 'Commandes' : 'Système'}
              </span>
              <button
                onClick={() => setNotifications(prev => ({ ...prev, [key]: !val }))}
                className={`w-11 h-6 rounded-full transition-colors relative ${val ? 'bg-accent-blue' : 'bg-ink-600'}`}
              >
                <div className={`absolute top-0.5 w-5 h-5 rounded-full bg-white transition-transform ${val ? 'translate-x-5' : 'translate-x-0.5'}`} />
              </button>
            </div>
          ))}
        </div>
      </div>

      <button
        onClick={() => { void logout().catch(() => showToast('Déconnexion impossible. Réessayez.', 'error')); }}
        className="w-full card rounded-2xl p-4 flex items-center justify-center gap-2 text-accent-red hover:bg-accent-red/10 transition-colors"
      >
        <LogOut size={18} /> Se déconnecter
      </button>

      <p className="text-center text-[10px] text-ink-400 mt-6">NEXORA SOCIAL v1.0 · Mode démonstration</p>
    </div>
  );
}
