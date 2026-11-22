import { useCallback, useEffect, useState } from 'react';
import { getShopifyCatalog, type ShopifyCatalog } from '@/lib/shopifyApi';

export function useShopifyCatalog() {
  const [catalog, setCatalog] = useState<ShopifyCatalog | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const refresh = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setCatalog(await getShopifyCatalog());
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Le catalogue Shopify ne peut pas être chargé.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);
  return { catalog, products: catalog?.products ?? [], loading, error, refresh };
}
