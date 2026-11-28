import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { mkdtemp, readFile, rm, unlink } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';
import type { AddressInfo } from 'node:net';
import express from 'express';
import { pool } from './db.js';
import socialRouter from './social.js';
import { uploadApiRouter, uploadedMediaRouter } from './uploads.js';
import { ensureProfileExperienceSchema } from './profileExperienceSchema.js';

test('uploaded highlights persist, preserve featured posts, and enforce ownership and visibility', async () => {
  await ensureProfileExperienceSchema();
  const owner=`highlight-owner-${randomUUID()}`, other=`highlight-other-${randomUUID()}`;
  const filenames:string[]=[];
  const temporary=await mkdtemp(resolve(tmpdir(),'nexora-highlights-'));
  const app=express();
  app.use(express.json());
  app.use((req,res,next)=>{
    const id=req.headers['x-test-user'];
    if (id===owner||id===other) req.authUserId=id;
    if(req.path.startsWith('/api/')&&!req.authUserId){res.sendStatus(401);return;}
    next();
  });
  app.use('/api/upload',uploadApiRouter);
  app.use('/api/social',socialRouter);
  app.use('/uploads',uploadedMediaRouter);
  app.use((error:unknown,_req:express.Request,res:express.Response,_next:express.NextFunction)=>{
    void _next;
    res.status(500).json({error:error instanceof Error?error.message:'Unexpected failure'});
  });
  const server=app.listen(0,'127.0.0.1');
  await new Promise<void>(done=>server.once('listening',done));
  const base=`http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const root=`/api/social/users/${owner}/highlights`;
  const request=(path:string,user:string|null=owner,init:RequestInit={})=>fetch(`${base}${path}`,{
    ...init,headers:{...init.headers,...(user?{'x-test-user':user}:{})},
  });
  const post=(path:string,body:unknown,user=owner)=>request(path,user,{
    method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),
  });
  type Highlight={id:string;title:string;postId:string|null;mediaType:string;mediaUrl:string|null;coverUrl:string|null};
  const list=async()=>await (await request(root,other)).json() as {highlights:Highlight[]};
  const upload=async(bytes:Uint8Array,mime:string,name:string)=>{
    const form=new FormData();
    form.append('file',new Blob([new Uint8Array(bytes)],{type:mime}),name);
    const response=await request('/api/upload',owner,{method:'POST',body:form});
    assert.equal(response.status,201,await response.clone().text());
    const media=await response.json() as {url:string};
    filenames.push(media.url.split('/').at(-1)!);
    return media.url;
  };
  try{
    await pool.query(`INSERT INTO user_profiles(clerk_user_id,display_name) VALUES($1,'Highlights owner'),($2,'Highlights other')`,[owner,other]);
    const imageBytes=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+j6xkAAAAASUVORK5CYII=','base64');

    const legacyImage=await upload(imageBytes,'image/png','legacy.png');
    const legacyPost=await post('/api/social/posts',{caption:'Keep existing featured post',type:'image',mediaUrl:legacyImage,hashtags:[],visibility:'public'});
    assert.equal(legacyPost.status,201);
    const postId=(await legacyPost.json() as {id:string}).id;
    assert.equal((await post(root,{postId,title:'Existing highlight'})).status,201);

    const image=await upload(imageBytes,'image/png','image.png');
    assert.equal((await request(image,other)).status,404,'upload is private before attaching');
    assert.equal((await request(image,owner)).status,200,'owner can preview');
    assert.equal((await post(root,{title:'Image',mediaUrl:image,mediaType:'image'},other)).status,403);
    assert.equal((await post(`/api/social/users/${other}/highlights`,{title:'Stolen',mediaUrl:image,mediaType:'image'},other)).status,400);
    assert.equal((await post(root,{title:'Wrong type',mediaUrl:image,mediaType:'video'})).status,400);
    assert.equal((await post(root,{title:'External',mediaUrl:'https://example.invalid/photo.png',mediaType:'image'})).status,400);
    assert.equal((await post(root,{title:'Mixed',postId,mediaUrl:image,mediaType:'image'})).status,400);
    const created=await post(root,{title:'Image',mediaUrl:image,mediaType:'image'});
    assert.equal(created.status,201,await created.clone().text());
    const imageId=(await created.json() as {highlight:{id:string}}).highlight.id;
    const bytes=await request(image,null);
    assert.equal(bytes.status,200);
    assert.equal(bytes.headers.get('x-content-type-options'),'nosniff');
    assert.deepEqual(Buffer.from(await bytes.arrayBuffer()),imageBytes);
    assert.equal((await list()).highlights.find(item=>item.id===imageId)?.mediaUrl,image);
    assert.equal((await pool.query('SELECT owner_id FROM social_profile_highlights WHERE id=$1',[imageId])).rows[0].owner_id,owner);

    const run=promisify(execFile);
    const clip=resolve(temporary,'clip.mp4');
    await run('ffmpeg',['-v','error','-f','lavfi','-i','color=c=blue:s=64x64:r=1','-t','1','-c:v','libx264','-pix_fmt','yuv420p',clip]);
    const video=await upload(await readFile(clip),'video/mp4','clip.mp4');
    const videoResponse=await post(root,{title:'Clip',mediaUrl:video,mediaType:'video'});
    assert.equal(videoResponse.status,201,await videoResponse.clone().text());
    const videoId=(await videoResponse.json() as {highlight:{id:string}}).highlight.id;
    assert.equal((await request(video,null)).status,200);
    const range=await request(video,other,{headers:{Range:'bytes=0-23'}});
    assert.equal(range.status,206,'video supports range playback');
    assert.equal((await list()).highlights.find(item=>item.id===videoId)?.coverUrl,null,'video bytes are not used as img source');

    const longClip=resolve(temporary,'long.mp4');
    await run('ffmpeg',['-v','error','-f','lavfi','-i','color=c=blue:s=64x64:r=1','-t','61','-c:v','libx264','-pix_fmt','yuv420p',longClip]);
    const longVideo=await upload(await readFile(longClip),'video/mp4','long.mp4');
    assert.equal((await post(root,{title:'Too long',mediaUrl:longVideo,mediaType:'video'})).status,400);
    assert.equal((await request(longVideo,other)).status,404);

    let current=(await list()).highlights;
    assert.equal(current.length,3);
    assert.ok(current.some(item=>item.postId===postId),'old featured post was not deleted');
    // Re-run additive setup to emulate the next startup; rows must survive.
    await ensureProfileExperienceSchema();
    assert.equal((await list()).highlights.length,3);
    await pool.query(`UPDATE social_posts SET visibility='private' WHERE id=$1`,[postId]);
    assert.equal((await list()).highlights.length,2);
    assert.equal((await request(legacyImage,other)).status,404,'private linked post stays hidden');
    await pool.query(`UPDATE social_posts SET visibility='public' WHERE id=$1`,[postId]);

    assert.equal((await request(`${root}/${imageId}`,other,{method:'DELETE'})).status,403);
    assert.equal((await request(`${root}/${imageId}`,owner,{method:'DELETE'})).status,204);
    assert.equal((await request(image,other)).status,404,'removing the last public reference revokes access');
    assert.ok((await list()).highlights.some(item=>item.postId===postId));

    const writes=await Promise.all(Array.from({length:12},(_,i)=>post(root,{title:`Concurrent ${i}`,mediaUrl:image,mediaType:'image'})));
    assert.equal(writes.filter(r=>r.status===201).length,10);
    assert.equal(writes.filter(r=>r.status===409).length,2);
    current=(await list()).highlights;
    assert.equal(current.length,12,'concurrent writes cannot exceed the limit');
    assert.ok(current.some(item=>item.postId===postId));
    assert.equal((await fetch(`${base}${root}`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({title:'Anonymous',mediaUrl:image,mediaType:'image'})})).status,401);
  }finally{
    await new Promise<void>((done,reject)=>server.close(error=>error?reject(error):done()));
    await pool.query('DELETE FROM user_profiles WHERE clerk_user_id=ANY($1::text[])',[[owner,other]]);
    await Promise.all(filenames.map(name=>unlink(resolve(process.cwd(),'uploads',name)).catch(()=>undefined)));
    await rm(temporary,{recursive:true,force:true});
    await pool.end();
  }
});
