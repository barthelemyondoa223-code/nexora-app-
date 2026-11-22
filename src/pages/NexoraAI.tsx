import { useState, useRef, useEffect } from 'react';
import { Sparkles, Send, FileText, Tag, Languages, Lightbulb, Video, ShoppingBag, Bot, Copy, Check } from 'lucide-react';

interface ChatMsg {
  id: string;
  role: 'user' | 'ai';
  text: string;
}

const tools = [
  { id: 'desc', label: 'Description produit', icon: FileText, prompt: 'Rédige une description attractive pour un produit: Robe Wax Premium faite main, tissu authentique, édition limitée' },
  { id: 'ads', label: 'Idées publicitaires', icon: Lightbulb, prompt: 'Donne-moi 5 idées de publicités créatives pour ma boutique de mode africaine' },
  { id: 'translate', label: 'Traduction', icon: Languages, prompt: 'Traduis en anglais: "Nouvelle collection Wax Premium disponible maintenant, édition limitée!"' },
  { id: 'hashtags', label: 'Hashtags', icon: Tag, prompt: 'Suggère 10 hashtags populaires pour une vidéo sur la mode africaine' },
  { id: 'script', label: 'Script vidéo', icon: Video, prompt: 'Écris un script de 30 secondes pour une vidéo commerciale présentant un sérum beauté naturel' },
  { id: 'recommend', label: 'Recommandations', icon: ShoppingBag, prompt: 'Recommande-moi des produits tendance pour mon audience intéressée par la mode' },
];

const aiResponses: Record<string, string> = {
  desc: '✨ Robe Wax Premium — Édition Limitée\n\nLaissez-vous séduire par cette pièce unique, confectionnée à la main par nos artisans passionnés. Le tissu wax authentique, aux motifs vibrants et colorés, célèbre l\'héritage africain avec une touche résolument moderne.\n\n• Tissu wax 100% coton\n• Coupe ajustée et élégante\n• Fabrication artisanale\n• Édition limitée — stock restreint\n\nUne création qui ne passe pas inaperçue. Affirmez votre style, portez votre identité.',
  ads: '💡 5 idées publicitaires créatives:\n\n1. "Transformation Challenge" — Montrez un avant/après stylé en portant vos tenues wax\n2. "Story Artisan" — Vidéo coulisse de la fabrication, valorisant le savoir-faire\n3. "Client Témoin" — Vos clients portent vos créations et partagent leur ressenti\n4. "Duo Créateur" — Collaborez avec un influenceur pour un styling session\n5. "Offre Flash" — Promo 24h avec compte à rebours et urgence',
  translate: '🌍 Traduction en anglais:\n\n"New Premium Wax Collection available now, limited edition!"',
  hashtags: '# Hashtags suggérés pour la mode africaine:\n\n#wax #modeafricaine #africanfashion #fashion #waxstyle #africandesign #styleafricain #madeinafrica #fashionista #waxfashion',
  script: '🎬 Script vidéo (30s) — Sérum Beauté Naturel\n\n[0-5s] Plan serré sur une peau radieuse, musique douce\n"Vous rêvez d\'une peau éclatante naturellement?"\n\n[5-15s] Présentation du sérum, texture, application\n"Découvrez notre sérum au karité bio et vitamine C. 100% naturel, formulé pour nourrir et éclaircir votre peau."\n\n[15-25s] Résultats avant/après, témoignages\n"Résultats visibles en 2 semaines. Approuvé par des milliers de clientes satisfaites."\n\n[25-30s] Call to action + produit\n"Commandez maintenant sur NEXORA SOCIAL. Stock limité!"',
  recommend: '🛍️ Produits tendance pour votre audience mode:\n\n1. Robe Wax Premium — Édition limitée, forte demande\n2. Sac à main cuir artisanal — Accessoire intemporel\n3. Ensemble Wax Homme — Segment masculin en croissance\n4. Boucles d\'oreilles artisanales — Complément parfait\n5. Foulard wax premium — Accessoire polyvalent\n\nConseil: Associez ces produits dans vos vidéos pour augmenter vos ventes croisées.',
};

