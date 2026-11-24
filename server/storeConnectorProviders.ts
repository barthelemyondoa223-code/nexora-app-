import { createHash, createHmac } from 'node:crypto';

export type ConnectorProduct = {
  externalId: string;
  name: string;
  description: string;
  priceCents: number;
  stock: number;
  imageUrl: string | null;
};

type Fetcher = typeof fetch;
export type AmazonCredentials = {
  lwaClientId: string;
  lwaClientSecret: string;
  refreshToken: string;
  awsAccessKeyId: string;
  awsSecretAccessKey: string;
  roleArn: string;
  externalId?: string;
};
export type AmazonConfig = { sellerId: string; marketplaceId: string; region: 'na' | 'eu' | 'fe' };
export type AliCredentials = { appKey: string; appSecret: string; accessToken: string };

function sha256(value: string | Buffer) {
  return createHash('sha256').update(value).digest('hex');
}

function hmac(key: string | Buffer, value: string) {
  return createHmac('sha256', key).update(value).digest();
}

function awsEncode(value: string) {
  return encodeURIComponent(value).replace(/[!'()*]/g, character =>
    `%${character.charCodeAt(0).toString(16).toUpperCase()}`,
  );
}

function canonicalQuery(url: URL) {
  return [...url.searchParams.entries()]
    .map(([key, value]) => [awsEncode(key), awsEncode(value)] as const)
    .sort(([keyA, valueA], [keyB, valueB]) => keyA.localeCompare(keyB) || valueA.localeCompare(valueB))
    .map(([key, value]) => `${key}=${value}`)
    .join('&');
}

function signingKey(secret: string, date: string, region: string, service: string) {
  const dateKey = hmac(`AWS4${secret}`, date);
  const regionKey = hmac(dateKey, region);
  const serviceKey = hmac(regionKey, service);
  return hmac(serviceKey, 'aws4_request');
}

export function signAwsRequest(input: {
  method: string;
  url: URL;
  body?: string;
  accessKeyId: string;
  secretAccessKey: string;
  region: string;
  service: string;
  amzDate: string;
  headers?: Record<string, string>;
}) {
  const date = input.amzDate.slice(0, 8);
  const body = input.body ?? '';
  const headers = {
    host: input.url.host,
    ...(input.headers ?? {}),
    'x-amz-date': input.amzDate,
  };
  const signedHeaderNames = Object.keys(headers).map(key => key.toLowerCase()).sort();
  const canonicalHeaders = signedHeaderNames
    .map(key => `${key}:${headers[key as keyof typeof headers].trim().replace(/\s+/g, ' ')}\n`)
    .join('');
  const signedHeaders = signedHeaderNames.join(';');
  const canonicalRequest = [
    input.method.toUpperCase(),
    input.url.pathname || '/',
    canonicalQuery(input.url),
    canonicalHeaders,
    signedHeaders,
    sha256(body),
  ].join('\n');
  const scope = `${date}/${input.region}/${input.service}/aws4_request`;
  const stringToSign = `AWS4-HMAC-SHA256\n${input.amzDate}\n${scope}\n${sha256(canonicalRequest)}`;
  const signature = createHmac('sha256', signingKey(input.secretAccessKey, date, input.region, input.service))
    .update(stringToSign).digest('hex');
  return {
    canonicalRequest,
    signedHeaders,
    signature,
    authorization: `AWS4-HMAC-SHA256 Credential=${input.accessKeyId}/${scope}, SignedHeaders=${signedHeaders}, Signature=${signature}`,
  };
}

function amazonEndpoint(region: AmazonConfig['region']) {
  if (region === 'eu') return { host: 'sellingpartnerapi-eu.amazon.com', signingRegion: 'eu-west-1' };
  if (region === 'fe') return { host: 'sellingpartnerapi-fe.amazon.com', signingRegion: 'us-west-2' };
  return { host: 'sellingpartnerapi-na.amazon.com', signingRegion: 'us-east-1' };
}

function readXmlValue(xml: string, name: string) {
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = xml.match(new RegExp(`<${escaped}>([^<]+)</${escaped}>`));
  return match?.[1]?.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>');
}

async function assumeAmazonRole(
  credentials: AmazonCredentials,
  fetchImpl: Fetcher,
) {
  const timestamp = new Date().toISOString().replace(/[:-]|\.\d{3}/g, '');
  const url = new URL('https://sts.amazonaws.com/');
  url.searchParams.set('Action', 'AssumeRole');
  url.searchParams.set('Version', '2011-06-15');
  url.searchParams.set('RoleArn', credentials.roleArn);
  url.searchParams.set('RoleSessionName', 'nexora-seller-catalog');
  if (credentials.externalId) url.searchParams.set('ExternalId', credentials.externalId);
  const signed = signAwsRequest({
    method: 'GET', url, accessKeyId: credentials.awsAccessKeyId,
    secretAccessKey: credentials.awsSecretAccessKey, region: 'us-east-1',
    service: 'sts', amzDate: timestamp,
  });
  const response = await fetchImpl(url, {
    method: 'GET',
    headers: { Authorization: signed.authorization, 'x-amz-date': timestamp },
    signal: AbortSignal.timeout(20_000),
  });
  const xml = await response.text();
  if (!response.ok) throw new Error('Amazon AWS role access failed. Check the IAM key, Role ARN and external ID.');
  const accessKeyId = readXmlValue(xml, 'AccessKeyId');
  const secretAccessKey = readXmlValue(xml, 'SecretAccessKey');
  const sessionToken = readXmlValue(xml, 'SessionToken');
  if (!accessKeyId || !secretAccessKey || !sessionToken) {
    throw new Error('Amazon did not return temporary role credentials. Check the Role ARN and trust policy.');
  }
  return { accessKeyId, secretAccessKey, sessionToken };
}

async function getAmazonAccessToken(credentials: AmazonCredentials, fetchImpl: Fetcher) {
  const body = new URLSearchParams({
    grant_type: 'refresh_token',
    refresh_token: credentials.refreshToken,
    client_id: credentials.lwaClientId,
    client_secret: credentials.lwaClientSecret,
  });
  const response = await fetchImpl('https://api.amazon.com/auth/o2/token', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded', accept: 'application/json' },
    body,
    signal: AbortSignal.timeout(20_000),
  });
  const payload = await response.json().catch(() => null) as { access_token?: string } | null;
  if (!response.ok || !payload?.access_token) {
    throw new Error('Amazon Login with Amazon credentials were rejected. Check the client ID, client secret and refresh token.');
  }
  return payload.access_token;
}

