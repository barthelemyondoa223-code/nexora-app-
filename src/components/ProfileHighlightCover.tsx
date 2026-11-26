import { Play } from 'lucide-react';
import type { ProfileHighlight } from '@/lib/socialApi';

export default function ProfileHighlightCover({highlight,className=''}:{highlight:ProfileHighlight;className?:string}){
  const image=highlight.mediaType==='video'
    ? (highlight.coverUrl!==highlight.mediaUrl?highlight.coverUrl:null)
    : highlight.coverUrl||highlight.mediaUrl;
  return <span className={`relative block overflow-hidden rounded-full bg-ink-800 ${className}`}>
    {image?<img src={image} alt="" loading="lazy" className="h-full w-full object-cover"/>:
      highlight.mediaType==='video'&&highlight.mediaUrl?<video src={`${highlight.mediaUrl}#t=0.1`} muted playsInline preload="metadata" aria-hidden="true" className="h-full w-full object-cover"/>:
      <span className="flex h-full w-full items-center justify-center bg-gradient-to-br from-ink-700 via-ink-800 to-nexora-900 px-3 text-center text-[10px] leading-4 text-ink-100">{highlight.caption||highlight.title}</span>}
    {highlight.mediaType==='video'&&<span aria-hidden="true" className="absolute inset-0 flex items-center justify-center bg-black/15 text-white"><Play size={15} fill="currentColor"/></span>}
  </span>;
}