export default function NexoraAI() {
  const [messages, setMessages] = useState<ChatMsg[]>([
    { id: 'init', role: 'ai', text: 'Bonjour! Je suis NEXORA AI, votre assistant intelligent. Je peux vous aider à rédiger des descriptions, créer des publicités, traduire du contenu, suggérer des hashtags et bien plus. Comment puis-je vous aider aujourd\'hui?' },
  ]);
  const [input, setInput] = useState('');
  const [thinking, setThinking] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, thinking]);

  const handleSend = (text?: string) => {
    const content = text || input;
    if (!content.trim()) return;

    const userMsg: ChatMsg = { id: `u_${Date.now()}`, role: 'user', text: content };
    setMessages(prev => [...prev, userMsg]);
    setInput('');
    setThinking(true);

    setTimeout(() => {
      let response = 'Je suis NEXORA AI, un assistant en mode démonstration. Dans la version finale, je serai connecté à de véritables modèles d\'intelligence artificielle pour vous fournir des réponses encore plus pertinentes. Essayez l\'un des outils ci-dessous pour voir une démonstration de mes capacités!';

      for (const [key, val] of Object.entries(aiResponses)) {
        const tool = tools.find(t => t.id === key);
        if (tool && content === tool.prompt) { response = val; break; }
      }

      setMessages(prev => [...prev, { id: `a_${Date.now()}`, role: 'ai', text: response }]);
      setThinking(false);
    }, 1200);
  };

  const handleCopy = (id: string, text: string) => {
    navigator.clipboard?.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  return (
    <div className="max-w-4xl mx-auto px-4 lg:px-6 py-6 pb-24 lg:pb-6">
      <div className="flex items-center gap-3 mb-6">
        <div className="w-12 h-12 rounded-2xl bg-gradient-purple flex items-center justify-center glow-purple">
          <Bot size={26} className="text-white" />
        </div>
        <div>
          <h1 className="text-2xl font-display font-bold text-gradient">NEXORA AI</h1>
          <p className="text-sm text-ink-300">Votre assistant intelligent pour créateurs & vendeurs</p>
        </div>
      </div>

      <div className="grid md:grid-cols-3 lg:grid-cols-6 gap-2 mb-6">
        {tools.map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              onClick={() => handleSend(t.prompt)}
              className="card card-hover rounded-2xl p-3 flex flex-col items-center gap-2 text-center"
            >
              <div className="w-8 h-8 rounded-xl bg-gradient-purple flex items-center justify-center">
                <Icon size={16} className="text-white" />
              </div>
              <span className="text-[10px] text-ink-100 font-medium">{t.label}</span>
            </button>
          );
        })}
      </div>

      <div className="card rounded-3xl overflow-hidden">
        <div className="h-[400px] overflow-y-auto scrollbar-thin p-4 space-y-4 bg-gradient-nexora">
          {messages.map((m) => (
            <div key={m.id} className={`flex gap-3 ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              {m.role === 'ai' && (
                <div className="w-8 h-8 rounded-xl bg-gradient-purple flex items-center justify-center shrink-0">
                  <Sparkles size={16} className="text-white" />
                </div>
              )}
              <div className={`relative max-w-[80%] rounded-2xl px-4 py-3 ${
                m.role === 'user'
                  ? 'bg-gradient-accent text-white rounded-br-md'
                  : 'glass text-ink-100 rounded-bl-md'
              }`}>
                <p className="text-sm whitespace-pre-wrap">{m.text}</p>
                {m.role === 'ai' && m.id !== 'init' && (
                  <button
                    onClick={() => handleCopy(m.id, m.text)}
                    className="absolute bottom-2 right-2 w-7 h-7 rounded-lg glass flex items-center justify-center hover:bg-ink-700/60"
                  >
                    {copiedId === m.id ? <Check size={12} className="text-accent-green" /> : <Copy size={12} className="text-ink-200" />}
                  </button>
                )}
              </div>
            </div>
          ))}

          {thinking && (
            <div className="flex gap-3 justify-start">
              <div className="w-8 h-8 rounded-xl bg-gradient-purple flex items-center justify-center shrink-0">
                <Sparkles size={16} className="text-white animate-pulse" />
              </div>
              <div className="glass rounded-2xl px-4 py-3 flex items-center gap-1.5">
                {[0, 1, 2].map(i => (
                  <div key={i} className="w-2 h-2 rounded-full bg-nexora-400 animate-pulse" style={{ animationDelay: `${i * 0.2}s` }} />
                ))}
              </div>
            </div>
          )}
          <div ref={endRef} />
        </div>

        <div className="p-3 border-t border-nexora-500/15 flex items-center gap-2">
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSend()}
            placeholder="Posez votre question à NEXORA AI..."
            className="flex-1 bg-ink-800/60 rounded-full px-4 py-3 text-sm text-white placeholder:text-ink-300 outline-none border border-nexora-500/10 focus:border-accent-blue/40"
          />
          <button
            onClick={() => handleSend()}
            className="w-11 h-11 rounded-full bg-gradient-purple flex items-center justify-center shrink-0 hover:scale-105 transition-transform glow-purple"
          >
            <Send size={18} className="text-white" />
          </button>
        </div>
      </div>

      <div className="glass rounded-xl p-3 mt-4">
        <p className="text-xs text-ink-200">
          <strong className="text-accent-purple">Mode démonstration:</strong> NEXORA AI affiche des réponses préconfigurées. L'architecture est prête à connecter de véritables modèles d'intelligence artificielle.
        </p>
      </div>
    </div>
  );
}
