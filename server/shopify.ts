import { Router, type Request, type Response, type NextFunction } from 'express';
import { ReplitConnectors } from '@replit/connectors-sdk';
import { requireAuthenticatedUser, requireRole } from './auth.js';
import { getShopifyStorefrontConfig, shopifyStorefrontRequest } from './shopifyStorefront.js';
import { previewCheckoutGuard } from './previewCheckout.js';

const router = Router();
const SHOPIFY_ADMIN_API_PATH = '/admin/api/2026-04/graphql.json';
const CATALOG_CACHE_MS = 60_000;

type ShopifyMoney = { amount: string; currencyCode: string };
type ShopifyVariant = {
  id: string;
  title: string;
  availableForSale: boolean;
  quantityAvailable?: number | null;
  price: ShopifyMoney;
  compareAtPrice: ShopifyMoney | null;
};
type ShopifyProduct = {
  id: string;
  handle: string;
  title: string;
  description: string;
  productType: string;
  vendor: string;
  tags: string[];
  featuredImage: { url: string; altText: string | null } | null;
  images: { nodes: Array<{ url: string; altText: string | null }> };
  variants: { nodes: ShopifyVariant[] };
};
type CatalogData = {
  connectionStatus: 'connected' | 'unavailable';
  connectionMessage?: string;
  store: { name: string; storefrontUrl: string };
  products: ReturnType<typeof normalizeProduct>[];
};

const CATALOG_QUERY = `#graphql
  query NexoraCatalog {
    shop { name primaryDomain { url } }
    products(first: 50, sortKey: BEST_SELLING) {
      nodes {
        id handle title description productType vendor tags
        featuredImage { url altText }
        images(first: 10) { nodes { url altText } }
        variants(first: 50) {
          nodes {
            id title availableForSale
            price { amount currencyCode }
            compareAtPrice { amount currencyCode }
          }
        }
      }
    }
  }
`;

const PRODUCT_QUERY = `#graphql
  query NexoraProduct($handle: String!, $after: String) {
    shop { name primaryDomain { url } }
    product(handle: $handle) {
      id handle title description productType vendor tags
      featuredImage { url altText }
      images(first: 100, after: $after) {
        nodes { url altText }
        pageInfo { hasNextPage endCursor }
      }
      variants(first: 100) {
        nodes {
          id title availableForSale
          price { amount currencyCode }
          compareAtPrice { amount currencyCode }
        }
      }
    }
  }
`;

const SELLER_QUERY = `query NexoraSellerDashboard {
  shop { myshopifyDomain }
  products(first: 50, sortKey: UPDATED_AT, reverse: true) {
    nodes {
      id title handle status totalInventory featuredImage { url }
      variants(first: 20) {
        nodes { id title price inventoryQuantity availableForSale }
      }
    }
  }
  orders(first: 50, sortKey: CREATED_AT, reverse: true) {
    nodes {
      id name createdAt displayFinancialStatus displayFulfillmentStatus
      totalPriceSet { shopMoney { amount currencyCode } }
      lineItems(first: 5) { nodes { title quantity } }
    }
  }
}`;

const CHECKOUT_MUTATION = `#graphql
  mutation NexoraCreateCheckout($input: CartInput!) {
    cartCreate(input: $input) {
      cart { checkoutUrl }
      userErrors { field message }
    }
  }
`;

let catalogCache: { data: CatalogData; expiresAt: number } | undefined;
type AsyncHandler = (req: Request, res: Response, next: NextFunction) => Promise<void>;

function asyncHandler(handler: AsyncHandler) {
  return (req: Request, res: Response, _next: NextFunction) => {
    void handler(req, res, _next).catch(() => {
      if (!res.headersSent) {
        res.status(503).json({ error: 'La connexion Shopify est absente ou indisponible. Reconnectez Shopify dans Replit pour utiliser cette fonction.' });
      }
    });
  };
}

