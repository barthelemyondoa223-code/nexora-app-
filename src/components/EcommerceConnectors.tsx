import { useCallback, useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, ExternalLink, KeyRound, LoaderCircle, RefreshCw, ShieldCheck, Store } from 'lucide-react';
import { getShopifyCatalog } from '@/lib/shopifyApi';
import { storeRequest } from '@/lib/storesApi';

type Provider = 'amazon' | 'aliexpress';
type Connector = {
  provider: Provider;
  status: 'configured' | 'connected' | 'error';
  statusMessage: string;
  publicConfig: Record<string, string>;
  maskedCredentials: Record<string, string>;
  lastTestedAt: string | null;
  lastSyncedAt: string | null;
};
type ConnectorPayload = { connectors: Connector[] };
type ConnectorForm = {
  sellerId: string;
  marketplaceId: string;
  region: 'na' | 'eu' | 'fe';
  lwaClientId: string;
  lwaClientSecret: string;
  refreshToken: string;
  awsAccessKeyId: string;
  awsSecretAccessKey: string;
  roleArn: string;
  externalId: string;
  appKey: string;
  appSecret: string;
  accessToken: string;
  storeUrl: string;
};

const emptyForm: ConnectorForm = {
  sellerId: '', marketplaceId: '', region: 'na', lwaClientId: '', lwaClientSecret: '',
  refreshToken: '', awsAccessKeyId: '', awsSecretAccessKey: '', roleArn: '', externalId: '',
  appKey: '', appSecret: '', accessToken: '', storeUrl: '',
};
const inputClass = 'mt-1.5 w-full rounded-xl border border-white/10 bg-ink-900/80 px-3 py-2.5 text-sm text-white placeholder:text-ink-500 focus:border-accent-blue/50 focus:outline-none';

