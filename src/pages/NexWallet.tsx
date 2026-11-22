import { useState } from 'react';
import { useApp } from '@/context/AppContext';
import { transactions, formatPrice } from '@/data';
import { ArrowUpRight, ArrowDownLeft, TrendingUp, TrendingDown, CreditCard, Download, Plus, Clock, CheckCircle2, XCircle, RefreshCw } from 'lucide-react';

export default function NexWallet() {
  const { country, showToast } = useApp();
  const [showWithdraw, setShowWithdraw] = useState(false);
  const [withdrawAmount, setWithdrawAmount] = useState('');
  const [withdrawMethod, setWithdrawMethod] = useState('');
  const [filter, setFilter] = useState<'all' | 'income' | 'expense' | 'withdrawal'>('all');

  const balance = 347.50;
  const totalIncome = transactions.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);
  const totalExpenses = transactions.filter(t => t.type !== 'income').reduce((s, t) => s + Math.abs(t.amount), 0);

  const filteredTx = filter === 'all' ? transactions : transactions.filter(t => {
    if (filter === 'income') return t.type === 'income';
    if (filter === 'expense') return t.type === 'expense' || t.type === 'commission' || t.type === 'subscription';
    return t.type === 'withdrawal';
  });

  const handleWithdraw = () => {
    if (!withdrawAmount || !withdrawMethod) {
      showToast('Renseignez le montant et le moyen de retrait', 'error');
      return;
    }
    setShowWithdraw(false);
    setWithdrawAmount('');
    setWithdrawMethod('');
    showToast('Demande de retrait soumise — en cours de traitement');
  };

  const statusIcon = (status: string) => {
    if (status === 'completed') return <CheckCircle2 size={14} className="text-accent-green" />;
    if (status === 'pending') return <Clock size={14} className="text-accent-orange" />;
    return <XCircle size={14} className="text-accent-red" />;
  };

  return (
    <div className="max-w-4xl mx-auto px-4 lg:px-6 py-6 pb-24 lg:pb-6">
      <h1 className="text-2xl font-display font-bold text-gradient mb-6">NexWallet</h1>

      <div className="relative rounded-3xl overflow-hidden p-6 mb-6 bg-gradient-to-br from-nexora-600 via-nexora-700 to-ink-850">
        <div className="absolute top-0 right-0 w-40 h-40 bg-accent-blue/10 rounded-full blur-3xl" />
        <div className="absolute bottom-0 left-0 w-32 h-32 bg-accent-purple/10 rounded-full blur-3xl" />

        <div className="relative">
          <div className="flex items-center justify-between mb-1">
            <span className="text-xs text-ink-200 uppercase tracking-wider">Solde disponible</span>
            <div className="flex items-center gap-2">
              <span className="text-xs text-ink-200">{country.flag} {country.currency}</span>
            </div>
          </div>
          <p className="text-4xl font-bold text-white mb-6">{formatPrice(balance, country.currency)}</p>

          <div className="flex gap-3">
            <button
              onClick={() => setShowWithdraw(true)}
              className="flex-1 bg-white/10 backdrop-blur-sm hover:bg-white/15 text-white text-sm font-semibold py-2.5 rounded-xl flex items-center justify-center gap-2 transition-colors"
            >
              <ArrowUpRight size={16} /> Retirer
            </button>
            <button
              onClick={() => showToast('Fonctionnalité de recharge en mode démonstration', 'info')}
              className="flex-1 bg-white/10 backdrop-blur-sm hover:bg-white/15 text-white text-sm font-semibold py-2.5 rounded-xl flex items-center justify-center gap-2 transition-colors"
            >
              <Plus size={16} /> Recharger
            </button>
            <button
              onClick={() => showToast('Relevé de compte — mode démonstration', 'info')}
              className="bg-white/10 backdrop-blur-sm hover:bg-white/15 text-white text-sm font-semibold px-4 py-2.5 rounded-xl transition-colors"
            >
              <Download size={16} />
            </button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-3 mb-6">
        <div className="card rounded-2xl p-4">
          <div className="flex items-center gap-2 mb-2">
            <div className="w-8 h-8 rounded-lg bg-accent-green/15 flex items-center justify-center">
              <TrendingUp size={16} className="text-accent-green" />
            </div>
            <span className="text-xs text-ink-300">Revenus</span>
          </div>
          <p className="text-lg font-bold text-white">{formatPrice(totalIncome, country.currency)}</p>
        </div>
        <div className="card rounded-2xl p-4">
          <div className="flex items-center gap-2 mb-2">
            <div className="w-8 h-8 rounded-lg bg-accent-red/15 flex items-center justify-center">
              <TrendingDown size={16} className="text-accent-red" />
            </div>
            <span className="text-xs text-ink-300">Dépenses</span>
          </div>
          <p className="text-lg font-bold text-white">{formatPrice(totalExpenses, country.currency)}</p>
        </div>
        <div className="card rounded-2xl p-4">
          <div className="flex items-center gap-2 mb-2">
            <div className="w-8 h-8 rounded-lg bg-accent-blue/15 flex items-center justify-center">
              <RefreshCw size={16} className="text-accent-blue" />
            </div>
            <span className="text-xs text-ink-300">Commissions</span>
          </div>
          <p className="text-lg font-bold text-white">{formatPrice(Math.round(totalIncome * 0.05), country.currency)}</p>
        </div>
      </div>

      <div className="flex gap-2 mb-4 overflow-x-auto scrollbar-hide">
        {([
          { key: 'all', label: 'Toutes' },
          { key: 'income', label: 'Revenus' },
          { key: 'expense', label: 'Dépenses' },
          { key: 'withdrawal', label: 'Retraits' },
        ] as { key: typeof filter; label: string }[]).map((f) => (
          <button
            key={f.key}
            onClick={() => setFilter(f.key)}
            className={`px-4 py-2 rounded-full text-sm font-medium whitespace-nowrap transition-all ${filter === f.key ? 'bg-gradient-accent text-white' : 'glass text-ink-200'}`}
          >
            {f.label}
          </button>
        ))}
      </div>

      <div className="space-y-2">
        {filteredTx.map((t) => {
          const isIncome = t.amount > 0;
          return (
            <div key={t.id} className="card rounded-2xl p-4 flex items-center gap-3">
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                isIncome ? 'bg-accent-green/15' : t.type === 'withdrawal' ? 'bg-accent-orange/15' : 'bg-accent-red/15'
              }`}>
                {isIncome ? <ArrowDownLeft size={18} className="text-accent-green" /> : <ArrowUpRight size={18} className={t.type === 'withdrawal' ? 'text-accent-orange' : 'text-accent-red'} />}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-white truncate">{t.title}</p>
                <div className="flex items-center gap-2 text-xs text-ink-300">
                  <span>{t.method}</span>
                  <span>·</span>
                  <span>{t.date}</span>
                </div>
              </div>
              <div className="text-right shrink-0">
                <p className={`text-sm font-bold ${isIncome ? 'text-accent-green' : 'text-accent-red'}`}>
                  {isIncome ? '+' : ''}{formatPrice(t.amount, t.currency)}
                </p>
                <div className="flex items-center justify-end gap-1 mt-0.5">
                  {statusIcon(t.status)}
                  <span className="text-[10px] text-ink-300">{t.status}</span>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {showWithdraw && (
        <div className="fixed inset-0 z-[60] bg-black/70 backdrop-blur-sm flex items-end md:items-center justify-center p-0 md:p-4 animate-fade-in" onClick={() => setShowWithdraw(false)}>
          <div className="glass-strong rounded-t-3xl md:rounded-3xl w-full max-w-md p-6 animate-slide-in-bottom" onClick={(e) => e.stopPropagation()}>
            <h2 className="text-xl font-bold text-white mb-4">Demande de retrait</h2>
            <div className="mb-4">
              <label className="text-xs text-ink-200 mb-1.5 block">Montant ({country.currency})</label>
              <input
                value={withdrawAmount}
                onChange={(e) => setWithdrawAmount(e.target.value)}
                type="number"
                placeholder="ex: 50.00"
                className="w-full bg-ink-800/60 rounded-2xl px-4 py-3 text-sm text-white placeholder:text-ink-300 outline-none border border-nexora-500/10 focus:border-accent-blue/40"
              />
              <p className="text-xs text-ink-300 mt-1">Solde disponible: {formatPrice(balance, country.currency)}</p>
            </div>
            <div className="mb-5">
              <label className="text-xs text-ink-200 mb-2 block">Moyen de retrait</label>
              <div className="space-y-2">
                {country.paymentMethods.map((m) => (
                  <button
                    key={m}
                    onClick={() => setWithdrawMethod(m)}
                    className={`w-full flex items-center gap-3 p-3.5 rounded-2xl border transition-all ${
                      withdrawMethod === m ? 'border-accent-blue bg-accent-blue/10' : 'border-nexora-500/15 bg-ink-800/40 hover:bg-ink-700/40'
                    }`}
                  >
                    <CreditCard size={16} className="text-ink-100" />
                    <span className="text-sm font-medium text-white flex-1 text-left">{m}</span>
                    {withdrawMethod === m && <CheckCircle2 size={18} className="text-accent-blue" />}
                  </button>
                ))}
              </div>
            </div>
            <div className="glass rounded-xl p-3 mb-5">
              <p className="text-xs text-ink-200"><strong className="text-accent-orange">Mode démonstration:</strong> Les retraits réels nécessitent l'intégration des prestataires de paiement réglementés.</p>
            </div>
            <button
              onClick={handleWithdraw}
              className="w-full bg-gradient-accent text-white font-semibold py-4 rounded-2xl transition-all hover:scale-[1.02] glow-blue"
            >
              Confirmer le retrait
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
