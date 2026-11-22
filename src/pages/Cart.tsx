import { useState } from 'react';
import { useApp } from '@/context/AppContext';
import { formatPrice } from '@/data';
import { ArrowLeft, Trash2, Plus, Minus, ShoppingBag, Tag, Truck, Shield, CheckCircle2, CreditCard } from 'lucide-react';

export default function Cart() {
  const { cart, updateQuantity, removeFromCart, cartTotal, clearCart, navigate, country, showToast } = useApp();
  const [showCheckout, setShowCheckout] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<string>('');
  const [orderPlaced, setOrderPlaced] = useState(false);
  const [orderTotal, setOrderTotal] = useState(0);

  const shipping = cartTotal > 75 ? 0 : 4.99;
  const total = cartTotal + shipping;

  const handleCheckout = () => {
    if (!paymentMethod) {
      showToast('Sélectionnez un moyen de paiement', 'error');
      return;
    }
    setOrderTotal(total);
    clearCart();
    setOrderPlaced(true);
  };

  if (orderPlaced) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-20 text-center">
        <div className="w-20 h-20 rounded-full bg-accent-green/20 flex items-center justify-center mx-auto mb-4 animate-bounce-sm">
          <CheckCircle2 size={40} className="text-accent-green" />
        </div>
        <h1 className="text-2xl font-bold text-white mb-2">Commande confirmée!</h1>
        <p className="text-ink-200 mb-1">Votre commande de {formatPrice(orderTotal, country.currency)} a été passée avec succès.</p>
        <p className="text-sm text-ink-300 mb-6">Mode démonstration — aucun paiement réel n'a été effectué.</p>
        <button
          onClick={() => { navigate('marketplace'); }}
          className="bg-gradient-accent text-white font-semibold px-6 py-3 rounded-2xl"
        >
          Continuer mes achats
        </button>
      </div>
    );
  }

  if (cart.length === 0) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-20 text-center">
        <div className="w-20 h-20 rounded-full bg-ink-700/40 flex items-center justify-center mx-auto mb-4">
          <ShoppingBag size={36} className="text-ink-300" />
        </div>
        <h1 className="text-xl font-bold text-white mb-2">Votre panier est vide</h1>
        <p className="text-ink-200 mb-6">Découvrez les produits de nos boutiques internationales</p>
        <button onClick={() => navigate('marketplace')} className="bg-gradient-accent text-white font-semibold px-6 py-3 rounded-2xl">
          Parcourir la marketplace
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 lg:px-6 py-6 pb-24 lg:pb-6">
      <button onClick={() => navigate('marketplace')} className="flex items-center gap-2 text-ink-200 hover:text-white mb-4 text-sm">
        <ArrowLeft size={18} /> Continuer mes achats
      </button>

      <h1 className="text-2xl font-display font-bold text-white mb-6">Mon panier ({cart.length})</h1>

      <div className="grid lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-3">
          {cart.map((item) => (
            <div key={item.product.id} className="card rounded-2xl p-4 flex gap-4">
              <img src={item.product.images[0]} alt={item.product.name} className="w-20 h-20 rounded-xl object-cover shrink-0" />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-white line-clamp-2">{item.product.name}</p>
                <p className="text-xs text-ink-300 mt-0.5">{item.product.shopName}</p>
                <p className="text-sm font-bold text-gradient-blue mt-1">{formatPrice(item.product.price, item.product.currency)}</p>
                <div className="flex items-center justify-between mt-2">
                  <div className="flex items-center gap-2 glass rounded-full px-2 py-1">
                    <button onClick={() => updateQuantity(item.product.id, item.quantity - 1)} className="w-6 h-6 rounded-full hover:bg-ink-700 flex items-center justify-center">
                      <Minus size={12} className="text-white" />
                    </button>
                    <span className="text-sm text-white w-5 text-center">{item.quantity}</span>
                    <button onClick={() => updateQuantity(item.product.id, item.quantity + 1)} className="w-6 h-6 rounded-full hover:bg-ink-700 flex items-center justify-center">
                      <Plus size={12} className="text-white" />
                    </button>
                  </div>
                  <button onClick={() => removeFromCart(item.product.id)} className="text-ink-300 hover:text-accent-red">
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>
              <div className="text-right shrink-0">
                <p className="text-sm font-bold text-white">{formatPrice(item.product.price * item.quantity, item.product.currency)}</p>
              </div>
            </div>
          ))}
        </div>

        <div className="space-y-4">
          <div className="card rounded-2xl p-5">
            <h3 className="font-semibold text-white mb-4">Résumé de la commande</h3>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between text-ink-200">
                <span>Sous-total</span>
                <span className="text-white">{formatPrice(cartTotal, country.currency)}</span>
              </div>
              <div className="flex justify-between text-ink-200">
                <span>Livraison</span>
                <span className="text-white">{shipping === 0 ? 'Gratuite' : formatPrice(shipping, country.currency)}</span>
              </div>
              {shipping === 0 && (
                <p className="text-xs text-accent-green flex items-center gap-1">
                  <Truck size={12} /> Livraison gratuite!
                </p>
              )}
              <div className="h-px bg-nexora-500/15 my-2" />
              <div className="flex justify-between">
                <span className="font-semibold text-white">Total</span>
                <span className="font-bold text-gradient-blue text-lg">{formatPrice(total, country.currency)}</span>
              </div>
            </div>
            <button
              onClick={() => setShowCheckout(true)}
              className="w-full mt-4 bg-gradient-accent text-white font-semibold py-3.5 rounded-2xl transition-all hover:scale-[1.02] glow-blue"
            >
              Passer commande
            </button>
            <div className="flex items-center justify-center gap-3 mt-3 text-[10px] text-ink-300">
              <span className="flex items-center gap-1"><Shield size={12} /> Sécurisé</span>
              <span className="flex items-center gap-1"><Truck size={12} /> Suivi</span>
            </div>
          </div>
        </div>
      </div>

      {showCheckout && (
        <div className="fixed inset-0 z-[60] bg-black/70 backdrop-blur-sm flex items-end md:items-center justify-center p-0 md:p-4 animate-fade-in">
          <div className="glass-strong rounded-t-3xl md:rounded-3xl w-full max-w-lg max-h-[85vh] overflow-y-auto scrollbar-thin p-6 animate-slide-in-bottom">
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-xl font-bold text-white">Paiement</h2>
              <button onClick={() => setShowCheckout(false)} className="text-ink-200 hover:text-white">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M18 6 6 18M6 6l12 12"/></svg>
              </button>
            </div>

            <div className="card rounded-2xl p-4 mb-4">
              <div className="flex justify-between text-sm mb-1">
                <span className="text-ink-200">Total à payer</span>
                <span className="font-bold text-gradient-blue text-lg">{formatPrice(total, country.currency)}</span>
              </div>
              <div className="flex justify-between text-xs text-ink-300">
                <span>Devise: {country.currency}</span>
                <span>{country.nameFr}</span>
              </div>
            </div>

            <h4 className="text-sm font-semibold text-ink-100 mb-3">Moyen de paiement</h4>
            <div className="space-y-2 mb-5">
              {country.paymentMethods.map((method) => (
                <button
                  key={method}
                  onClick={() => setPaymentMethod(method)}
                  className={`w-full flex items-center gap-3 p-3.5 rounded-2xl border transition-all ${
                    paymentMethod === method
                      ? 'border-accent-blue bg-accent-blue/10'
                      : 'border-nexora-500/15 bg-ink-800/40 hover:bg-ink-700/40'
                  }`}
                >
                  <div className="w-10 h-10 rounded-xl bg-gradient-blue flex items-center justify-center">
                    <CreditCard size={18} className="text-white" />
                  </div>
                  <span className="text-sm font-medium text-white flex-1 text-left">{method}</span>
                  {paymentMethod === method && <CheckCircle2 size={18} className="text-accent-blue" />}
                </button>
              ))}
            </div>

            <div className="card rounded-2xl p-3 mb-5 flex items-center gap-2">
              <Tag size={14} className="text-accent-orange" />
              <input
                placeholder="Code promo"
                className="flex-1 bg-transparent text-sm text-white placeholder:text-ink-300 outline-none"
              />
              <button onClick={() => showToast('Code promo — mode démonstration', 'info')} className="text-xs text-accent-blue font-medium">Appliquer</button>
            </div>

            <div className="glass rounded-xl p-3 mb-5">
              <p className="text-xs text-ink-200">
                <strong className="text-accent-orange">Mode démonstration:</strong> Aucun paiement réel ne sera effectué. Les paiements réels nécessitent l'intégration et la validation des prestataires.
              </p>
            </div>

            <button
              onClick={handleCheckout}
              className="w-full bg-gradient-accent text-white font-semibold py-4 rounded-2xl transition-all hover:scale-[1.02] glow-blue text-lg"
            >
              Confirmer — {formatPrice(total, country.currency)}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
