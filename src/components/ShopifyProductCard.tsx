import { ArrowRight } from 'lucide-react';
import { formatPrice } from '@/data';
import type { Product } from '@/types';
import { productDetailPath } from '@/lib/productRoutes';

export function ShopifyProductCard({ product, onClick }: { product: Product; onClick: () => void }) {
  return (
    <a
      href={`${import.meta.env.BASE_URL.replace(/\/$/, '')}${productDetailPath(product.handle || product.id)}`}
      onClick={event => {
        if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        onClick();
      }}
      aria-label={`Voir ${product.name}`}
      className="card card-hover group block w-full overflow-hidden rounded-2xl text-left"
    >
      <div className="aspect-square overflow-hidden bg-ink-800">
        <img
          src={product.images[0] || '/nexora.svg'}
          alt={product.name}
          loading="lazy"
          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
        />
      </div>
      <div className="p-3 sm:p-4">
        <p className="line-clamp-2 min-h-10 text-sm font-semibold text-white">{product.name}</p>
        <p className="mt-1 truncate text-xs text-ink-300">{product.shopName}</p>
        <div className="mt-3 flex items-center justify-between gap-2">
          <span className="text-sm font-bold text-gradient-blue">{formatPrice(product.price, product.currency)}</span>
          <span className="inline-flex items-center gap-1 rounded-lg bg-gradient-accent px-3 py-2 text-xs font-semibold text-white">
            Voir <ArrowRight size={13} />
          </span>
        </div>
      </div>
    </a>
  );
}
