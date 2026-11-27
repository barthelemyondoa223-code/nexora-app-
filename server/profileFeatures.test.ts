import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import express from 'express';
import type { AddressInfo } from 'node:net';
import { pool } from './db.js';
import socialRouter from './social.js';
import { ensureProfileExperienceSchema } from './profileExperienceSchema.js';

test('profile collections, highlights, views, reposts, shop links and unread counts stay private and persistent',async()=>{
  await ensureProfileExperienceSchema();
  const owner=`profile_owner_${randomUUID()}`,follower=`profile_follower_${randomUUID()}`,stranger=`profile_stranger_${randomUUID()}`;
  const app=express();app.use(express.json());
  app.use((req,res,next)=>{
    const id=req.headers['x-test-user'];
    if(![owner,follower,stranger].includes(String(id))){res.sendStatus(401);return;}
    req.authUserId=String(id);next();
  });
  app.use('/social',socialRouter);
  const server=app.listen(0,'127.0.0.1');
  await new Promise<void>(resolve=>server.once('listening',resolve));
  const base=`http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const request=(path:string,method='GET',body?:unknown,user=owner)=>fetch(`${base}${path}`,{
    method,headers:{'Content-Type':'application/json','x-test-user':user},...(body===undefined?{}:{body:JSON.stringify(body)}),
  });
  const json=async<T>(response:Response)=>await response.json() as T;
  try{
    await pool.query(`INSERT INTO user_profiles(clerk_user_id,display_name,username) VALUES($1,'Profile owner','profile_owner_test'),($2,'Profile follower','profile_follower_test'),($3,'Profile stranger','profile_stranger_test')`,[owner,follower,stranger]);
    await pool.query(`UPDATE user_profiles SET role='seller' WHERE clerk_user_id=$1`,[owner]);
    await pool.query(`UPDATE user_profiles SET role='creator' WHERE clerk_user_id=$1`,[stranger]);
    await pool.query('INSERT INTO social_follows(follower_id,followed_id) VALUES($1,$2)',[follower,owner]);
    const followedUsers=await json<{users:Array<{id:string}>}>(await request('/social/users?following=true','GET',undefined,follower));
    assert.deepEqual(followedUsers.users.map(user=>user.id),[owner]);
    const emptyFriends=await json<{users:Array<{id:string}>}>(await request('/social/users?following=true','GET',undefined,stranger));
    assert.deepEqual(emptyFriends.users,[]);
    const store=(await pool.query(`INSERT INTO seller_stores(owner_id,name) VALUES($1,'Boutique profile test') RETURNING id`,[owner])).rows[0].id;
    await pool.query(`INSERT INTO seller_products(store_id,name,price_cents,stock,published) VALUES($1,'Produit test réel',1200,2,true)`,[store]);

    const create=async(caption:string,status='published',visibility='public',user=owner,type:'text'|'image'|'video'='text',mediaUrl?:string,isReel=false)=>{
      const response=await request('/social/posts','POST',{caption,type,mediaUrl,isReel,hashtags:[],status,visibility},user);
      assert.equal(response.status,201);
      return (await json<{id:string}>(response)).id;
    };
    const publicPost=await create('Publication publique');
    const followersPost=await create('Publication réservée aux abonnés','published','followers');
    const privatePost=await create('Publication privée','published','private');
    const draft=await create('Brouillon de profil','draft');
    const publicVideo=await create('Vidéo publique de découverte','published','public',owner,'video','https://example.invalid/demo.mp4');
    const publicReel=await create('Reel public de découverte','published','public',owner,'video','https://example.invalid/reel.mp4',true);
    const followersVideo=await create('Vidéo du fil suivi','published','followers',owner,'video','https://example.invalid/followers.mp4');
    const candidateVideo=await create('Vidéo du créateur à découvrir','published','public',stranger,'video','https://example.invalid/creator.mp4');
    assert.equal((await request('/social/posts','POST',{caption:'Reel sur une photo',type:'image',mediaUrl:'https://example.invalid/photo.jpg',isReel:true,hashtags:[]},owner)).status,400);
    await pool.query(`UPDATE social_posts SET hashtags=ARRAY['culture','nexora'] WHERE id=$1`,[publicPost]);
    await pool.query(`UPDATE social_posts SET hashtags=ARRAY['culture','creation'] WHERE id=$1`,[candidateVideo]);
    await pool.query(
      `UPDATE user_profiles SET banner_url='https://images.example.test/cover.webp',creator_category='Culture',
        profile_links='[{"label":"Portfolio","url":"https://portfolio.example.test"}]'::jsonb,
        profile_skills='["Illustration","Montage vidéo"]'::jsonb
       WHERE clerk_user_id=$1`,[owner],
    );

    const publicProfile=await json<{user:{followers:number;following:number;likesCount:number;createdAt:string;bannerUrl:string;creatorCategory:string;profileLinks:Array<{label:string;url:string}>;profileSkills:string[];featuredProduct:{name:string;storeName:string}}}>(await request(`/social/users/${owner}`,'GET',undefined,stranger));
    assert.equal(publicProfile.user.followers,1);
    assert.equal(publicProfile.user.featuredProduct.name,'Produit test réel');
    assert.equal(publicProfile.user.featuredProduct.storeName,'Boutique profile test');
    assert.ok(Number.isFinite(new Date(publicProfile.user.createdAt).getTime()));
    assert.equal(publicProfile.user.bannerUrl,'https://images.example.test/cover.webp');
    assert.equal(publicProfile.user.creatorCategory,'Culture');
    assert.deepEqual(publicProfile.user.profileLinks,[{label:'Portfolio',url:'https://portfolio.example.test'}]);
    assert.deepEqual(publicProfile.user.profileSkills,['Illustration','Montage vidéo']);
    const products=await json<{products:Array<{name:string;currency:string;ownerId:string}>}>(await request(`/social/users/${owner}/products`,'GET',undefined,stranger));
    assert.equal(products.products.length,1);
    assert.deepEqual({name:products.products[0].name,currency:products.products[0].currency,ownerId:products.products[0].ownerId},{name:'Produit test réel',currency:'USD',ownerId:owner});
    const recommendations=await json<{creators:Array<{id:string;recommendationReason:string}>}>(await request('/social/discover/creators','GET',undefined,follower));
    assert.equal(recommendations.creators.find(item=>item.id===stranger)?.recommendationReason,'Pour vous');
    assert.equal((await request(`/social/posts/${publicPost}/like`,'PUT',{liked:true},follower)).status,200);
    const likedProfile=await json<{user:{likesCount:number}}>(await request(`/social/users/${owner}`,'GET',undefined,stranger));
    assert.equal(likedProfile.user.likesCount,1);

    const publicItems=await json<{posts:Array<{id:string}>}>(await request(`/social/posts?authorId=${owner}`,'GET',undefined,stranger));
    assert.deepEqual(new Set(publicItems.posts.map(post=>post.id)),new Set([publicPost,publicVideo,publicReel]));
    const nonVideoItems=await json<{posts:Array<{id:string;mediaType:string}>}>(await request(`/social/posts?authorId=${owner}&mediaType=non-video`,'GET',undefined,stranger));
    assert.ok(nonVideoItems.posts.some(post=>post.id===publicPost));
    assert.ok(nonVideoItems.posts.every(post=>post.mediaType!=='video'));
    const reels=await json<{posts:Array<{id:string;mediaType:string;isReel:boolean}>}>(await request(`/social/posts?authorId=${owner}&mediaType=reel`,'GET',undefined,stranger));
    assert.deepEqual(reels.posts.map(post=>post.id),[publicReel]);
    assert.ok(reels.posts.every(post=>post.mediaType==='video'&&post.isReel));
    const forYou=await json<{posts:Array<{id:string}>}>(await request('/social/posts?feed=discover&mediaType=video&sort=for-you','GET',undefined,follower));
    assert.ok(forYou.posts.some(post=>post.id===candidateVideo));
    const popular=await json<{posts:Array<{id:string}>}>(await request('/social/posts?feed=discover&mediaType=video&sort=popular','GET',undefined,stranger));
    assert.ok(popular.posts.some(post=>post.id===publicVideo));
    const followerItems=await json<{posts:Array<{id:string}>}>(await request(`/social/posts?authorId=${owner}`,'GET',undefined,follower));
    assert.deepEqual(new Set(followerItems.posts.map(post=>post.id)),new Set([publicPost,followersPost,publicVideo,followersVideo,publicReel]));
    const discoveryFeed=await json<{posts:Array<{id:string;mediaType:string}>}>(await request('/social/posts?feed=discover&mediaType=video','GET',undefined,stranger));
    assert.ok(discoveryFeed.posts.some(post=>post.id===publicVideo));
    assert.ok(discoveryFeed.posts.every(post=>post.id!==followersVideo));
    const followingFeed=await json<{posts:Array<{id:string}>}>(await request('/social/posts?feed=following','GET',undefined,follower));
    assert.deepEqual(new Set(followingFeed.posts.map(post=>post.id)),new Set([publicPost,followersPost,publicVideo,followersVideo,publicReel]));
    const emptyFollowingFeed=await json<{posts:Array<{id:string}>}>(await request('/social/posts?feed=following','GET',undefined,stranger));
    assert.equal(emptyFollowingFeed.posts.length,0);
    const drafts=await json<{posts:Array<{id:string;status:string;visibility:string}>}>(await request('/social/posts?collection=drafts','GET',undefined,owner));
    assert.deepEqual(new Set(drafts.posts.map(post=>post.id)),new Set([privatePost,draft]));
    assert.equal((await request(`/social/posts?collection=drafts&authorId=${owner}`,'GET',undefined,stranger)).status,403);

    const highlight=await request(`/social/users/${owner}/highlights`,'POST',{postId:publicPost,title:'Nouveau'},owner);
    assert.equal(highlight.status,201);
    assert.equal((await request(`/social/users/${owner}/highlights`,'POST',{postId:privatePost,title:'Privé'},owner)).status,404);
    const highlights=await json<{highlights:Array<{postId:string;title:string}>}>(await request(`/social/users/${owner}/highlights`,'GET',undefined,stranger));
    assert.equal(highlights.highlights.length,1);
    assert.deepEqual({postId:highlights.highlights[0].postId,title:highlights.highlights[0].title},{postId:publicPost,title:'Nouveau'});
    const highlightId=(await json<{highlights:Array<{id:string}>}>(await request(`/social/users/${owner}/highlights`,'GET',undefined,owner))).highlights[0].id;
    assert.equal((await request(`/social/users/${owner}/highlights/${highlightId}`,'DELETE',{},stranger)).status,403);

    assert.equal((await request(`/social/users/${owner}/pins`,'POST',{postId:publicPost},owner)).status,201);
    assert.equal((await request(`/social/users/${owner}/pins`,'POST',{postId:publicVideo},owner)).status,201);
    assert.equal((await request(`/social/users/${owner}/pins`,'POST',{postId:followersPost},owner)).status,404);
    assert.equal((await request(`/social/users/${owner}/pins`,'POST',{postId:publicPost},stranger)).status,403);
    const thirdPinnedPost=await create('Troisième publication épinglée');
    assert.equal((await request(`/social/users/${owner}/pins`,'POST',{postId:thirdPinnedPost},owner)).status,201);
    const fourthPinnedPost=await create('Quatrième publication épinglée');
    assert.equal((await request(`/social/users/${owner}/pins`,'POST',{postId:fourthPinnedPost},owner)).status,409);
    const persistedPins=await json<{pins:Array<{postId:string;position:number}>}>(await request(`/social/users/${owner}/pins`,'GET',undefined,stranger));
    assert.equal(persistedPins.pins.length,3);
    assert.equal((await request(`/social/users/${owner}/pins/${publicVideo}`,'DELETE',{},owner)).status,204);
    assert.equal((await request(`/social/users/${owner}/pins`,'POST',{postId:fourthPinnedPost},owner)).status,201);

    const firstView=await json<{views:number}>(await request(`/social/posts/${publicPost}/view`,'POST',{},follower));
    assert.equal(firstView.views,1);
    assert.equal((await json<{views:number}>(await request(`/social/posts/${publicPost}/view`,'POST',{},follower))).views,1);
    assert.equal((await json<{views:number}>(await request(`/social/posts/${publicPost}/view`,'POST',{},stranger))).views,2);
    assert.equal((await json<{views:number}>(await request(`/social/posts/${publicPost}/view`,'POST',{},owner))).views,2);
    assert.equal((await request(`/social/posts/${privatePost}/view`,'POST',{},stranger)).status,404);
    await pool.query(`INSERT INTO social_comments(post_id,author_id,content) VALUES($1,$2,'Commentaire analytics')`,[publicPost,follower]);
    await pool.query(`INSERT INTO social_post_shares(post_id,user_id) VALUES($1,$2)`,[publicPost,follower]);
    const analytics=await json<{
      summary:{followers:number;posts:number;videos:number;reels:number;views:number;likes:number;comments:number;shares:number;engagements:number;engagementRate:number|null;followerChange30d:number;views30d:number};
      followerTrend:Array<{recordedAt:string;followers:number}>;
      trendTrackingStartedAt:string;
      topPosts:Array<{id:string}>;
    }>(await request(`/social/users/${owner}/analytics`,'GET',undefined,owner));
    assert.deepEqual({
      followers:analytics.summary.followers,posts:analytics.summary.posts,videos:analytics.summary.videos,reels:analytics.summary.reels,
      views:analytics.summary.views,likes:analytics.summary.likes,comments:analytics.summary.comments,
      shares:analytics.summary.shares,engagements:analytics.summary.engagements,
      engagementRate:analytics.summary.engagementRate,followerChange30d:analytics.summary.followerChange30d,
      views30d:analytics.summary.views30d,
    },{followers:1,posts:8,videos:3,reels:1,views:2,likes:1,comments:1,shares:1,engagements:3,engagementRate:1.5,followerChange30d:0,views30d:2});
    assert.equal(analytics.followerTrend.at(-1)?.followers,1);
    assert.ok(Number.isFinite(new Date(analytics.trendTrackingStartedAt).getTime()));
    assert.equal(analytics.topPosts[0].id,publicPost);
    assert.equal('revenue' in analytics,false);
    assert.equal((await request(`/social/users/${owner}/analytics`,'GET',undefined,stranger)).status,403);

    const followed=await json<{following:boolean;changed:boolean}>(await request(`/social/users/${owner}/follow`,'PUT',{following:true},stranger));
    assert.deepEqual(followed,{following:true,changed:true});
    const afterFollow=await json<{summary:{followers:number;followerChange30d:number};followerTrend:Array<{followers:number}>}>(await request(`/social/users/${owner}/analytics`,'GET',undefined,owner));
    assert.equal(afterFollow.summary.followers,2);
    assert.equal(afterFollow.summary.followerChange30d,1);
    assert.equal(afterFollow.followerTrend.at(-1)?.followers,2);
    const duplicateFollow=await json<{changed:boolean}>(await request(`/social/users/${owner}/follow`,'PUT',{following:true},stranger));
    assert.equal(duplicateFollow.changed,false);
    const unfollowed=await json<{following:boolean;changed:boolean}>(await request(`/social/users/${owner}/follow`,'PUT',{following:false},stranger));
    assert.deepEqual(unfollowed,{following:false,changed:true});
    const afterUnfollow=await json<{summary:{followers:number;followerChange30d:number};followerTrend:Array<{followers:number}>}>(await request(`/social/users/${owner}/analytics`,'GET',undefined,owner));
    assert.equal(afterUnfollow.summary.followers,1);
    assert.equal(afterUnfollow.summary.followerChange30d,0);
    assert.equal(afterUnfollow.followerTrend.at(-1)?.followers,1);

    assert.equal((await request(`/social/posts/${publicPost}/repost`,'PUT',{reposted:true},follower)).status,200);
    const reposts=await json<{posts:Array<{id:string;reposted:boolean}>}>(await request(`/social/posts?collection=reposts&authorId=${follower}`,'GET',undefined,follower));
    assert.equal(reposts.posts[0].id,publicPost);
    assert.equal(reposts.posts[0].reposted,true);
    assert.equal((await request(`/social/posts/${followersPost}/repost`,'PUT',{reposted:true},stranger)).status,404);
    assert.equal((await request(`/social/posts/${publicPost}/repost`,'PUT',{reposted:false},follower)).status,200);

    const conversation=await json<{id:string}>(await request('/social/conversations','POST',{userId:follower},owner));
    assert.equal((await request(`/social/conversations/${conversation.id}/messages`,'POST',{content:'Message de test'},owner)).status,201);
    assert.equal((await json<{count:number}>(await request('/social/messages/unread-count','GET',undefined,follower))).count,1);
    await request(`/social/conversations/${conversation.id}/messages`,'GET',undefined,follower);
    assert.equal((await json<{count:number}>(await request('/social/messages/unread-count','GET',undefined,follower))).count,0);
    assert.equal((await pool.query('SELECT count(*)::int AS count FROM social_post_views WHERE post_id=$1',[publicPost])).rows[0].count,2);
    assert.equal((await pool.query('SELECT count(*)::int AS count FROM social_post_reposts WHERE post_id=$1',[publicPost])).rows[0].count,0);
  }finally{
    await new Promise<void>((resolve,reject)=>server.close(error=>error?reject(error):resolve()));
    await pool.query('DELETE FROM user_profiles WHERE clerk_user_id=ANY($1::text[])',[[owner,follower,stranger]]);
    await pool.end();
  }
});
