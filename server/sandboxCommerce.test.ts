import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import express from 'express';
import type { AddressInfo } from 'node:net';
import { pool } from './db.js';
import sandboxRouter from './sandboxCommerce.js';
import subscriptionsRouter from './subscriptions.js';
import { getAccountAccess } from './entitlements.js';

test('Sandbox credits, local purchases and paid tiers persist without payment provider or role changes', async () => {
  const buyer=`sandbox_buyer_${randomUUID()}`,seller=`sandbox_seller_${randomUUID()}`;
  const app=express();
  app.use(express.json());
  app.use((req,res,next)=>{
    const id=req.headers['x-fixture-user'];
    if(id!==buyer&&id!==seller){res.sendStatus(401);return;}
    req.authUserId=id;next();
  });
  app.use('/sandbox',sandboxRouter);
  app.use('/subscriptions',subscriptionsRouter);
  const server=app.listen(0,'127.0.0.1');
  await new Promise<void>(resolve=>server.once('listening',resolve));
  const base=`http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const originalFetch=globalThis.fetch;
  let outsideRequests=0;
  globalThis.fetch=async(url,init)=>{
    if(!String(url).startsWith(`${base}/`)){outsideRequests++;throw new Error('Provider requests forbidden in sandbox test');}
    return originalFetch(url,init);
  };
  const request=(path:string,method='GET',body?:unknown,user=buyer)=>fetch(`${base}${path}`,{
    method,headers:{'Content-Type':'application/json','x-fixture-user':user},...(body===undefined?{}:{body:JSON.stringify(body)}),
  });
  const json=async<T>(response:Response)=>await response.json() as T;
  try {
    await pool.query(`INSERT INTO user_profiles(clerk_user_id,display_name) VALUES($1,'Temporary sandbox buyer'),($2,'Temporary sandbox seller')`,[buyer,seller]);
    await pool.query(`INSERT INTO user_subscriptions(user_id,test_plan_id) VALUES($1,'basic'),($2,'premium')`,[buyer,seller]);
    const store=(await pool.query(`INSERT INTO seller_stores(owner_id,name) VALUES($1,'Temporary sandbox store') RETURNING id`,[seller])).rows[0].id;
    const product=(await pool.query(`INSERT INTO seller_products(store_id,name,price_cents,stock,published) VALUES($1,'Temporary sandbox product',2499,3,true) RETURNING id`,[store])).rows[0].id;

    let wallet=await json<{balanceCents:number;topUpOptionsCents:number[];ledger?:Array<unknown>;orders?:Array<unknown>}>(await request('/sandbox/wallet'));
    assert.equal(wallet.balanceCents,0);
    assert.deepEqual(wallet.topUpOptionsCents,[1000,2500,5000]);
    assert.equal((await request('/sandbox/wallet/topups','POST',{amountCents:50000,requestId:randomUUID()})).status,400);
    const topupId=randomUUID();
    assert.equal((await request('/sandbox/wallet/topups','POST',{amountCents:5000,requestId:topupId})).status,201);
    assert.equal((await request('/sandbox/wallet/topups','POST',{amountCents:5000,requestId:topupId})).status,200);
    assert.equal((await request('/sandbox/wallet/topups','POST',{amountCents:2500,requestId:topupId})).status,409);
    for(let i=0;i<3;i++) assert.equal((await request('/sandbox/wallet/topups','POST',{amountCents:5000,requestId:randomUUID()})).status,201);
    assert.equal((await request('/sandbox/wallet/topups','POST',{amountCents:1000,requestId:randomUUID()})).status,429);
    wallet=await json<{balanceCents:number;topUpOptionsCents:number[];ledger?:Array<unknown>;orders?:Array<unknown>}>(await request('/sandbox/wallet'));
    assert.equal(wallet.balanceCents,20000);

    assert.equal((await request('/sandbox/orders','POST',{requestId:randomUUID(),lines:[{source:'local',productId:product,quantity:1,price:1}]})).status,400);
    assert.equal((await request('/sandbox/orders','POST',{requestId:randomUUID(),lines:[{source:'local',productId:product,quantity:4}]})).status,409);
    const orderKey=randomUUID();
    const orderResponse=await request('/sandbox/orders','POST',{requestId:orderKey,lines:[{source:'local',productId:product,quantity:1}]});
    assert.equal(orderResponse.status,201);
    const order=await json<{order:{id:string;total_cents:number;status:string;lines:Array<{name:string;unitPriceCents:number}>};balanceCents:number}>(orderResponse);
    assert.equal(order.order.total_cents,2499);
    assert.equal(order.order.status,'sandbox_paid');
    assert.equal(order.order.lines[0].name,'Temporary sandbox product');
    assert.equal(order.order.lines[0].unitPriceCents,2499);
    assert.equal(order.balanceCents,17501);
    const repeated=await request('/sandbox/orders','POST',{requestId:orderKey,lines:[{source:'local',productId:product,quantity:1}]});
    assert.equal(repeated.status,200);
    assert.equal((await json<{order:{id:string}}>(repeated)).order.id,order.order.id);
    assert.equal((await pool.query('SELECT stock FROM seller_products WHERE id=$1',[product])).rows[0].stock,3,'Sandbox order never reserves real inventory');
    assert.equal((await pool.query('SELECT count(*)::int AS n FROM sandbox_orders WHERE user_id=$1',[buyer])).rows[0].n,1);

    assert.equal(await getAccountAccess(buyer).then(value=>value.role),'member');
    const subscriptionKey=randomUUID();
    const invalid=await request('/sandbox/subscriptions','POST',{planId:'admin',billingCycle:'monthly',requestId:randomUUID()});
    assert.equal(invalid.status,400);
    const subscribed=await request('/sandbox/subscriptions','POST',{planId:'pro',billingCycle:'monthly',requestId:subscriptionKey});
    assert.equal(subscribed.status,201);
    assert.equal((await json<{balanceCents:number}>(subscribed)).balanceCents,15002);
    const idempotent=await request('/sandbox/subscriptions','POST',{planId:'pro',billingCycle:'monthly',requestId:subscriptionKey});
    assert.equal(idempotent.status,200);
    const access=await getAccountAccess(buyer);
    assert.equal(access.plan,'pro');
    assert.equal(access.access.commandCenter,true);
    assert.equal(access.access.administration,false);
    assert.equal(access.role,'member');
    const current=await json<{subscription:{effectivePlanId:string;sandboxSubscription:{status:string;planId:string}}}>(await request('/subscriptions'));
    assert.equal(current.subscription.effectivePlanId,'pro');
    assert.equal(current.subscription.sandboxSubscription.status,'active');
    assert.equal(current.subscription.sandboxSubscription.planId,'pro');
    const cancelled=await request('/sandbox/subscriptions/cancel','POST',{});
    assert.equal(cancelled.status,200);
    assert.equal((await getAccountAccess(buyer)).plan,'basic');
    assert.equal((await pool.query('SELECT role FROM user_profiles WHERE clerk_user_id=$1',[buyer])).rows[0].role,'member');
    const cancelledView=await json<{subscription:{sandboxSubscription:{status:string}}}>(await request('/subscriptions'));
    assert.equal(cancelledView.subscription.sandboxSubscription.status,'canceled');
    wallet=await json<{balanceCents:number;topUpOptionsCents:number[];ledger?:Array<unknown>;orders?:Array<unknown>}>(await request('/sandbox/wallet'));
    assert.equal(wallet.balanceCents,15002);
    assert.equal(wallet.orders?.length,1);
    assert.equal(wallet.ledger?.length,6);
    assert.equal(outsideRequests,0);
    assert.equal((await pool.query('SELECT count(*)::int AS n FROM ai_usage WHERE owner_id=ANY($1::text[])',[[buyer,seller]])).rows[0].n,0);
  } finally {
    globalThis.fetch=originalFetch;
    await new Promise<void>((resolve,reject)=>server.close(error=>error?reject(error):resolve()));
    await pool.query('DELETE FROM user_profiles WHERE clerk_user_id=ANY($1::text[])',[[buyer,seller]]);
    await pool.end();
  }
});
