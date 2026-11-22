import { useState } from 'react';
import { useApp } from '@/context/AppContext';
import { products, productReviews, users, formatPrice, formatNumber } from '@/data';
import { ArrowLeft, Star, CheckCircle2, Heart, ShoppingCart, Truck, Shield, RotateCcw, Plus, Minus, ChevronRight } from 'lucide-react';

export default function ProductDetail() {
  const { pageData, navigate, addToCart, likedProducts, toggleProductLike } = useApp();
  const product = products.find(p => p.id === pageData?.productId);
  const [imageIdx, setImageIdx] = useState(0);
  const [quantity, setQuantity] = useState(1);

  if (!product) {
    return <div className="p-8 text-center text-ink-200">Produit introuvable</div>;
  }

  const liked = likedProducts.has(product.id);
  const related = products.filter(p => p.category === product.category && p.id !== product.id).slice(0, 4);

  return (
    <div className="max-w-5xl mx-auto px-4 lg:px-6 py-6 pb-24 lg:pb-6">
      <button onClick={() => navigate('marketplace')} className="flex items-center gap-2 text-ink-200 hover:text-white mb-4 text-sm">
        <ArrowLeft size={18} /> Retour à la boutique
      </button>

      <div className="grid md:grid-cols-2 gap-6 mb-8">
        <div>
          <div className="relative aspect-square rounded-2xl overflow-hidden card mb-3">
            <img src={product.images[imageIdx]} alt={product.name} className="w-full h-full object-cover" />
            {product.oldPrice && (
              <span className="absolute top-3 left-3 bg-accent-pink text-white text-sm font-bold px-3 py-1.5 rounded-lg">
                -{Math.round((1 - product.price / product.oldPrice) * 100)}%
              </span>
            )}
          </div>
          {product.images.length > 1 && (
            <div className="flex gap-2">
              {product.images.map((img, i) => (
                <button
                  key={i}
                  onClick={() => setImageIdx(i)}
                  className={`w-16 h-16 rounded-xl overflow-hidden border-2 transition-all ${
                    imageIdx === i ? 'border-accent-blue' : 'border-transparent opacity-60'
                  }`}
                >
                  <img src={img} alt="" className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        <div>
          <div className="flex items-center gap-2 mb-2">
            <span className="text-xs px-2 py-1 rounded-full bg-nexora-500/20 text-nexora-300 font-medium">{product.category}</span>
            {product.stock > 0 ? (
              <span className="text-xs px-2 py-1 rounded-full bg-accent-green/20 text-accent-green font-medium">En stock</span>
            ) : (
              <span className="text-xs px-2 py-1 rounded-full bg-accent-red/20 text-accent-red font-medium">Rupture</span>
            )}
          </div>

          <h1 className="text-xl md:text-2xl font-bold text-white mb-3">{product.name}</h1>

          <div className="flex items-center gap-3 mb-4">
            <div className="flex items-center gap-1">
              <Star size={16} className="text-accent-orange" fill="#F59E0B" />
              <span className="text-sm font-semibold text-white">{product.rating}</span>
              <span className="text-xs text-ink-300">({product.reviewsCount} avis)</span>
            </div>
            <span className="text-ink-500">·</span>
            <span className="text-sm text-ink-200">{formatNumber(product.sold)} vendus</span>
          </div>

          <div className="flex items-center gap-3 mb-5">
            <span className="text-3xl font-bold text-gradient-blue">{formatPrice(product.price, product.currency)}</span>
            {product.oldPrice && <span className="text-lg text-ink-400 line-through">{formatPrice(product.oldPrice, product.currency)}</span>}
          </div>

          <p className="text-sm text-ink-100 leading-relaxed mb-5">{product.description}</p>

          <div className="flex flex-wrap gap-1.5 mb-5">
            {product.tags.map((t) => (
              <span key={t} className="text-xs px-2.5 py-1 rounded-full bg-ink-700/40 text-ink-200">#{t}</span>
            ))}
          </div>

          <div className="card rounded-2xl p-4 mb-5 flex items-center gap-3">
            <img src={product.shopAvatar} alt={product.shopName} className="w-12 h-12 rounded-xl object-cover" />
            <div className="flex-1">
              <div className="flex items-center gap-1">
                <p className="font-semibold text-white text-sm">{product.shopName}</p>
                {product.shopVerified && <CheckCircle2 size={14} className="text-accent-blue" />}
              </div>
              <p className="text-xs text-ink-300">{product.country}</p>
            </div>
            <button
              onClick={() => navigate('shop', { shopId: product.shopId })}
              className="text-xs text-accent-blue font-medium flex items-center gap-1"
            >
              Voir boutique <ChevronRight size={14} />
            </button>
          </div>

          <div className="flex items-center gap-3 mb-5">
            <span className="text-sm text-ink-200">Quantité:</span>
            <div className="flex items-center gap-3 glass rounded-full px-2 py-1">
              <button onClick={() => setQuantity(Math.max(1, quantity - 1))} className="w-7 h-7 rounded-full hover:bg-ink-700 flex items-center justify-center">
                <Minus size={14} className="text-white" />
              </button>
              <span className="text-sm font-semibold text-white w-6 text-center">{quantity}</span>
              <button onClick={() => setQuantity(quantity + 1)} className="w-7 h-7 rounded-full hover:bg-ink-700 flex items-center justify-center">
                <Plus size={14} className="text-white" />
              </button>
            </div>
            <span className="text-xs text-ink-300">{product.stock} disponibles</span>
          </div>

          <div className="flex gap-3">
            <button
              onClick={() => addToCart(product, quantity)}
              className="flex-1 bg-ink-700/60 hover:bg-ink-600/60 text-white font-semibold py-3.5 rounded-2xl transition-all flex items-center justify-center gap-2 border border-nexora-500/20"
            >
              <ShoppingCart size={18} /> Ajouter au panier
            </button>
            <button
              onClick={() => { addToCart(product, quantity); navigate('cart'); }}
              className="flex-1 bg-gradient-accent text-white font-semibold py-3.5 rounded-2xl transition-all hover:scale-[1.02] glow-blue"
            >
              Acheter maintenant
            </button>
            <button
              onClick={() => toggleProductLike(product.id)}
              className="w-12 h-12 rounded-2xl glass flex items-center justify-center hover:bg-ink-700/60 transition-colors"
            >
              <Heart size={20} className={liked ? 'text-accent-pink' : 'text-white'} fill={liked ? '#EC4899' : 'none'} />
            </button>
          </div>

          <div className="grid grid-cols-3 gap-2 mt-5">
            {[
              { icon: Truck, label: 'Livraison' },
              { icon: Shield, label: 'Paiement sécurisé' },
              { icon: RotateCcw, label: 'Retour 7 jours' },
            ].map((f, i) => {
              const Icon = f.icon;
              return (
                <div key={i} className="card rounded-xl p-3 text-center">
                  <Icon size={18} className="text-accent-blue mx-auto mb-1" />
                  <span className="text-[10px] text-ink-200">{f.label}</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <div className="mb-8">
        <h3 className="text-base font-bold text-white mb-4">Avis ({productReviews.length})</h3>
        <div className="space-y-3">
          {productReviews.map((r) => {
            const reviewUser = users.find(u => u.username === r.username);
            return (
            <div key={r.id} className="card rounded-2xl p-4">
              <div className="flex items-center gap-3 mb-2">
                <img src={r.avatar} alt={r.username} onClick={() => reviewUser && navigate('profile', { userId: reviewUser.id })} className={`w-9 h-9 rounded-full object-cover ${reviewUser ? 'cursor-pointer hover:ring-2 hover:ring-accent-blue/50 transition-all' : ''}`} />
                <div>
                  <p className={`text-sm font-semibold text-white ${reviewUser ? 'cursor-pointer hover:text-accent-blue transition-colors' : ''}`} onClick={() => reviewUser && navigate('profile', { userId: reviewUser.id })}>@{r.username}</p>
                  <div className="flex items-center gap-0.5">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <Star key={i} size={10} className={i < r.rating ? 'text-accent-orange' : 'text-ink-500'} fill={i < r.rating ? '#F59E0B' : 'none'} />
                    ))}
                  </div>
                </div>
                <span className="text-xs text-ink-300 ml-auto">{r.date}</span>
              </div>
              <p className="text-sm text-ink-100">{r.text}</p>
            </div>
            );
          })}
        </div>
      </div>

      {related.length > 0 && (
        <div>
          <h3 className="text-base font-bold text-white mb-4">Produits similaires</h3>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {related.map((p) => (
              <button
                key={p.id}
                onClick={() => { navigate('product', { productId: p.id }); setImageIdx(0); setQuantity(1); }}
                className="card card-hover rounded-2xl overflow-hidden text-left"
              >
                <img src={p.images[0]} alt={p.name} className="w-full aspect-square object-cover" />
                <div className="p-2">
                  <p className="text-xs text-white line-clamp-2">{p.name}</p>
                  <p className="text-sm font-bold text-gradient-blue mt-1">{formatPrice(p.price, p.currency)}</p>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
