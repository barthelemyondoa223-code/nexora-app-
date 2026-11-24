export type MediaKind = 'image' | 'video';

const uploadedPathPattern = /^\/uploads\/[0-9a-f-]{36}\.(?:mp4|webm|jpe?g|png|webp|gif|avif)$/i;

export function isValidMediaUrl(value: string, kind: MediaKind) {
  const trimmed=value.trim();
  if(!trimmed||trimmed.length>2048)return false;
  if(uploadedPathPattern.test(trimmed)){
    const extension=trimmed.slice(trimmed.lastIndexOf('.')+1).toLowerCase();
    return kind==='video'?['mp4','webm'].includes(extension):['jpg','jpeg','png','webp','gif','avif'].includes(extension);
  }
  try {
    const url=new URL(trimmed);
    return url.protocol==='https:'&&!url.username&&!url.password;
  }catch{return false;}
}