async function amazonRequest(
  credentials: AmazonCredentials,
  config: AmazonConfig,
  path: string,
  query: Record<string, string>,
  accessToken: string,
  fetchImpl: Fetcher,
) {
  const { host, signingRegion } = amazonEndpoint(config.region);
  const url = new URL(`https://${host}${path}`);
  for (const [key, value] of Object.entries(query)) url.searchParams.set(key, value);
  const awsCredentials = await assumeAmazonRole(credentials, fetchImpl);
  const timestamp = new Date().toISOString().replace(/[:-]|\.\d{3}/g, '');
  const headers = {
    'x-amz-access-token': accessToken,
    'x-amz-security-token': awsCredentials.sessionToken,
  };
  const signed = signAwsRequest({
    method: 'GET', url, accessKeyId: awsCredentials.accessKeyId,
    secretAccessKey: awsCredentials.secretAccessKey, region: signingRegion,
    service: 'execute-api', amzDate: timestamp, headers,
  });
  const response = await fetchImpl(url, {
    method: 'GET',
    headers: { ...headers, Authorization: signed.authorization, 'x-amz-date': timestamp, accept: 'application/json' },
    signal: AbortSignal.timeout(20_000),
  });
  const payload = await response.json().catch(() => null) as Record<string, unknown> | null;
  if (!response.ok || !payload) {
    throw new Error(`Amazon SP-API request failed (${response.status}). Check the seller role, marketplace and catalog permissions.`);
  }
  return payload;
}

