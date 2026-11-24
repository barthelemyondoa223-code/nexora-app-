import { pool } from './db.js';
import { sellerIsVisibleSql } from './storeVisibility.js';

const creators=[
  {id:'nexora_demo_creator_01',username:'nexora_demo_style',name:'Amina Studio',bio:'Créatrice mode · idées et inspirations du quotidien.',country:'CM'},
  {id:'nexora_demo_creator_02',username:'nexora_demo_travel',name:'Kofi en mouvement',bio:'Escapades, paysages et découvertes.',country:'GH'},
  {id:'nexora_demo_creator_03',username:'nexora_demo_cinema',name:'Studio Lumière',bio:'Images, récits et coulisses créatives.',country:'FR'},
  {id:'nexora_demo_creator_04',username:'nexora_demo_nature',name:'Nature en bref',bio:'Une pause nature en quelques secondes.',country:'SN'},
  {id:'nexora_demo_creator_05',username:'nexora_demo_history',name:'Petites histoires',bio:'Anecdotes et grands tournants racontés en bref.',country:'CM'},
  {id:'nexora_demo_creator_06',username:'nexora_demo_origins',name:'Origines & Culture',bio:'Mots, traditions et histoires de culture.',country:'CI'},
  {id:'nexora_demo_creator_07',username:'nexora_demo_studio',name:'Atelier Nexora',bio:'Création, coulisses et trouvailles de boutique.',country:'CM'},
];

const demoVideos=[
  {key:'nexora-demo-video-style',creator:0,title:'Couleurs du quotidien',caption:'Une parenthèse colorée et quelques idées à garder pour la semaine.',url:'https://media.w3.org/2010/05/sintel/trailer.mp4',hashtags:['style','inspiration','nexora'],category:'Mode',location:'Douala, Cameroun',ageSeconds:8},
  {key:'nexora-demo-video-travel',creator:1,title:'Un voyage en images',caption:'Quelques instants de voyage pour découvrir de nouveaux horizons.',url:'https://media.w3.org/2010/05/bunny/trailer.mp4',hashtags:['voyage','découverte','communauté'],category:'Voyage',location:'Accra, Ghana',ageSeconds:9},
  {key:'nexora-demo-video-cinema',creator:2,title:'Dans les coulisses',caption:'Un extrait de démonstration pour explorer le flux vidéo NEXORA.',url:'https://media.w3.org/2010/05/video/movie_300.mp4',hashtags:['création','vidéo','studio'],category:'Création',location:'Paris, France',ageSeconds:10},
  {key:'nexora-demo-video-nature',creator:3,title:'Une pause nature',caption:'Une courte vidéo de démonstration, à regarder et à partager.',url:'https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4',hashtags:['nature','pause','vidéo'],category:'Nature',location:'Dakar, Sénégal',ageSeconds:11},
  {key:'nexora-demo-video-history-market',creator:4,title:'San Francisco avant le séisme de 1906',caption:'Anecdote historique : ces images d’époque montrent Market Street à San Francisco avant le séisme et l’incendie de 1906. Source : film d’archives.',url:'https://archive.org/download/TripDownMarketStreetrBeforeTheFire/TripDownMktStreet_clean_512kb.mp4',hashtags:['histoire','anecdote','nexora'],category:'Histoire',location:'San Francisco, États-Unis',ageSeconds:1},
  {key:'nexora-demo-video-history-sms',creator:4,title:'Le premier SMS',caption:'Le premier SMS a été envoyé en 1992 : son texte disait « Merry Christmas ». Visuel animé d’illustration.',url:'https://media.w3.org/2010/05/video/movie_300.mp4',hashtags:['histoire','anecdote','nexora'],category:'Histoire',location:'Newbury, Royaume-Uni',ageSeconds:2},
  {key:'nexora-demo-video-history-flight',creator:4,title:'Douze secondes qui ont changé l’aviation',caption:'En 1903, le premier vol motorisé des frères Wright dura 12 secondes et parcourut environ 36 mètres. Visuel animé d’illustration.',url:'https://media.w3.org/2010/05/sintel/trailer.mp4',hashtags:['histoire','tournant','nexora'],category:'Histoire',location:'Caroline du Nord, États-Unis',ageSeconds:3},
  {key:'nexora-demo-video-origin-karaoke',creator:5,title:'D’où vient le mot karaoké ?',caption:'Le mot japonais karaoké associe kara (« vide ») et ōkesutora (« orchestre »). Visuel d’illustration.',url:'https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4',hashtags:['origine','culture','decouverte','nexora'],category:'Culture',location:'Japon',ageSeconds:4},
  {key:'nexora-demo-video-origin-safari',creator:5,title:'L’origine du mot safari',caption:'Safari vient du swahili safarī (« voyage »), lui-même issu de l’arabe safar. Visuel d’illustration.',url:'https://media.w3.org/2010/05/bunny/trailer.mp4',hashtags:['origine','culture','decouverte','nexora'],category:'Culture',location:'Afrique de l’Est',ageSeconds:5},
  {key:'nexora-demo-video-studio-behind-scenes',creator:6,title:'Des coulisses à la création',caption:'Un aperçu du travail créatif : idée, essais, montage et détails de finition.',url:'https://media.w3.org/2010/05/sintel/trailer.mp4',hashtags:['coulisses','createur','nexora'],category:'Création',location:'Douala, Cameroun',ageSeconds:6},
  {key:'nexora-demo-video-studio-shop',creator:6,title:'Coulisses de la boutique test',caption:'Découvre un aperçu de la boutique et ouvre directement la fiche Iphon 18.',url:'https://media.w3.org/2010/05/video/movie_300.mp4',hashtags:['coulisses','createur','boutique','nexora'],category:'Boutique',location:'Douala, Cameroun',ageSeconds:7},
];

export async function seedDemoVideosIfNeeded(){
  const client=await pool.connect();
  try{
    await client.query('BEGIN');
    await client.query(`SELECT pg_advisory_xact_lock(hashtext('nexora-public-demo-video-seed'))`);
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
      const postValues=[creator.id,item.caption,item.url,item.hashtags,item.category,item.location,item.ageSeconds];
      if(postId){
        await client.query(
          `UPDATE social_posts SET author_id=$2,caption=$3,type='video',media_url=$4,hashtags=$5,category=$6,location=$7,
             status='published',visibility='public',created_at=now()-($8::int*interval '1 second'),updated_at=now()
           WHERE id=$1`,
          [postId,...postValues],
        );
      }else{
        postId=(await client.query(
          `INSERT INTO social_posts(author_id,caption,type,media_url,hashtags,category,location,status,visibility,created_at)
           VALUES($1,$2,'video',$3,$4,$5,$6,'published','public',now()-($7::int*interval '1 second'))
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
