import { randomUUID } from 'node:crypto';
import { mkdir, unlink } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileTypeFromFile } from 'file-type';
import { Router, type NextFunction, type Request, type Response } from 'express';
import multer from 'multer';
import { pool } from './db.js';
import { syncUserProfile } from './profiles.js';
import { sellerIsVisibleSql } from './storeVisibility.js';
import { internalTestEnabled } from './entitlements.js';

const uploadDirectory=resolve(process.cwd(),'uploads');
const maxVideoBytes=100*1024*1024;
const maxImageBytes=15*1024*1024;
const allowedTypes={
  'video/mp4':{extension:'mp4',kind:'video',maxBytes:maxVideoBytes},
  'video/webm':{extension:'webm',kind:'video',maxBytes:maxVideoBytes},
  'image/jpeg':{extension:'jpg',kind:'image',maxBytes:maxImageBytes},
  'image/png':{extension:'png',kind:'image',maxBytes:maxImageBytes},
  'image/webp':{extension:'webp',kind:'image',maxBytes:maxImageBytes},
  'image/gif':{extension:'gif',kind:'image',maxBytes:maxImageBytes},
  'image/avif':{extension:'avif',kind:'image',maxBytes:maxImageBytes},
} as const;

class UnsupportedMediaTypeError extends Error {}
type AllowedMime=keyof typeof allowedTypes;

const storage=multer.diskStorage({
  destination(_req,_file,callback){
    void mkdir(uploadDirectory,{recursive:true})
      .then(()=>callback(null,uploadDirectory),error=>callback(error as Error,uploadDirectory));
  },
  filename(_req,file,callback){
    const type=allowedTypes[file.mimetype as AllowedMime];
    callback(null,`${randomUUID()}.${type?.extension??'invalid'}`);
  },
});

const uploader=multer({
  storage,
  limits:{fileSize:maxVideoBytes,files:1,fields:0,parts:1,fieldNameSize:100},
  fileFilter(_req,file,callback){
    if(!Object.hasOwn(allowedTypes,file.mimetype)){
      callback(new UnsupportedMediaTypeError('Formats acceptés : MP4, WebM, JPEG, PNG, WebP, GIF et AVIF.'));
      return;
    }
    callback(null,true);
  },
});

const asyncHandler=(handler:(req:Request,res:Response)=>Promise<void>)=>
  (req:Request,res:Response,next:NextFunction)=>{void handler(req,res).catch(next);};

export const uploadApiRouter=Router();
export const uploadedMediaRouter=Router();

export async function ownsLocalUpload(ownerId:string,url:string,kind:'image'|'video'){
  if(!url.startsWith('/uploads/'))return true;
  const filename=url.slice('/uploads/'.length);
  if(!/^[0-9a-f-]{36}\.(?:mp4|webm|jpg|png|webp|gif|avif)$/i.test(filename))return false;
  const result=await pool.query(
    `SELECT 1 FROM media_uploads WHERE owner_id=$1 AND filename=$2 AND mime_type LIKE $3`,
    [ownerId,filename,kind==='video'?'video/%':'image/%'],
  );
  return Boolean(result.rowCount);
}

uploadApiRouter.post('/',(req,res,next)=>{
  uploader.single('file')(req,res,error=>{
    if(!error){next();return;}
    if(error instanceof multer.MulterError){
      if(error.code==='LIMIT_FILE_SIZE'){
        res.status(413).json({error:'La taille maximale est de 100 Mo pour une vidéo et 15 Mo pour une image.'});
        return;
      }
      res.status(400).json({error:'Import invalide. Choisissez un seul fichier média.'});
      return;
    }
    if(error instanceof UnsupportedMediaTypeError){
      res.status(415).json({error:error.message});
      return;
    }
    next(error);
  });
},asyncHandler(async(req,res)=>{
  const file=req.file;
  const ownerId=req.authUserId;
  if(!ownerId){if(file)await unlink(file.path).catch(()=>undefined);res.status(401).json({error:'Connectez-vous pour importer un fichier.'});return;}
  if(!file){res.status(400).json({error:'Sélectionnez un fichier à importer.'});return;}
  const declared=allowedTypes[file.mimetype as AllowedMime];
  if(file.size<=0||file.size>declared.maxBytes){
    await unlink(file.path).catch(()=>undefined);
    const limit=declared.kind==='image'?'15 Mo':'100 Mo';
    res.status(413).json({error:`La taille maximale autorisée pour ce fichier est ${limit}.`});
    return;
  }
  let detected;
  try{detected=await fileTypeFromFile(file.path);}catch{
    await unlink(file.path).catch(()=>undefined);
    res.status(415).json({error:'Le contenu du fichier ne correspond pas à un format média accepté.'});
    return;
  }
  if(!detected||detected.mime!==file.mimetype){
    await unlink(file.path).catch(()=>undefined);
    res.status(415).json({error:'Le type réel du fichier ne correspond pas à son format annoncé.'});
    return;
  }
  const filename=file.filename;
  try{
    const profile=await pool.query('SELECT 1 FROM user_profiles WHERE clerk_user_id=$1',[ownerId]);
    if(!profile.rowCount)await syncUserProfile(ownerId);
    await pool.query(
      `INSERT INTO media_uploads(owner_id,filename,mime_type,size_bytes) VALUES($1,$2,$3,$4)`,
      [ownerId,filename,detected.mime,file.size],
    );
  }catch(error){
    await unlink(file.path).catch(()=>undefined);
    throw error;
  }
  res.status(201).json({url:`/uploads/${filename}`,mimeType:detected.mime,sizeBytes:file.size});
}));

