import { Link } from 'wouter';
import { ArrowRight, Bot, ShoppingBag, Users } from 'lucide-react';

const highlights = [
  { icon: Users, label: 'Communauté de créateurs' },
  { icon: ShoppingBag, label: 'Boutiques et découvertes' },
  { icon: Bot, label: 'Outils pour votre activité' },
];

export default function Auth() {
  return (
    <main className="min-h-screen bg-gradient-nexora px-4 py-10 text-white">
      <div className="mx-auto flex min-h-[calc(100vh-5rem)] max-w-5xl flex-col justify-center">
        <div className="mb-10 text-center">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-accent glow-blue">
            <span className="font-display text-2xl font-bold">N</span>
          </div>
          <p className="mb-2 text-xs font-semibold uppercase tracking-[0.3em] text-accent-blue">Nexora Social</p>
          <h1 className="font-display text-4xl font-bold md:text-6xl">Créez. Échangez. Développez.</h1>
          <p className="mx-auto mt-4 max-w-2xl text-sm text-ink-200 md:text-base">
            Retrouvez les créateurs, les boutiques et les outils de votre communauté au même endroit.
          </p>
        </div>

        <div className="mx-auto w-full max-w-xl rounded-3xl border border-nexora-500/20 bg-ink-950/70 p-6 shadow-2xl md:p-8">
          <div className="grid gap-3 sm:grid-cols-3">
            {highlights.map(({ icon: Icon, label }) => (
              <div key={label} className="flex items-center gap-2 rounded-2xl bg-ink-800/60 p-3 text-xs text-ink-100 sm:flex-col sm:text-center">
                <Icon size={18} className="shrink-0 text-accent-blue" />
                <span>{label}</span>
              </div>
            ))}
          </div>

          <div className="mt-6 grid gap-3 sm:grid-cols-2">
            <Link
              href="/sign-in"
              className="flex items-center justify-center gap-2 rounded-2xl border border-nexora-500/25 px-4 py-3.5 text-sm font-semibold text-white transition-colors hover:bg-ink-700/60"
            >
              Se connecter
            </Link>
            <Link
              href="/sign-up"
              className="flex items-center justify-center gap-2 rounded-2xl bg-gradient-accent px-4 py-3.5 text-sm font-semibold text-white transition-transform hover:scale-[1.02]"
            >
              Créer un compte <ArrowRight size={17} />
            </Link>
          </div>
          <p className="mt-5 text-center text-xs text-ink-300">
            Vos données de compte sont gérées par un service d’authentification sécurisé.
          </p>
        </div>
      </div>
    </main>
  );
}
