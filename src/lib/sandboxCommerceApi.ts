export interface SandboxOrderLine {
  source: 'local' | 'shopify';
  productId: string;
  variantId?: string;
  name: string;
  quantity: number;
  unitPriceCents: number;
  currency: string;
  imageUrl: string | null;
}
export interface SandboxOrder {
  id: string;
  total_cents: number;
  currency: string;
  status: 'sandbox_paid';
  created_at: string;
  lines: SandboxOrderLine[];
}
export interface SandboxWallet {
  mode: 'sandbox';
  currency: 'USD';
  balanceCents: number;
  topUpOptionsCents: number[];
  dailyTopUpLimitCents: number;
  ledger: Array<{ id:string;kind:string;amount_cents:number;balance_after_cents:number;note:string;created_at:string }>;
  orders: SandboxOrder[];
}
async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`/api/sandbox-commerce${path}`, {
    ...init, credentials:'same-origin',
    headers:{ Accept:'application/json', ...(init?.body ? {'Content-Type':'application/json'} : {}), ...init?.headers },
  });
  const payload = await response.json().catch(()=>null) as ({error?:string}&T)|null;
  if (!response.ok) throw new Error(payload?.error || 'Le service sandbox est momentanément indisponible.');
  return payload as T;
}
export function getSandboxWallet() { return request<SandboxWallet>('/wallet'); }
export function sandboxWalletTopup(amountCents:number) {
  return request<{balanceCents:number;creditedCents:number}>('/wallet/topups',{method:'POST',body:JSON.stringify({amountCents,requestId:crypto.randomUUID()})});
}
export function createSandboxOrder(lines:Array<{source:'local'|'shopify';productId:string;variantId?:string;quantity:number}>) {
  return request<{order:SandboxOrder;balanceCents:number}>('/orders',{method:'POST',body:JSON.stringify({lines,requestId:crypto.randomUUID()})});
}
export function createSandboxSubscription(planId:'premium'|'pro',billingCycle:'monthly'|'yearly') {
  return request<{subscription:unknown;balanceCents:number}>('/subscriptions',{method:'POST',body:JSON.stringify({planId,billingCycle,requestId:crypto.randomUUID()})});
}
export function cancelSandboxSubscription() {
  return request<{message:string}>('/subscriptions/cancel',{method:'POST',body:JSON.stringify({})});
}