uploadedMediaRouter.get('/:filename',asyncHandler(async(req,res)=>{
  const filename=typeof req.params.filename==='string'?req.params.filename:'';
  if(!/^[0-9a-f-]{36}\.(?:mp4|webm|jpg|png|webp|gif|avif)$/i.test(filename)){
    res.status(404).json({error:'Fichier introuvable.'});return;
  }
  const viewerId=req.authUserId??null;
  const result=await pool.query(
    `SELECT m.filename,m.mime_type
       FROM media_uploads m
      WHERE m.filename=$1 AND (
        m.owner_id=$2 OR
         EXISTS(
           SELECT 1 FROM user_profiles profile
            WHERE profile.clerk_user_id=m.owner_id
              AND profile.banner_url='/uploads/'||m.filename
              AND m.mime_type LIKE 'image/%'
         ) OR
        EXISTS(
          SELECT 1 FROM seller_stores store
          JOIN seller_products product ON product.store_id=store.id
          JOIN user_profiles u ON u.clerk_user_id=store.owner_id
          LEFT JOIN user_subscriptions sub ON sub.user_id=store.owner_id
          WHERE store.owner_id=m.owner_id
            AND product.image_url='/uploads/'||m.filename
            AND product.published=true
            AND ${sellerIsVisibleSql}
        ) OR
        EXISTS(
          SELECT 1 FROM social_profile_highlights h
           WHERE h.owner_id=m.owner_id AND h.post_id IS NULL
             AND h.media_url='/uploads/'||m.filename
             AND m.mime_type LIKE h.media_type||'/%'
        ) OR EXISTS(
          SELECT 1 FROM social_posts p
           WHERE p.author_id=m.owner_id
             AND p.media_url='/uploads/'||m.filename
             AND p.status='published'
             AND (p.visibility='public' OR ($2::text IS NOT NULL AND p.visibility='followers' AND EXISTS(
               SELECT 1 FROM social_follows f WHERE f.follower_id=$2 AND f.followed_id=p.author_id
             )) OR (${internalTestEnabled ? 'true' : 'false'} AND $2::text IS NOT NULL
               AND p.visibility='subscribers' AND EXISTS(
                 SELECT 1 FROM creator_paid_subscriptions paid
                  WHERE paid.creator_id=p.author_id AND paid.subscriber_id=$2
                    AND paid.status='active' AND paid.provider='simulation' AND paid.is_simulated=true
               )))
        ) OR EXISTS(
          SELECT 1 FROM creator_videos cv JOIN social_posts p ON p.id=cv.post_id
           WHERE cv.owner_id=m.owner_id
             AND (cv.media_url='/uploads/'||m.filename OR cv.poster_url='/uploads/'||m.filename)
             AND p.status='published'
             AND (p.visibility='public' OR ($2::text IS NOT NULL AND p.visibility='followers' AND EXISTS(
               SELECT 1 FROM social_follows f WHERE f.follower_id=$2 AND f.followed_id=p.author_id
             )) OR (${internalTestEnabled ? 'true' : 'false'} AND $2::text IS NOT NULL
               AND p.visibility='subscribers' AND EXISTS(
                 SELECT 1 FROM creator_paid_subscriptions paid
                  WHERE paid.creator_id=p.author_id AND paid.subscriber_id=$2
                    AND paid.status='active' AND paid.provider='simulation' AND paid.is_simulated=true
               )))
        )
      )`,
    [filename,viewerId],
  );
  const media=result.rows[0] as {filename:string;mime_type:AllowedMime}|undefined;
  if(!media){res.status(404).json({error:'Fichier introuvable.'});return;}
  res.set({
    'Content-Type':media.mime_type,
    'Content-Disposition':`inline; filename="${media.filename}"`,
    'X-Content-Type-Options':'nosniff',
    'Cache-Control':'private, no-store',
  });
  res.sendFile(resolve(uploadDirectory,media.filename),{dotfiles:'deny'},error=>{
    if(error&&!res.headersSent)res.status((error as NodeJS.ErrnoException).code==='ENOENT'?404:500).end();
  });
}));
