import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { unlink } from 'node:fs/promises';
import type { AddressInfo } from 'node:net';
import express from 'express';
import { pool } from './db.js';
import socialRouter from './social.js';
import storesRouter from './stores.js';
import { uploadApiRouter, uploadedMediaRouter } from './uploads.js';

test('local uploads validate file signatures and respect social post visibility',async()=>{
  const owner=`upload-owner-${Date.now()}`,follower=`upload-follower-${Date.now()}`,stranger=`upload-stranger-${Date.now()}`;
  const app=express();
  app.use(express.json());
  app.use((req,_res,next)=>{
    const user=req.headers['x-test-user'];
    if(typeof user==='string')req.authUserId=user;
    next();
  });
  app.use('/api/upload',uploadApiRouter);
  app.use('/uploads',uploadedMediaRouter);
  app.use('/api/social',socialRouter);
  app.use('/api/stores',storesRouter);
  app.use((error:unknown,_req:express.Request,res:express.Response,next:express.NextFunction)=>{
    void next;
    res.status(500).json({error:error instanceof Error?error.message:'Unexpected failure'});
  });
  const server=app.listen(0,'127.0.0.1');
  await new Promise<void>(resolveListen=>server.once('listening',resolveListen));
  const base=`http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const request=(path:string,user:string|undefined,init?:RequestInit)=>fetch(`${base}${path}`,{
    ...init,headers:{...(init?.headers as Record<string,string>|undefined),...(user?{'x-test-user':user}:{})},
  });
  const readJson=async<T>(response:Response)=>await response.json() as T;
  const filenames:string[]=[];
  try{
    await pool.query(
       `INSERT INTO user_profiles(clerk_user_id,display_name,username,role) VALUES
        ($1,'Upload owner','upload_owner_test','seller'),($2,'Upload follower','upload_follower_test','member'),($3,'Upload stranger','upload_stranger_test','seller')`,
      [owner,follower,stranger],
    );
    await pool.query('INSERT INTO social_follows(follower_id,followed_id) VALUES($1,$2)',[follower,owner]);

    const badForm=new FormData();
    badForm.append('file',new Blob(['not an image'],{type:'image/png'}),'fake.png');
    assert.equal((await request('/api/upload',owner,{method:'POST',body:badForm})).status,415);
    assert.equal((await request('/api/upload',undefined,{method:'POST',body:new FormData()})).status,401);

    const imageBytes=Buffer.from('89504e470d0a1a0a0000000d494844520000000100000001','hex');
    const form=new FormData();
    form.append('file',new Blob([imageBytes],{type:'image/png'}),'cover.png');
    const uploaded=await request('/api/upload',owner,{method:'POST',body:form});
    assert.equal(uploaded.status,201);
    const media=await readJson<{url:string;mimeType:string;sizeBytes:number}>(uploaded);
    assert.match(media.url,/^\/uploads\/[0-9a-f-]{36}\.png$/i);
    assert.equal(media.mimeType,'image/png');
    assert.equal(media.sizeBytes,imageBytes.length);
    filenames.push(media.url.slice('/uploads/'.length));
    assert.equal((await request(media.url,owner)).status,200);
    assert.equal((await request(media.url,stranger)).status,404);

    const makePost=async(visibility:'public'|'followers'|'private')=>{
      const response=await request('/api/social/posts',owner,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({
        caption:`Post ${visibility}`,type:'image',mediaUrl:media.url,hashtags:[],visibility,
      })});
      assert.equal(response.status,201);
      return (await readJson<{id:string}>(response)).id;
    };
    await makePost('private');
    assert.equal((await request(media.url,stranger)).status,404);
    const followerPost=await makePost('followers');
    assert.equal((await request(media.url,follower)).status,200);
    assert.equal((await request(media.url,stranger)).status,404);
    await makePost('public');
    const anonymous=await request(media.url,undefined);
    assert.equal(anonymous.status,200);
    assert.match(anonymous.headers.get('content-type')||'',/image\/png/);
    assert.equal(anonymous.headers.get('x-content-type-options'),'nosniff');
    assert.equal((await request(`/api/social/posts?postId=${followerPost}`,stranger)).status,200);

    assert.equal((await request('/api/stores/mine',owner,{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:'Upload shop',description:''})})).status,200);
    assert.equal((await request('/api/stores/mine',stranger,{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:'Other shop',description:''})})).status,200);
    const productBody={name:'Uploaded product',description:'Image import test',priceCents:1500,stock:2,imageUrl:media.url,published:true};
    const productResponse=await request('/api/stores/products',owner,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(productBody)});
    assert.equal(productResponse.status,201);
    const product=await readJson<{product:{id:string;image_url:string}}>(productResponse);
    assert.equal(product.product.image_url,media.url);
    const catalog=await readJson<{products:Array<{id:string;image_url:string}>}>(await request('/api/stores/catalog',undefined));
    assert.ok(catalog.products.some(entry=>entry.id===product.product.id&&entry.image_url===media.url));
    assert.equal((await request('/api/stores/products',stranger,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...productBody,name:'Unauthorized reuse'})})).status,400);

    const mp4=Buffer.alloc(24);
    mp4.writeUInt32BE(24,0);mp4.write('ftyp',4);mp4.write('isom',8);mp4.write('isom',16);mp4.write('mp42',20);
    const videoForm=new FormData();
    videoForm.append('file',new Blob([mp4],{type:'video/mp4'}),'clip.mp4');
    const videoUpload=await request('/api/upload',owner,{method:'POST',body:videoForm});
    assert.equal(videoUpload.status,201);
    const video=await readJson<{url:string;mimeType:string}>(videoUpload);
    assert.equal(video.mimeType,'video/mp4');
    filenames.push(video.url.slice('/uploads/'.length));
    const videoPost=await request('/api/social/posts',owner,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({
      caption:'Vidéo importée',type:'video',mediaUrl:video.url,hashtags:[],visibility:'public',
    })});
    assert.equal(videoPost.status,201);
    assert.equal((await request(video.url,undefined)).status,200);
  }finally{
    await new Promise<void>((resolveClose,reject)=>server.close(error=>error?reject(error):resolveClose()));
    await Promise.all(filenames.map(filename=>unlink(resolve(process.cwd(),'uploads',filename)).catch(()=>undefined)));
    await pool.query('DELETE FROM user_profiles WHERE clerk_user_id=ANY($1::text[])',[[owner,follower,stranger]]);
    await pool.end();
  }
});
