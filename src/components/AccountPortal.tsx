import { useState } from 'react';
import { useClerk } from '@clerk/react';
import { useApp } from '@/context/AppContext';
import ProfileEditor from './ProfileEditor';

/** Production-safe account features, without the development content fixtures. */
export default function AccountPortal() {
  const { currentUser, logout } = useApp();
  const { openUserProfile } = useClerk();
  const [editing, setEditing] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [error, setError] = useState('');

  async function handleSignOut() {
    setError('');
    setSigningOut(true);
    try {
      await logout();
    } catch {
      setError('Déconnexion impossible. Réessayez.');
      setSigningOut(false);
    }
  }

  return (
    <main className="min-h-screen bg-ink-900 px-4 py-10 text-white">
      <div className="mx-auto max-w-2xl space-y-6">
        <header className="flex items-center gap-3">
          <img src="/nexora.svg" alt="" className="h-10 w-10" />
          <div>
            <p className="text-xs uppercase tracking-widest text-accent-blue">Nexora Social</p>
            <h1 className="text-2xl font-bold">Mon compte</h1>
          </div>
        </header>
        <section className="card rounded-2xl p-6" aria-labelledby="account-name">
          <h2 id="account-name" className="text-xl font-semibold">{currentUser?.displayName}</h2>
          <p className="text-sm text-ink-200">@{currentUser?.username}</p>
          <p className="mt-3 whitespace-pre-wrap text-sm text-ink-100">{currentUser?.bio || 'Vous pouvez ajouter une biographie à votre profil.'}</p>
          {currentUser?.country && <p className="mt-3 text-sm text-ink-200">{currentUser.country}</p>}
          <div className="mt-5 flex flex-wrap gap-3">
            <button onClick={() => setEditing(value => !value)} className="rounded-xl bg-gradient-accent px-4 py-2 text-sm font-semibold">Modifier mon profil</button>
            <button onClick={() => openUserProfile()} className="rounded-xl border border-nexora-500/30 px-4 py-2 text-sm">Sécurité & mot de passe</button>
          </div>
        </section>
        {editing && <ProfileEditor onClose={() => setEditing(false)} />}
        <p className="rounded-xl border border-nexora-500/20 p-4 text-sm text-ink-200">
          Votre compte est actif. Les fonctions sociales, la boutique et les agents IA seront ouverts à mesure que leurs services réels seront raccordés. Aucun contenu de démonstration n’est affiché ici.
        </p>
        {error && <p role="alert" className="text-sm text-red-300">{error}</p>}
        <button onClick={() => void handleSignOut()} disabled={signingOut} className="rounded-xl border border-red-400/30 px-4 py-2 text-sm text-red-300 disabled:opacity-50">{signingOut ? 'Déconnexion…' : 'Se déconnecter'}</button>
      </div>
    </main>
  );
}
