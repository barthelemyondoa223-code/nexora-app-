import { useState } from 'react';
import { useApp } from '@/context/AppContext';
import { Mail, Lock, User, Eye, EyeOff, ArrowRight, Check } from 'lucide-react';

export default function Auth() {
  const { login } = useApp();
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [showPassword, setShowPassword] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [agreed, setAgreed] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (mode === 'signup' && !agreed) return;
    login();
  };

  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-8 bg-gradient-nexora relative overflow-hidden">
      <div className="absolute top-1/4 left-1/4 w-64 h-64 bg-nexora-500/10 rounded-full blur-3xl" />
      <div className="absolute bottom-1/4 right-1/4 w-72 h-72 bg-accent-purple/10 rounded-full blur-3xl" />

      <div className="relative w-full max-w-md">
        <div className="text-center mb-8">
          <div className="w-16 h-16 rounded-2xl bg-gradient-accent flex items-center justify-center mx-auto mb-4 glow-blue">
            <span className="font-display font-bold text-white text-2xl">N</span>
          </div>
          <h1 className="text-3xl font-display font-bold text-gradient">NEXORA SOCIAL</h1>
          <p className="text-sm text-ink-300 mt-1">La nouvelle génération de réseau social</p>
        </div>

        <div className="glass-strong rounded-3xl p-6">
          <div className="flex gap-2 mb-6">
            <button
              onClick={() => setMode('login')}
              className={`flex-1 py-2.5 rounded-xl text-sm font-semibold transition-all ${mode === 'login' ? 'bg-gradient-accent text-white' : 'text-ink-200 hover:text-white'}`}
            >
              Connexion
            </button>
            <button
              onClick={() => setMode('signup')}
              className={`flex-1 py-2.5 rounded-xl text-sm font-semibold transition-all ${mode === 'signup' ? 'bg-gradient-accent text-white' : 'text-ink-200 hover:text-white'}`}
            >
              Inscription
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'signup' && (
              <div>
                <label className="text-xs text-ink-200 mb-1.5 block">Nom complet</label>
                <div className="relative">
                  <User size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-300" />
                  <input
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Votre nom"
                    className="w-full bg-ink-800/60 rounded-xl pl-10 pr-4 py-3 text-sm text-white placeholder:text-ink-300 outline-none border border-nexora-500/10 focus:border-accent-blue/40"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="text-xs text-ink-200 mb-1.5 block">Adresse email</label>
              <div className="relative">
                <Mail size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-300" />
                <input
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  type="email"
                  placeholder="vous@exemple.com"
                  className="w-full bg-ink-800/60 rounded-xl pl-10 pr-4 py-3 text-sm text-white placeholder:text-ink-300 outline-none border border-nexora-500/10 focus:border-accent-blue/40"
                />
              </div>
            </div>

            <div>
              <label className="text-xs text-ink-200 mb-1.5 block">Mot de passe</label>
              <div className="relative">
                <Lock size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-300" />
                <input
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  type={showPassword ? 'text' : 'password'}
                  placeholder="••••••••"
                  className="w-full bg-ink-800/60 rounded-xl pl-10 pr-10 py-3 text-sm text-white placeholder:text-ink-300 outline-none border border-nexora-500/10 focus:border-accent-blue/40"
                />
                <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-300 hover:text-white">
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            {mode === 'signup' && (
              <label className="flex items-start gap-2 cursor-pointer">
                <button
                  type="button"
                  onClick={() => setAgreed(!agreed)}
                  className={`w-5 h-5 rounded-md flex items-center justify-center shrink-0 mt-0.5 transition-colors ${agreed ? 'bg-accent-blue' : 'bg-ink-700/60 border border-nexora-500/20'}`}
                >
                  {agreed && <Check size={12} className="text-white" />}
                </button>
                <span className="text-xs text-ink-200">
                  J'accepte les conditions d'utilisation et la politique de confidentialité de NEXORA SOCIAL
                </span>
              </label>
            )}

            {mode === 'login' && (
              <div className="flex items-center justify-between text-xs">
                <label className="flex items-center gap-2 text-ink-200 cursor-pointer">
                  <input type="checkbox" className="accent-accent-blue" /> Se souvenir de moi
                </label>
                <button type="button" className="text-accent-blue hover:underline">Mot de passe oublié?</button>
              </div>
            )}

            <button
              type="submit"
              className="w-full bg-gradient-accent text-white font-semibold py-3.5 rounded-2xl transition-all hover:scale-[1.02] glow-blue flex items-center justify-center gap-2"
            >
              {mode === 'login' ? 'Se connecter' : 'Créer mon compte'} <ArrowRight size={18} />
            </button>
          </form>

          <div className="text-center mt-4">
            <p className="text-xs text-ink-300">
              {mode === 'login' ? 'Pas encore de compte? ' : 'Déjà inscrit? '}
              <button onClick={() => setMode(mode === 'login' ? 'signup' : 'login')} className="text-accent-blue font-medium hover:underline">
                {mode === 'login' ? 'S\'inscrire' : 'Se connecter'}
              </button>
            </p>
          </div>
        </div>

        <p className="text-center text-[10px] text-ink-400 mt-4">
          Authentification sécurisée · Vos données sont protégées
        </p>
      </div>
    </div>
  );
}