export default function EcommerceConnectors() {
  const [connectors, setConnectors] = useState<Connector[]>([]);
  const [form, setForm] = useState<ConnectorForm>(emptyForm);
  const [shopifyState, setShopifyState] = useState<'loading' | 'connected' | 'error'>('loading');
  const [shopifyCount, setShopifyCount] = useState(0);
  const [shopifyName, setShopifyName] = useState('');
  const [busy, setBusy] = useState<Provider | 'shopify' | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const refreshConnectors = useCallback(async () => {
    const result = await storeRequest<ConnectorPayload>('/connectors');
    setConnectors(result.connectors);
    const savedAmazon = result.connectors.find(item=>item.provider==='amazon');
    const savedAliExpress = result.connectors.find(item=>item.provider==='aliexpress');
    setForm(current=>({
      ...current,
      sellerId:savedAmazon?.publicConfig.sellerId||current.sellerId,
      marketplaceId:savedAmazon?.publicConfig.marketplaceId||current.marketplaceId,
      region:(savedAmazon?.publicConfig.region as ConnectorForm['region'])||current.region,
      storeUrl:savedAliExpress?.publicConfig.storeUrl||current.storeUrl,
    }));
  }, []);

  const refreshShopify = useCallback(async () => {
    setShopifyState('loading');
    try {
      const catalog = await getShopifyCatalog();
      setShopifyName(catalog.store.name);
      setShopifyCount(catalog.products.length);
      setShopifyState('connected');
    } catch {
      setShopifyState('error');
      setShopifyCount(0);
    }
  }, []);

  useEffect(() => {
    void Promise.all([refreshConnectors(), refreshShopify()]).catch(failure => {
      setError(failure instanceof Error ? failure.message : 'Les connecteurs ne peuvent pas être chargés.');
    });
  }, [refreshConnectors, refreshShopify]);

  function connector(provider: Provider) {
    return connectors.find(item => item.provider === provider);
  }

  function setField(field: keyof ConnectorForm, value: string) {
    setForm(current => ({ ...current, [field]: value }));
  }

  async function save(provider: Provider) {
    setBusy(provider); setError(''); setNotice('');
    try {
      const payload = provider === 'amazon'
        ? {
            sellerId: form.sellerId, marketplaceId: form.marketplaceId, region: form.region,
            lwaClientId: form.lwaClientId, lwaClientSecret: form.lwaClientSecret,
            refreshToken: form.refreshToken, awsAccessKeyId: form.awsAccessKeyId,
            awsSecretAccessKey: form.awsSecretAccessKey, roleArn: form.roleArn, externalId: form.externalId,
          }
        : { appKey: form.appKey, appSecret: form.appSecret, accessToken: form.accessToken, storeUrl: form.storeUrl };
      await storeRequest(`/connectors/${provider}`, 'PUT', payload);
      setForm(current => provider === 'amazon'
        ? { ...current, lwaClientId:'',lwaClientSecret: '', refreshToken: '', awsAccessKeyId: '', awsSecretAccessKey: '', roleArn:'',externalId: '' }
        : { ...current, appKey:'',appSecret: '', accessToken: '' });
      await refreshConnectors();
      setNotice('Identifiants chiffrés et enregistrés. Ils ne seront plus affichés.');
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Enregistrement impossible.');
    } finally {
      setBusy(null);
    }
  }

  async function test(provider: Provider) {
    setBusy(provider); setError(''); setNotice('');
    try {
      const result = await storeRequest<{ connector: Connector; productCount: number }>(`/connectors/${provider}/test`, 'POST', {});
      setConnectors(current => [...current.filter(item => item.provider !== provider), result.connector]);
      setNotice(result.productCount === undefined
        ? 'Connexion validée. Le catalogue peut être synchronisé.'
        : `Connexion validée · ${result.productCount} produit(s) vendeur détecté(s).`);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Le test du connecteur a échoué.');
      await refreshConnectors().catch(() => undefined);
    } finally {
      setBusy(null);
    }
  }

  async function sync(provider: Provider) {
    setBusy(provider); setError(''); setNotice('');
    try {
      const result = await storeRequest<{ connector: Connector; imported: number; updated: number; skipped: number; message: string }>(`/connectors/${provider}/sync`, 'POST', {});
      setConnectors(current => [...current.filter(item => item.provider !== provider), result.connector]);
      setNotice(`${result.message} Les produits importés sont publiés dans la boutique Nexora.`);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'La synchronisation du catalogue a échoué.');
      await refreshConnectors().catch(() => undefined);
    } finally {
      setBusy(null);
    }
  }

  async function testShopify() {
    setBusy('shopify'); setError(''); setNotice('');
    try {
      const catalog=await getShopifyCatalog();
      setShopifyName(catalog.store.name);setShopifyCount(catalog.products.length);setShopifyState('connected');
      setNotice('Catalogue Shopify actualisé. Les produits Shopify restent gérés par Shopify et apparaissent dans la Boutique Nexora sans copie de stock.');
    } catch {
      setShopifyState('error');setShopifyCount(0);
      setError('La connexion Shopify n’a pas pu être vérifiée.');
    } finally { setBusy(null); }
  }

  const amazon = connector('amazon');
  const aliexpress = connector('aliexpress');

  return <section className="mt-7 rounded-3xl border border-white/[.07] bg-gradient-to-br from-ink-850/90 via-ink-900/90 to-[#080d19] p-4 shadow-[0_20px_65px_-45px_rgba(0,212,255,0.24)] sm:p-6">
    <div className="mb-5 flex items-start gap-3">
      <div className="rounded-xl border border-accent-blue/20 bg-accent-blue/10 p-2.5 text-accent-blue"><Store size={19}/></div>
      <div>
        <h2 className="font-display text-lg font-bold text-white">Connecteurs e-commerce</h2>
        <p className="mt-1 text-xs leading-5 text-ink-300">Shopify via Replit, Amazon Selling Partner et AliExpress Open Platform. Les clés manuelles sont chiffrées avant stockage PostgreSQL.</p>
      </div>
    </div>
    {error&&<p role="alert" className="mb-4 rounded-xl border border-red-400/20 bg-red-400/5 p-3 text-sm text-red-200">{error}</p>}
    {notice&&<p role="status" className="mb-4 rounded-xl border border-emerald-400/20 bg-emerald-400/5 p-3 text-sm text-emerald-200">{notice}</p>}

    <div className="space-y-4">
      <article className="rounded-2xl border border-white/[.07] bg-black/15 p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3"><div className="rounded-xl bg-emerald-500/10 p-2 text-emerald-300"><ShieldCheck size={18}/></div><div><h3 className="font-semibold text-white">Shopify</h3><p className="text-xs text-ink-400">{shopifyName||'Connexion gérée par Replit · aucune clé à saisir'}</p></div></div>
          <StatusBadge status={shopifyState==='loading'?'loading':shopifyState==='connected'?'connected':'error'} label={shopifyState==='loading'?'Vérification…':shopifyState==='connected'?'Connecté':'Non configuré'}/>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <button disabled={busy!==null} onClick={()=>void testShopify()} className="inline-flex items-center gap-2 rounded-xl border border-white/10 px-3.5 py-2.5 text-xs font-semibold text-white transition hover:border-accent-blue/35 disabled:opacity-50"><RefreshCw size={14} className={busy==='shopify'?'animate-spin':''}/>Tester / synchroniser</button>
          {shopifyState==='connected'&&<span className="text-xs text-ink-400">{shopifyCount} produit(s) Shopify visibles dans le catalogue.</span>}
        </div>
        <p className="mt-3 text-[11px] leading-5 text-ink-400">Le catalogue Shopify est déjà servi dans Boutique NEXORA. Les produits et le stock restent dans Shopify; Nexora ne crée pas de copie locale qui pourrait diverger.</p>
      </article>

      <article className="rounded-2xl border border-white/[.07] bg-black/15 p-4 sm:p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3"><div className="rounded-xl bg-accent-orange/10 p-2 text-accent-orange"><KeyRound size={18}/></div><div><h3 className="font-semibold text-white">Amazon Selling Partner</h3><p className="text-xs text-ink-400">Import du catalogue vendeur · prix USD uniquement</p></div></div>
          <StatusBadge status={amazon?.status} label={statusLabel(amazon)}/>
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="ID vendeur Amazon" value={form.sellerId} onChange={value=>setField('sellerId',value)} placeholder="Identifiant du compte vendeur" />
          <Field label="ID marketplace" value={form.marketplaceId} onChange={value=>setField('marketplaceId',value)} placeholder="Exemple : ATVPDKIKX0DER" />
          <label className="block text-xs font-medium text-ink-200">Région API
            <select value={form.region} onChange={event=>setField('region',event.target.value)} className={inputClass}><option value="na">Amérique du Nord</option><option value="eu">Europe</option><option value="fe">Extrême-Orient</option></select>
          </label>
          <SecretField label="LWA Client ID" value={form.lwaClientId} onChange={value=>setField('lwaClientId',value)} saved={amazon?.maskedCredentials.lwaClientId}/>
          <SecretField label="LWA Client secret" value={form.lwaClientSecret} onChange={value=>setField('lwaClientSecret',value)} saved={amazon?.maskedCredentials.lwaClientSecret}/>
          <SecretField label="Refresh token vendeur" value={form.refreshToken} onChange={value=>setField('refreshToken',value)} saved={amazon?.maskedCredentials.refreshToken}/>
          <SecretField label="AWS Access Key ID" value={form.awsAccessKeyId} onChange={value=>setField('awsAccessKeyId',value)} saved={amazon?.maskedCredentials.awsAccessKeyId}/>
          <SecretField label="AWS Secret Access Key" value={form.awsSecretAccessKey} onChange={value=>setField('awsSecretAccessKey',value)} saved={amazon?.maskedCredentials.awsSecretAccessKey}/>
          <SecretField label="IAM Role ARN" value={form.roleArn} onChange={value=>setField('roleArn',value)} saved={amazon?.maskedCredentials.roleArn}/>
          <SecretField label="External ID (facultatif)" value={form.externalId} onChange={value=>setField('externalId',value)} saved={amazon?.maskedCredentials.externalId}/>
        </div>
        <p className="mt-3 flex items-start gap-2 text-[11px] leading-5 text-ink-400"><AlertCircle size={14} className="mt-0.5 shrink-0 text-accent-orange"/>Utilise un rôle IAM limité au catalogue. Les clés sont chiffrées côté serveur et jamais renvoyées au navigateur après sauvegarde.</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <button disabled={busy!==null} onClick={()=>void save('amazon')} className="rounded-xl border border-white/10 px-3.5 py-2.5 text-xs font-semibold text-white transition hover:border-accent-blue/35 disabled:opacity-50">{busy==='amazon'?'Enregistrement…':'Enregistrer les clés'}</button>
          <button disabled={busy!==null||!amazon} onClick={()=>void test('amazon')} className="rounded-xl border border-accent-blue/20 bg-accent-blue/5 px-3.5 py-2.5 text-xs font-semibold text-accent-blue disabled:opacity-40">{busy==='amazon'?'Test en cours…':'Tester'}</button>
          <button disabled={busy!==null||amazon?.status!=='connected'} onClick={()=>void sync('amazon')} className="rounded-xl bg-gradient-blue px-3.5 py-2.5 text-xs font-bold text-ink-950 disabled:cursor-not-allowed disabled:opacity-40">{busy==='amazon'?'Synchronisation…':'Synchroniser et publier'}</button>
          <a href="https://developer-docs.amazon.com/sp-api/" target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 px-2 text-xs text-ink-300 hover:text-white">Documentation<ExternalLink size={12}/></a>
        </div>
        {amazon&&<ConnectorTimestamp connector={amazon}/>}
      </article>

      <article className="rounded-2xl border border-white/[.07] bg-black/15 p-4 sm:p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3"><div className="rounded-xl bg-red-500/10 p-2 text-red-300"><KeyRound size={18}/></div><div><h3 className="font-semibold text-white">AliExpress Open Platform</h3><p className="text-xs text-ink-400">Import des produits vendeurs actuellement en ligne</p></div></div>
          <StatusBadge status={aliexpress?.status} label={statusLabel(aliexpress)}/>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <SecretField label="Clé d’application" value={form.appKey} onChange={value=>setField('appKey',value)} saved={aliexpress?.maskedCredentials.appKey}/>
          <SecretField label="Secret d’application" value={form.appSecret} onChange={value=>setField('appSecret',value)} saved={aliexpress?.maskedCredentials.appSecret}/>
          <SecretField label="Jeton d’accès" value={form.accessToken} onChange={value=>setField('accessToken',value)} saved={aliexpress?.maskedCredentials.accessToken}/>
          <Field label="URL de boutique (facultative)" value={form.storeUrl} onChange={value=>setField('storeUrl',value)} placeholder="https://…" />
        </div>
        <p className="mt-3 text-[11px] leading-5 text-ink-400">Les prix d’une autre devise que USD sont ignorés. Si l’API ne retourne pas le stock, les produits importés restent à 0 en stock jusqu’à votre mise à jour.</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <button disabled={busy!==null} onClick={()=>void save('aliexpress')} className="rounded-xl border border-white/10 px-3.5 py-2.5 text-xs font-semibold text-white transition hover:border-accent-blue/35 disabled:opacity-50">{busy==='aliexpress'?'Enregistrement…':'Enregistrer les clés'}</button>
          <button disabled={busy!==null||!aliexpress} onClick={()=>void test('aliexpress')} className="rounded-xl border border-accent-blue/20 bg-accent-blue/5 px-3.5 py-2.5 text-xs font-semibold text-accent-blue disabled:opacity-40">{busy==='aliexpress'?'Test en cours…':'Tester'}</button>
          <button disabled={busy!==null||aliexpress?.status!=='connected'} onClick={()=>void sync('aliexpress')} className="rounded-xl bg-gradient-blue px-3.5 py-2.5 text-xs font-bold text-ink-950 disabled:cursor-not-allowed disabled:opacity-40">{busy==='aliexpress'?'Synchronisation…':'Synchroniser et publier'}</button>
          <a href="https://openservice.aliexpress.com/doc/api.htm" target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 px-2 text-xs text-ink-300 hover:text-white">Documentation<ExternalLink size={12}/></a>
        </div>
        {aliexpress&&<ConnectorTimestamp connector={aliexpress}/>}
      </article>
    </div>
  </section>;
}