async function amazonListings(credentials: AmazonCredentials, config: AmazonConfig, fetchImpl: Fetcher) {
  const accessToken = await getAmazonAccessToken(credentials, fetchImpl);
  const allItems: Record<string, unknown>[] = [];
  let pageToken = '';
  for (let page = 0; page < 5; page += 1) {
    const query: Record<string, string> = {
      marketplaceIds: config.marketplaceId,
      includedData: 'summaries,attributes,offers,fulfillmentAvailability',
      pageSize: '20',
      sortBy: 'lastUpdatedDate',
      sortOrder: 'DESC',
    };
    if (pageToken) query.pageToken = pageToken;
    const result = await amazonRequest(
      credentials, config, `/listings/2021-08-01/items/${encodeURIComponent(config.sellerId)}`,
      query, accessToken, fetchImpl,
    );
    if (Array.isArray(result.items)) allItems.push(...result.items as Record<string, unknown>[]);
    const pagination = result.pagination as { nextToken?: string } | undefined;
    pageToken = pagination?.nextToken ?? '';
    if (!pageToken) break;
  }
  return allItems;
}

function firstValue(value: unknown): unknown {
  if (Array.isArray(value)) return firstValue(value[0]);
  if (value && typeof value === 'object' && 'value' in value) return firstValue((value as { value: unknown }).value);
  return value;
}

function toAmazonProducts(items: Record<string, unknown>[]): ConnectorProduct[] {
  const products: ConnectorProduct[] = [];
  for (const item of items) {
    const summaries = item.summaries as Array<Record<string, unknown>> | undefined;
    const summary = summaries?.[0] ?? {};
    const attributes = item.attributes as Record<string, unknown> | undefined;
    const name = String(summary.itemName ?? firstValue(attributes?.item_name) ?? '').trim();
    const sku = typeof item.sku === 'string' ? item.sku.trim() : '';
    const offers = item.offers as Array<Record<string, unknown>> | undefined;
    const offerPrice = offers?.[0]?.price as Record<string, unknown> | undefined;
    const listedPrice = firstValue(attributes?.list_price) as Record<string, unknown> | string | undefined;
    const rawAmount = offerPrice?.amount ?? (typeof listedPrice === 'object' ? listedPrice.value : listedPrice);
    const currency = String(offerPrice?.currency ?? offerPrice?.currencyCode ?? (typeof listedPrice === 'object' ? listedPrice.currency : '') ?? '');
    const price = Number(rawAmount);
    const availability = item.fulfillmentAvailability as Array<Record<string, unknown>> | undefined;
    const stock = availability?.reduce((sum, entry) => sum + (Number(entry.quantity) || 0), 0) ?? 0;
    const imageInfo = summary.mainImage as Record<string, unknown> | undefined;
    const image = typeof imageInfo?.link === 'string'
      ? imageInfo.link
      : String(firstValue(attributes?.main_product_image_locator) ?? '');
    const bullets = firstValue(attributes?.bullet_point);
    const description = Array.isArray(bullets)
      ? bullets.map(value => String(firstValue(value) ?? '').trim()).filter(Boolean).join('\n')
      : String(firstValue(attributes?.product_description) ?? '').trim();
    if (!sku || !name || !Number.isFinite(price) || price <= 0 || price * 100 > 100_000_000 || currency !== 'USD') continue;
    products.push({
      externalId: sku,
      name: name.slice(0, 120),
      description: description.slice(0, 2000),
      priceCents: Math.round(price * 100),
      stock: Math.max(0, Math.min(1_000_000, Math.floor(stock))),
      imageUrl: /^https:\/\//i.test(image) ? image : null,
    });
  }
  return products;
}