function normalizeProduct(product: ShopifyProduct, storeName: string) {
  const variants = product.variants.nodes.map((variant) => ({
    id: variant.id,
    title: variant.title,
    price: Number(variant.price.amount),
    currency: variant.price.currencyCode,
    compareAtPrice: variant.compareAtPrice ? Number(variant.compareAtPrice.amount) : undefined,
    availableForSale: variant.availableForSale,
    quantityAvailable: variant.quantityAvailable ?? null,
  }));
  const primaryVariant = variants[0];
  const images = product.images.nodes.map((image) => image.url);
  if (!images.length && product.featuredImage?.url) images.push(product.featuredImage.url);
  if (!images.length) images.push('/nexora.svg');
  const oldPrice = primaryVariant?.compareAtPrice && primaryVariant.compareAtPrice > primaryVariant.price
    ? primaryVariant.compareAtPrice
    : undefined;
  return {
    source: 'shopify' as const,
    id: product.handle,
    shopifyProductId: product.id,
    handle: product.handle,
    name: product.title,
    description: product.description,
    price: primaryVariant?.price ?? 0,
    oldPrice,
    currency: primaryVariant?.currency ?? 'USD',
    images,
    category: product.productType || 'Autre',
    shopId: 'shopify-store',
    shopName: product.vendor || storeName,
    shopAvatar: '/nexora.svg',
    shopVerified: false,
    rating: 0,
    reviewsCount: 0,
    stock: variants.reduce((sum, variant) => sum + (variant.quantityAvailable ?? 0), 0),
    availableForSale: variants.some((variant) => variant.availableForSale),
    sold: 0,
    tags: product.tags,
    country: '',
    variants,
  };
}

export async function getCatalog(): Promise<CatalogData> {
  if (catalogCache && Date.now() < catalogCache.expiresAt) return catalogCache.data;
  try {
    const result = await shopifyStorefrontRequest<{
      shop: { name: string; primaryDomain: { url: string } };
      products: { nodes: ShopifyProduct[] };
    }>(CATALOG_QUERY, undefined, true, 'catalog');
    const data: CatalogData = {
      connectionStatus: 'connected',
      store: {
        name: result.shop?.name || 'Boutique Shopify',
        storefrontUrl: result.shop?.primaryDomain?.url || '',
      },
      products: result.products.nodes.map((product) => normalizeProduct(product, result.shop?.name || 'Boutique Shopify')),
    };
    catalogCache = { data, expiresAt: Date.now() + CATALOG_CACHE_MS };
    return data;
  } catch (failure) {
    const reason = failure instanceof Error ? failure.message : '';
    if (process.env.NODE_ENV !== 'production') {
      console.error(`[Shopify catalog] Request failed: ${reason || 'Unknown error'}`);
    }
    const isSetupIssue = /connexion Shopify n’est pas disponible|Storefront API Shopify n’est pas configuré/i.test(reason);
    const data: CatalogData = {
      connectionStatus: 'unavailable',
      connectionMessage: isSetupIssue
        ? 'La boutique Shopify n’est pas encore reliée à ce projet. Vérifiez la connexion Shopify dans Replit, puis réessayez.'
        : 'Le catalogue Shopify est temporairement indisponible. Réessayez dans quelques instants.',
      store: { name: 'Boutique Shopify', storefrontUrl: '' },
      products: [],
    };
    catalogCache = { data, expiresAt: Date.now() + 15_000 };
    return data;
  }
}

async function shopifyAdminRequest<T>(query: string): Promise<T> {
  const response = await new ReplitConnectors().proxy('shopify-store', SHOPIFY_ADMIN_API_PATH, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ query }),
    signal: AbortSignal.timeout(20_000),
  });
  const payload = await response.json().catch(() => null) as { data?: T; errors?: Array<{ message?: string }> } | null;
  if (!response.ok || payload?.errors?.length || !payload?.data) {
    throw new Error('Les données vendeur ne sont pas accessibles via Shopify.');
  }
  return payload.data;
}

router.get('/catalog', asyncHandler(async (_req, res) => {
  res.json(await getCatalog());
}));

router.get('/products', asyncHandler(async (_req, res) => {
  res.json(await getCatalog());
}));

router.get('/product', asyncHandler(async (req, res) => {
  const handle = typeof req.query.handle === 'string' ? req.query.handle.trim() : '';
  if (!/^[a-z0-9][a-z0-9-]{0,254}$/i.test(handle)) {
    res.status(400).json({ error: 'Référence de produit invalide.' });
    return;
  }
  type ProductDetailResult = {
    shop: { name: string; primaryDomain: { url: string } };
    product: (ShopifyProduct & {
      images: ShopifyProduct['images'] & {
        pageInfo: { hasNextPage: boolean; endCursor: string | null };
      };
    }) | null;
  };
  const result = await shopifyStorefrontRequest<ProductDetailResult>(PRODUCT_QUERY, { handle });
  if (!result.product) {
    res.status(404).json({ error: 'Ce produit n’est pas disponible dans la boutique.' });
    return;
  }
  let pageInfo = result.product.images.pageInfo;
  const cursors = new Set<string>();
  while (pageInfo.hasNextPage) {
    if (!pageInfo.endCursor || cursors.has(pageInfo.endCursor)) {
      throw new Error('La pagination des images Shopify est invalide.');
    }
    cursors.add(pageInfo.endCursor);
    const next = await shopifyStorefrontRequest<ProductDetailResult>(PRODUCT_QUERY, { handle, after: pageInfo.endCursor });
    if (!next.product) {
      res.status(404).json({ error: 'Ce produit n’est plus disponible dans la boutique.' });
      return;
    }
    result.product.images.nodes.push(...next.product.images.nodes);
    pageInfo = next.product.images.pageInfo;
  }
  res.json({
    store: { name: result.shop.name, storefrontUrl: result.shop.primaryDomain.url },
    product: normalizeProduct(result.product, result.shop.name),
  });
}));