function Field({label,value,onChange,placeholder}:{label:string;value:string;onChange:(value:string)=>void;placeholder:string}) {
  return <label className="block text-xs font-medium text-ink-200">{label}<input value={value} onChange={event=>onChange(event.target.value)} placeholder={placeholder} className={inputClass}/></label>;
}

function SecretField({label,value,onChange,saved}:{label:string;value:string;onChange:(value:string)=>void;saved?:string}) {
  return <label className="block text-xs font-medium text-ink-200">{label}<input type="password" autoComplete="new-password" value={value} onChange={event=>onChange(event.target.value)} placeholder={saved?`Enregistré ${saved} · laisser vide pour conserver`:'Saisi uniquement ici'} className={inputClass}/></label>;
}

function StatusBadge({status,label}:{status?:Connector['status']|'loading';label:string}) {
  const cls=status==='connected'?'border-emerald-400/20 bg-emerald-400/5 text-emerald-200':status==='error'?'border-red-400/20 bg-red-400/5 text-red-200':'border-white/10 bg-white/[.03] text-ink-300';
  const Icon=status==='connected'?CheckCircle2:status==='loading'?LoaderCircle:AlertCircle;
  return <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-semibold ${cls}`}><Icon size={12} className={status==='loading'?'animate-spin':''}/>{label}</span>;
}

function statusLabel(connector?:Connector) {
  if (!connector) return 'Non configuré';
  if (connector.status==='connected') return 'Connecté';
  if (connector.status==='error') return 'Erreur · à vérifier';
  return 'Enregistré · à tester';
}

function ConnectorTimestamp({connector}:{connector:Connector}) {
  const date=connector.lastSyncedAt||connector.lastTestedAt;
  return <p className="mt-3 text-[10px] text-ink-400">{date?`Dernier test / synchronisation : ${new Date(date).toLocaleString('fr-FR')}`:connector.statusMessage}</p>;
}
