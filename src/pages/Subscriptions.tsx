import { useState } from 'react';
import { useApp } from '@/context/AppContext';
import { subscriptionPlans, formatPrice } from '@/data';
import { Check, Crown, Zap, Star, Sparkles, Calendar, CreditCard, Shield } from 'lucide-react';

export default function Subscriptions() {
  const { country, showToast, navigate } = useApp();
  const [billing, setBilling] = useState<'monthly' | 'yearly'>('monthly');
  const [selectedPlan, setSelectedPlan] = useState<string | null>(null);
  const [paymentMethod, setPaymentMethod] = useState('');
  const [confirmed, setConfirmed] = useState(false);

  const tierIcons: Record<string, typeof Crown> = {
    basic: Crown,
    premium: Zap,
    pro: Star,
    vip: Sparkles,
  };

  const handleSubscribe = () => {
    if (!paymentMethod) {
      showToast('Sélectionnez un moyen de paiement', 'error');
      return;
    }
    setConfirmed(true);
    setTimeout(() => {
      setConfirmed(false);
      setSelectedPlan(null);
      showToast('Abonnement activé avec succès!');
      navigate('profile');
    }, 1800);
  };

  if (confirmed) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-20 text-center">
        <div className="w-20 h-20 rounded-full bg-accent-green/20 flex items-center justify-center mx-auto mb-4 animate-bounce-sm">
          <Check size={40} className="text-accent-green" />
        </div>
        <h1 className="text-2xl font-bold text-white mb-2">Abonnement activé!</h1>
        <p className="text-ink-200">Votre abonnement est maintenant actif</p>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4 lg:px-6 py-6 pb-24 lg:pb-6">
      <div className="text-center mb-8">
        <h1 className="text-3xl font-display font-bold text-gradient mb-2">Abonnements NEXORA</h1>
        <p className="text-ink-200">Choisissez le plan qui correspond à vos ambitions</p>
      </div>

      <div className="flex items-center justify-center gap-3 mb-8">
        <button
          onClick={() => setBilling('monthly')}
          className={`px-5 py-2.5 rounded-full text-sm font-medium transition-all ${billing === 'monthly' ? 'bg-gradient-accent text-white' : 'glass text-ink-200'}`}
        >
          Mensuel
        </button>
        <button
          onClick={() => setBilling('yearly')}
          className={`px-5 py-2.5 rounded-full text-sm font-medium transition-all flex items-center gap-2 ${billing === 'yearly' ? 'bg-gradient-accent text-white' : 'glass text-ink-200'}`}
        >
          Annuel
          <span className="text-[10px] bg-accent-green/20 text-accent-green px-2 py-0.5 rounded-full font-bold">-20%</span>
        </button>
      </div>

      <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        {subscriptionPlans.map((plan) => {
          const Icon = tierIcons[plan.tier];
          const price = billing === 'monthly' ? plan.priceMonthly : Math.round(plan.priceYearly / 12);
          const isCurrent = plan.tier === 'vip';

          return (
            <div
              key={plan.id}
              className={`card rounded-3xl p-6 relative overflow-hidden transition-all ${
                plan.popular ? 'border-accent-blue/40 card-hover glow-blue' : 'card-hover'
              }`}
            >
              {plan.popular && (
                <div className="absolute top-0 right-0 bg-gradient-accent text-white text-[10px] font-bold px-3 py-1.5 rounded-bl-2xl">
                  POPULAIRE
                </div>
              )}

              <div className={`w-12 h-12 rounded-2xl bg-gradient-to-br ${plan.color} flex items-center justify-center mb-4`}>
                <Icon size={24} className="text-white" />
              </div>

              <h3 className="text-sm font-bold text-white tracking-wider">{plan.name}</h3>
              <p className="text-xs text-ink-300 mb-4">{plan.tagline}</p>

              <div className="mb-4">
                {price === 0 ? (
                  <p className="text-2xl font-bold text-white">Gratuit</p>
                ) : (
                  <div className="flex items-baseline gap-1">
                    <span className="text-3xl font-bold text-gradient-blue">{formatPrice(price, country.currency)}</span>
                    <span className="text-xs text-ink-300">/mois</span>
                  </div>
                )}
                {billing === 'yearly' && plan.priceYearly > 0 && (
                  <p className="text-[10px] text-ink-300 mt-1">
                    {formatPrice(plan.priceYearly, country.currency)} facturés annuellement
                  </p>
                )}
              </div>

              <ul className="space-y-2.5 mb-6">
                {plan.features.map((f, i) => (
                  <li key={i} className="flex items-start gap-2 text-xs text-ink-100">
                    <Check size={14} className="text-accent-green shrink-0 mt-0.5" />
                    <span>{f}</span>
                  </li>
                ))}
              </ul>

              <button
                onClick={() => { setSelectedPlan(plan.id); setPaymentMethod(''); }}
                disabled={isCurrent}
                className={`w-full py-3 rounded-2xl text-sm font-semibold transition-all ${
                  isCurrent
                    ? 'glass text-ink-300 cursor-default'
                    : plan.popular
                    ? 'bg-gradient-accent text-white hover:scale-[1.02] glow-blue'
                    : 'bg-ink-700/60 text-white hover:bg-ink-600/60 border border-nexora-500/20'
                }`}
              >
                {isCurrent ? 'Plan actuel' : 'Choisir ' + plan.name}
              </button>
            </div>
          );
        })}
      </div>

      <div className="card rounded-2xl p-5">
        <h3 className="text-sm font-semibold text-white mb-3 flex items-center gap-2">
          <Shield size={16} className="text-accent-blue" /> Conditions & renouvellement
        </h3>
        <div className="grid md:grid-cols-3 gap-4 text-xs text-ink-200">
          <div className="flex items-start gap-2">
            <Calendar size={14} className="text-accent-purple mt-0.5 shrink-0" />
            <p>Renouvellement automatique. Annulez à tout moment depuis vos paramètres.</p>
          </div>
          <div className="flex items-start gap-2">
            <CreditCard size={14} className="text-accent-green mt-0.5 shrink-0" />
            <p>Paiement via Mobile Money, PayPal, Visa, Mastercard selon votre pays.</p>
          </div>
          <div className="flex items-start gap-2">
            <Shield size={14} className="text-accent-blue mt-0.5 shrink-0" />
            <p>Tarifs configurables et adaptés à chaque marché. Données de démonstration.</p>
          </div>
        </div>
      </div>

      {selectedPlan && (
        <div className="fixed inset-0 z-[60] bg-black/70 backdrop-blur-sm flex items-end md:items-center justify-center p-0 md:p-4 animate-fade-in" onClick={() => setSelectedPlan(null)}>
          <div className="glass-strong rounded-t-3xl md:rounded-3xl w-full max-w-md p-6 animate-slide-in-bottom" onClick={(e) => e.stopPropagation()}>
            <h2 className="text-xl font-bold text-white mb-4">Souscrire à l'abonnement</h2>
            <div className="card rounded-2xl p-4 mb-4">
              <p className="text-xs text-ink-300">Vous avez choisi:</p>
              <p className="text-lg font-bold text-gradient">{subscriptionPlans.find(p => p.id === selectedPlan)?.name}</p>
              <p className="text-sm text-accent-blue font-bold mt-1">
                {formatPrice(billing === 'monthly' ? subscriptionPlans.find(p => p.id === selectedPlan)!.priceMonthly : subscriptionPlans.find(p => p.id === selectedPlan)!.priceYearly, country.currency)}
                <span className="text-xs text-ink-300 font-normal"> / {billing === 'monthly' ? 'mois' : 'an'}</span>
              </p>
            </div>

            <h4 className="text-sm font-semibold text-ink-100 mb-3">Moyen de paiement</h4>
            <div className="space-y-2 mb-5">
              {country.paymentMethods.map((method) => (
                <button
                  key={method}
                  onClick={() => setPaymentMethod(method)}
                  className={`w-full flex items-center gap-3 p-3.5 rounded-2xl border transition-all ${
                    paymentMethod === method ? 'border-accent-blue bg-accent-blue/10' : 'border-nexora-500/15 bg-ink-800/40 hover:bg-ink-700/40'
                  }`}
                >
                  <div className="w-9 h-9 rounded-xl bg-gradient-blue flex items-center justify-center">
                    <CreditCard size={16} className="text-white" />
                  </div>
                  <span className="text-sm font-medium text-white flex-1 text-left">{method}</span>
                  {paymentMethod === method && <Check size={18} className="text-accent-blue" />}
                </button>
              ))}
            </div>

            <div className="glass rounded-xl p-3 mb-5">
              <p className="text-xs text-ink-200"><strong className="text-accent-orange">Mode démonstration:</strong> Aucun paiement réel ne sera effectué.</p>
            </div>

            <button
              onClick={handleSubscribe}
              className="w-full bg-gradient-accent text-white font-semibold py-4 rounded-2xl transition-all hover:scale-[1.02] glow-blue"
            >
              Confirmer l'abonnement
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