router.post('/checkout', requireAuthenticatedUser, previewCheckoutGuard, asyncHandler(async (req, res) => {
  const lines = req.body?.lines;
  if (!Array.isArray(lines) || lines.length === 0 || lines.length > 50) {
    res.status(400).json({ error: 'Le panier ne contient aucun produit valide.' });
    return;
  }
  const normalizedLines: Array<{ merchandiseId: string; quantity: number }> = [];
  for (const line of lines) {
    if (
      !line || typeof line !== 'object' ||
      typeof line.variantId !== 'string' ||
      !/^gid:\/\/shopify\/ProductVariant\/\d+$/.test(line.variantId) ||
      !Number.isInteger(line.quantity) || line.quantity < 1 || line.quantity > 99
    ) {
      res.status(400).json({ error: 'Le panier contient une variante ou une quantité invalide.' });
      return;
    }
    normalizedLines.push({ merchandiseId: line.variantId, quantity: line.quantity });
  }
  const result = await shopifyStorefrontRequest<{
    cartCreate: {
      cart: { checkoutUrl: string } | null;
      userErrors: Array<{ message: string }>;
    };
  }>(CHECKOUT_MUTATION, { input: { lines: normalizedLines } });
  const userError = result.cartCreate.userErrors[0];
  if (userError) {
    res.status(400).json({ error: userError.message });
    return;
  }
  const checkoutUrl = result.cartCreate.cart?.checkoutUrl;
  if (!checkoutUrl) {
    res.status(502).json({ error: 'Shopify n’a pas fourni de lien de paiement.' });
    return;
  }
  const url = new URL(checkoutUrl);
  const config = await getShopifyStorefrontConfig();
  if (!url.hostname.endsWith('.myshopify.com') && url.hostname !== config.shopDomain) {
    res.status(502).json({ error: 'Shopify a retourné une adresse de paiement inattendue.' });
    return;
  }
  if (process.env.NODE_ENV !== 'production') url.searchParams.set('channel', 'online_store');
  res.json({ checkoutUrl: url.toString() });
}));

router.get('/seller/dashboard', requireAuthenticatedUser, requireRole('seller', 'admin'), asyncHandler(async (_req, res) => {
  const [data, config] = await Promise.all([
    shopifyAdminRequest<{
      shop: { myshopifyDomain: string };
      products: { nodes: Array<{
        id: string; title: string; handle: string; status: string; totalInventory: number;
        featuredImage: { url: string } | null;
        variants: { nodes: Array<{ id: string; title: string; price: string; inventoryQuantity: number; availableForSale: boolean }> };
      }> };
      orders: { nodes: Array<{
        id: string; name: string; createdAt: string; displayFinancialStatus: string;
        displayFulfillmentStatus: string;
        totalPriceSet: { shopMoney: { amount: string; currencyCode: string } };
        lineItems: { nodes: Array<{ title: string; quantity: number }> };
      }> };
    }>(SELLER_QUERY),
    getShopifyStorefrontConfig(),
  ]);
  res.json({
    shopName: data.shop.myshopifyDomain,
    adminProductsUrl: `https://${config.shopDomain}/admin/products`,
    adminOrdersUrl: `https://${config.shopDomain}/admin/orders`,
    products: data.products.nodes.map((product) => ({
      id: product.id,
      title: product.title,
      handle: product.handle,
      status: product.status,
      totalInventory: product.totalInventory,
      imageUrl: product.featuredImage?.url ?? '/nexora.svg',
      variants: product.variants.nodes,
    })),
    orders: data.orders.nodes.map((order) => ({
      id: order.id,
      name: order.name,
      createdAt: order.createdAt,
      financialStatus: order.displayFinancialStatus,
      fulfillmentStatus: order.displayFulfillmentStatus,
      total: Number(order.totalPriceSet.shopMoney.amount),
      currency: order.totalPriceSet.shopMoney.currencyCode,
      items: order.lineItems.nodes,
    })),
  });
}));

export default router;
