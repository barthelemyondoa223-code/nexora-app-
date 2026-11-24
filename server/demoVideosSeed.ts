import { pool } from './db.js';
import { sellerIsVisibleSql } from './storeVisibility.js';

const creators=[
  {id:'nexora_demo_creator_01',username:'nexora_demo_style',name:'Amina Studio',bio:'Créatrice mode · idées et inspirations du quotidien.',country:'CM'},
  {id:'nexora_demo_creator_02',username:'nexora_demo_travel',name:'Kofi en mouvement',bio:'Escapades, paysages et découvertes.',country:'GH'},
  {id:'nexora_demo_creator_03',username:'nexora_demo_cinema',name:'Studio Lumière',bio:'Images, récits et coulisses créatives.',country:'FR'},
  {id:'nexora_demo_creator_04',username:'nexora_demo_nature',name:'Nature en bref',bio:'Une pause nature en quelques secondes.',country:'SN'},
];

const demoVideos=[
  {key:'nexora-demo-video-style',creator:0,title:'Couleurs du quotidien',caption:'Une parenthèse colorée et quelques idées à garder pour la semaine.',url:'https://media.w3.org/2010/05/sintel/trailer.mp4',hashtags:['style','inspiration','nexora'],category:'Mode',location:'Douala, Cameroun',hours:1},
  {key:'nexora-demo-video-travel',creator:1,title:'Un voyage en images',caption:'Quelques instants de voyage pour découvrir de nouveaux horizons.',url:'https://media.w3.org/2010/05/bunny/trailer.mp4',hashtags:['voyage','découverte','communauté'],category:'Voyage',location:'Accra, Ghana',hours:2},
  {key:'nexora-demo-video-cinema',creator:2,title:'Dans les coulisses',caption:'Un extrait de démonstration pour explorer le flux vidéo NEXORA.',url:'https://media.w3.org/2010/05/video/movie_300.mp4',hashtags:['création','vidéo','studio'],category:'Création',location:'Paris, France',hours:3},
  {key:'nexora-demo-video-nature',creator:3,title:'Une pause nature',caption:'Une courte vidéo de démonstration, à regarder et à partager.',url:'https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4',hashtags:['nature','pause','vidéo'],category:'Nature',location:'Dakar, Sénégal',hours:4},
];

export async function seedDemoVideosIfNeeded(){
  const client=await pool.connect();
  try{
    await client.query('BEGIN');
    await client.query(`SELECT pg_advisory_xact_lock(hashtext('nexora-public-demo-video-seed'))`);
    const existing=await client.query(
      `SELECT 1 FROM social_posts WHERE type='video' AND status='published' AND visibility='public' LIMIT 1`,
    );
    if(existing.rowCount){
      await client.query('COMMIT');
      return 0;
    }
    for(const creator of creators){
      await client.query(
        `INSERT INTO user_profiles(clerk_user_id,username,display_name,bio,country_code)
         VALUES($1,$2,$3,$4,$5) ON CONFLICT(clerk_user_id) DO NOTHING`,
        [creator.id,creator.username,creator.name,creator.bio,creator.country],
      );
    }
    const product=(await client.query(
      `SELECT p.id::text AS id,p.name,p.price_cents,p.image_url,s.name AS store_name
         FROM seller_products p JOIN seller_stores s ON s.id=p.store_id
         JOIN user_profiles u ON u.clerk_user_id=s.owner_id
         LEFT JOIN user_subscriptions sub ON sub.user_id=u.clerk_user_id
        WHERE p.published=true AND ${sellerIsVisibleSql}
        ORDER BY p.created_at DESC LIMIT 1`,
    )).rows[0] as {id:string;name:string;price_cents:number;image_url:string|null;store_name:string}|undefined;
    let inserted=0;
    for(const item of demoVideos){
      const creator=creators[item.creator];
      const existingSeed=(await client.query(
        'SELECT post_id FROM demo_video_seeds WHERE seed_key=$1 FOR UPDATE',[item.key],
      )).rows[0] as {post_id:string}|undefined;
      let postId=existingSeed?.post_id;
      const postValues=[creator.id,item.caption,item.url,item.hashtags,item.category,item.location,item.hours];
      if(postId){
        await client.query(
          `UPDATE social_posts SET author_id=$2,caption=$3,type='video',media_url=$4,hashtags=$5,category=$6,location=$7,
             status='published',visibility='public',created_at=now()-($8::int*interval '1 hour'),updated_at=now()
           WHERE id=$1`,
          [postId,...postValues],
        );
      }else{
        postId=(await client.query(
          `INSERT INTO social_posts(author_id,caption,type,media_url,hashtags,category,location,status,visibility,created_at)
           VALUES($1,$2,'video',$3,$4,$5,$6,'published','public',now()-($7::int*interval '1 hour'))
           RETURNING id`,
          postValues,
        )).rows[0].id as string;
        await client.query('INSERT INTO demo_video_seeds(seed_key,post_id) VALUES($1,$2)',[item.key,postId]);
      }
      const video=(await client.query(
        `INSERT INTO creator_videos(owner_id,title,caption,media_url,post_id)
         VALUES($1,$2,$3,$4,$5)
         ON CONFLICT(post_id) DO UPDATE SET title=EXCLUDED.title,caption=EXCLUDED.caption,
           media_url=EXCLUDED.media_url,updated_at=now()
         RETURNING id`,
        [creator.id,item.title,item.caption,item.url,postId],
      )).rows[0] as {id:string};
      if(product)await client.query(
        `INSERT INTO creator_video_products(video_id,source,product_ref,name,price_cents,currency,image_url,shop_name)
         VALUES($1,'local',$2,$3,$4,'USD',$5,$6)
         ON CONFLICT(video_id) DO NOTHING`,
        [video.id,product.id,product.name,product.price_cents,product.image_url,product.store_name],
      );
      inserted++;
    }
    await client.query('COMMIT');
    return inserted;
  }catch(error){
    await client.query('ROLLBACK');
    throw error;
  }finally{client.release();}
}