export async function testAmazonConnector(
  credentials: AmazonCredentials,
  config: AmazonConfig,
  fetchImpl: Fetcher = fetch,
) {
  const accessToken = await getAmazonAccessToken(credentials, fetchImpl);
  const { host, signingRegion } = amazonEndpoint(config.region);
  const url = new URL(`https://${host}/sellers/v1/marketplaceParticipations`);
  const timestamp = new Date().toISOString().replace(/[:-]|\.\d{3}/g, '');
  const awsCredentials = await assumeAmazonRole(credentials, fetchImpl);
  const headers = { 'x-amz-access-token': accessToken, 'x-amz-security-token': awsCredentials.sessionToken };
  const signed = signAwsRequest({
    method: 'GET', url, accessKeyId: awsCredentials.accessKeyId,
    secretAccessKey: awsCredentials.secretAccessKey, region: signingRegion,
    service: 'execute-api', amzDate: timestamp, headers,
  });
  const response = await fetchImpl(url, {
    headers: { ...headers, Authorization: signed.authorization, 'x-amz-date': timestamp, accept: 'application/json' },
    signal: AbortSignal.timeout(20_000),
  });
  if (!response.ok) throw new Error(`Amazon SP-API access failed (${response.status}). Check the application roles and seller authorization.`);
  const payload = await response.json() as { payload?: unknown };
  const rawParticipations = payload.payload;
  const marketplaces = Array.isArray(rawParticipations)
    ? rawParticipations.map(item => (item as { marketplace?: unknown }).marketplace ?? item)
    : (rawParticipations as { marketplaces?: unknown[] } | undefined)?.marketplaces ?? [];
  if (marketplaces.length && !marketplaces.some(item => {
    const marketplace = item as { id?: string; marketplaceId?: string };
    return marketplace.id === config.marketplaceId || marketplace.marketplaceId === config.marketplaceId;
  })) {
    throw new Error('The selected Amazon marketplace is not authorized for this seller account.');
  }
  return { message: 'Amazon SP-API connecté.', productCount: undefined as number | undefined };
}

export async function syncAmazonProducts(
  credentials: AmazonCredentials,
  config: AmazonConfig,
  fetchImpl: Fetcher = fetch,
) {
  const items = await amazonListings(credentials, config, fetchImpl);
  const products = toAmazonProducts(items);
  return { products, skipped: items.length - products.length };
}

function aliSign(parameters: Record<string, string>, appSecret: string) {
  const canonical = Object.keys(parameters).filter(key => key !== 'sign').sort()
    .map(key => `${key}${parameters[key]}`).join('');
  return createHmac('sha256', appSecret).update(canonical).digest('hex').toUpperCase();
}

async function aliProductPage(
  credentials: AliCredentials,
  page: number,
  fetchImpl: Fetcher,
) {
  const parameters: Record<string, string> = {
    app_key: credentials.appKey,
    method: 'aliexpress.solution.product.list.get',
    timestamp: new Date().toISOString().replace('T', ' ').slice(0, 19),
    format: 'json',
    v: '2.0',
    sign_method: 'sha256',
    access_token: credentials.accessToken,
    param_json: JSON.stringify({
      aeop_a_e_product_list_query: {
        current_page: page,
        page_size: 50,
        product_status_type: 'onSelling',
      },
    }),
  };
  parameters.sign = aliSign(parameters, credentials.appSecret);
  const response = await fetchImpl('https://api-sg.aliexpress.com/sync', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded', accept: 'application/json' },
    body: new URLSearchParams(parameters),
    signal: AbortSignal.timeout(20_000),
  });
  const payload = await response.json().catch(() => null) as unknown;
  if (!response.ok || !payload || typeof payload !== 'object') {
    throw new Error(`AliExpress Open Platform request failed (${response.status}). Check the app key, access token and product-list permission.`);
  }
  const root = payload as Record<string, unknown>;
  if (findValue(root, ['error_response', 'errorResponse']) !== undefined) {
    throw new Error('AliExpress rejected the product-list request. Check the access token and product-list permission.');
  }
  return root;
}

