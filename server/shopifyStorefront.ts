type StorefrontSettings = {
  shop_domain?: string;
  storefront_access_token?: string;
};

type StorefrontConfig = {
  shopDomain: string;
  storefrontAccessToken: string;
  tokenHeader: 'Shopify-Storefront-Private-Token' | 'X-Shopify-Storefront-Access-Token';
  source: 'environment' | 'connector';
};

type ConnectionResponse = {
  items?: Array<{ settings?: StorefrontSettings }>;
};

const STOREFRONT_API_VERSION = '2026-04';
const CONFIG_TTL_MS = 60_000;
const REQUEST_TIMEOUT_MS = 10_000;

let cachedConfig: { value: StorefrontConfig; expiresAt: number } | undefined;

function getEnvironmentStorefrontConfig(): StorefrontConfig | null {
  const shopDomain = process.env.SHOPIFY_STORE_DOMAIN?.trim();
  const storefrontAccessToken = process.env.SHOPIFY_STOREFRONT_ACCESS_TOKEN?.trim();
  if (!shopDomain && !storefrontAccessToken) return null;
  if (!shopDomain || !storefrontAccessToken) {
    throw new Error('SHOPIFY_STORE_DOMAIN et SHOPIFY_STOREFRONT_ACCESS_TOKEN doivent être configurés ensemble.');
  }

  const normalizedDomain = shopDomain.includes('://') ? shopDomain : `https://${shopDomain}`;
  let parsedDomain: URL;
  try {
    parsedDomain = new URL(normalizedDomain);
  } catch {
    throw new Error('SHOPIFY_STORE_DOMAIN doit être un domaine Shopify valide.');
  }
  if (
    parsedDomain.protocol !== 'https:' ||
    !/^[a-z0-9][a-z0-9-]*\.myshopify\.com$/i.test(parsedDomain.hostname) ||
    parsedDomain.username ||
    parsedDomain.password ||
    (parsedDomain.pathname !== '/' && parsedDomain.pathname !== '') ||
    parsedDomain.search ||
    parsedDomain.hash
  ) {
    throw new Error('SHOPIFY_STORE_DOMAIN doit être le domaine sécurisé de la boutique, au format boutique.myshopify.com.');
  }

  return {
    shopDomain: parsedDomain.hostname.toLowerCase(),
    storefrontAccessToken,
    tokenHeader: 'Shopify-Storefront-Private-Token',
    source: 'environment',
  };
}

export async function getShopifyStorefrontConfig(forceRefresh = false): Promise<StorefrontConfig> {
  const environmentConfig = getEnvironmentStorefrontConfig();
  if (environmentConfig) return environmentConfig;
  if (cachedConfig && !forceRefresh && Date.now() < cachedConfig.expiresAt) return cachedConfig.value;

  const hostname = process.env.REPLIT_CONNECTORS_HOSTNAME;
  const identity = process.env.REPL_IDENTITY
    ? `repl ${process.env.REPL_IDENTITY}`
    : process.env.WEB_REPL_RENEWAL
      ? `depl ${process.env.WEB_REPL_RENEWAL}`
      : null;
  if (!hostname || !identity) throw new Error('La connexion Shopify n’est pas disponible dans cet environnement.');

  const protocol = hostname.startsWith('localhost') ? 'http' : 'https';
  const url = new URL(`${protocol}://${hostname}/api/v2/connection`);
  url.searchParams.set('include_secrets', 'true');
  url.searchParams.set('connector_names', 'shopify-store');
  url.searchParams.set('refresh_policy', 'none');
  const response = await fetch(url, {
    headers: { Accept: 'application/json', X_REPLIT_TOKEN: identity },
    cache: 'no-store',
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  if (!response.ok) throw new Error(`Shopify connection settings unavailable (${response.status}).`);

  const data = await response.json() as ConnectionResponse;
  const settings = data.items?.[0]?.settings;
  if (!settings?.shop_domain || !settings.storefront_access_token) {
    throw new Error('Le Storefront API Shopify n’est pas configuré pour cette boutique.');
  }

  cachedConfig = {
    value: {
      shopDomain: settings.shop_domain,
      storefrontAccessToken: settings.storefront_access_token,
      tokenHeader: 'X-Shopify-Storefront-Access-Token',
      source: 'connector',
    },
    expiresAt: Date.now() + CONFIG_TTL_MS,
  };
  return cachedConfig.value;
}

export async function shopifyStorefrontRequest<T>(
  query: string,
  variables?: Record<string, unknown>,
  retryOnUnauthorized = true,
  debugLabel?: string,
): Promise<T> {
  const config = await getShopifyStorefrontConfig();
  const debug = Boolean(debugLabel) && process.env.NODE_ENV !== 'production';
  let response: Response;
  try {
    response = await fetch(`https://${config.shopDomain}/api/${STOREFRONT_API_VERSION}/graphql.json`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        [config.tokenHeader]: config.storefrontAccessToken,
      },
      body: JSON.stringify({ query, variables }),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  } catch (failure) {
    if (debug) {
      const message = failure instanceof Error ? failure.message : 'Unknown network error';
      console.error(`[Shopify ${debugLabel}] Storefront request failed before a response: ${message}`);
    }
    throw failure;
  }

  if ((response.status === 401 || response.status === 403) && retryOnUnauthorized && config.source === 'connector') {
    if (debug) console.warn(`[Shopify ${debugLabel}] received HTTP ${response.status}; refreshing the connection and retrying once.`);
    cachedConfig = undefined;
    await getShopifyStorefrontConfig(true);
    return shopifyStorefrontRequest<T>(query, variables, false, debugLabel);
  }

  const rawBody = await response.text().catch(() => '');
  if (debug) console.log(`[Shopify ${debugLabel}] raw Storefront response (HTTP ${response.status}): ${rawBody || '<empty body>'}`);
  type StorefrontResponse = {
    data?: T;
    errors?: Array<{ message?: string }>;
  };
  let payload: StorefrontResponse | null = null;
  try {
    payload = rawBody ? JSON.parse(rawBody) as StorefrontResponse : null;
  } catch {
    payload = null;
  }
  if (!response.ok || payload?.errors?.length || !payload?.data) {
    throw new Error('La boutique Shopify n’a pas pu répondre à cette demande.');
  }
  return payload.data;
}