function findAliProductList(value: unknown): Record<string, unknown>[] | null {
  if (!value || typeof value !== 'object') return null;
  if (Array.isArray(value)) {
    for (const item of value) {
      const found = findAliProductList(item);
      if (found) return found;
    }
    return null;
  }
  const record = value as Record<string, unknown>;
  const list = record.aeop_a_e_product_display_d_t_o_list ?? record.aeopAEProductDisplayDTOList;
  if (Array.isArray(list)) return list as Record<string, unknown>[];
  for (const child of Object.values(record)) {
    const found = findAliProductList(child);
    if (found) return found;
  }
  return null;
}

function toAliProducts(items: Record<string, unknown>[]): ConnectorProduct[] {
  return items.flatMap(item => {
    const externalId = String(item.product_id ?? item.productId ?? '').trim();
    const name = String(item.subject ?? item.product_title ?? item.productTitle ?? '').trim();
    const price = Number(item.product_min_price ?? item.productMinPrice);
    const currency = String(item.currency_code ?? item.currencyCode ?? '');
    const rawImages = item.product_image_urls ?? item.productImageUrls ?? item.image_url ?? '';
    const image = Array.isArray(rawImages) ? rawImages[0] : String(rawImages).split(/[|,;]/)[0];
    if (!externalId || !name || !Number.isFinite(price) || price <= 0 || price * 100 > 100_000_000 || currency !== 'USD') return [];
    const rawStock = Number(item.product_stock ?? item.stock ?? item.inventory ?? 0);
    return [{
      externalId,
      name: name.slice(0, 120),
      description: String(item.detail ?? item.description ?? '').slice(0, 2000),
      priceCents: Math.round(price * 100),
      stock: Math.max(0, Math.min(1_000_000, Math.floor(Number.isFinite(rawStock) ? rawStock : 0))),
      imageUrl: typeof image === 'string' && /^https:\/\//i.test(image) ? image : null,
    }];
  });
}

async function aliListings(credentials: AliCredentials, fetchImpl: Fetcher) {
  const products: Record<string, unknown>[] = [];
  for (let page = 1; page <= 3; page += 1) {
    const payload = await aliProductPage(credentials, page, fetchImpl);
    const result = findAliProductList(payload) ?? [];
    products.push(...result);
    const totalPages = Number(findValue(payload, ['total_page', 'totalPage']) ?? 1);
    if (result.length < 50 || page >= totalPages) break;
  }
  return products;
}

function findValue(value: unknown, names: string[]): unknown {
  if (!value || typeof value !== 'object') return undefined;
  if (Array.isArray(value)) {
    for (const child of value) {
      const found = findValue(child, names);
      if (found !== undefined) return found;
    }
    return undefined;
  }
  const record = value as Record<string, unknown>;
  for (const name of names) if (name in record) return record[name];
  for (const child of Object.values(record)) {
    const found = findValue(child, names);
    if (found !== undefined) return found;
  }
  return undefined;
}

export async function testAliExpressConnector(credentials: AliCredentials, fetchImpl: Fetcher = fetch) {
  const payload = await aliProductPage(credentials, 1, fetchImpl);
  const items = findAliProductList(payload) ?? [];
  return { message: 'AliExpress Open Platform connecté.', productCount: items.length };
}

export async function syncAliExpressProducts(credentials: AliCredentials, fetchImpl: Fetcher = fetch) {
  const items = await aliListings(credentials, fetchImpl);
  const products = toAliProducts(items);
  return { products, skipped: items.length - products.length };
}
