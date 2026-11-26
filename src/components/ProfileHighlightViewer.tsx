import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import type { ProfileHighlight } from '@/lib/socialApi';

interface Props {items:ProfileHighlight[];index:number;onChange:(index:number)=>void;onClose:()=>void}
export default function ProfileHighlightViewer({items,index,onChange,onClose}:Props){
  const current=items[index];
  const dialogRef=useRef<HTMLDivElement>(null);
  const closeRef=useRef(onClose);
  closeRef.current=onClose;
  const videoRef=useRef<HTMLVideoElement>(null);
  const [failedMedia,setFailedMedia]=useState<string|null>(null);
  useEffect(()=>{
    const oldOverflow=document.body.style.overflow;
    document.body.style.overflow='hidden';
    return()=>{document.body.style.overflow=oldOverflow;};
  },[]);
  useEffect(()=>{
    const video=videoRef.current;
    const previous=document.activeElement as HTMLElement|null;
    dialogRef.current?.focus();
    function keydown(event:globalThis.KeyboardEvent){
      if(event.key==='Escape'){event.preventDefault();closeRef.current();}
      if(event.key==='ArrowRight'&&index<items.length-1)onChange(index+1);
      if(event.key==='ArrowLeft'&&index>0)onChange(index-1);
      if(event.key==='Tab'&&dialogRef.current){
        const elements=Array.from(dialogRef.current.querySelectorAll<HTMLElement>('button:not(:disabled),video[controls]'));
        const first=elements[0],last=elements[elements.length-1];
        if(document.activeElement===dialogRef.current){event.preventDefault();first?.focus();}
        else if(event.shiftKey&&document.activeElement===first){event.preventDefault();last?.focus();}
        else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first?.focus();}
      }
    }
    document.addEventListener('keydown',keydown);
    return()=>{document.removeEventListener('keydown',keydown);video?.pause();previous?.focus();};
  },[index,items.length,onChange]);
  if(!current)return null;
  const media=current.mediaUrl;
  return <div className="fixed inset-0 z-[95] flex items-center justify-center bg-[#02040a]/95 p-3 backdrop-blur-xl sm:p-8" role="presentation" onMouseDown={event=>{if(event.target===event.currentTarget)onClose();}}>
    <div ref={dialogRef} tabIndex={-1} role="dialog" aria-modal="true" aria-label={`Temps fort : ${current.title}`} className="relative flex h-[min(88dvh,850px)] w-full max-w-5xl items-center justify-center outline-none">
      <header className="absolute inset-x-0 top-0 z-10 flex items-center justify-between gap-4 rounded-t-2xl bg-gradient-to-b from-black/70 to-transparent px-4 py-4 sm:px-6">
        <div className="min-w-0"><p className="truncate font-display text-base font-semibold text-white sm:text-lg">{current.title}</p><p className="mt-0.5 text-[10px] text-white/55">{index+1} / {items.length}</p></div>
        <button type="button" onClick={onClose} aria-label="Fermer le temps fort" className="rounded-full border border-white/15 bg-black/35 p-2.5 text-white/80 transition hover:bg-white/10 hover:text-white"><X size={18}/></button>
      </header>
      <div className="flex max-h-full max-w-full items-center justify-center overflow-hidden rounded-2xl">
        {failedMedia===current.id?<p role="alert" className="rounded-2xl border border-white/10 bg-ink-900 p-8 text-center text-sm text-ink-100">Ce média ne peut pas être chargé. Fermez le lecteur et réessayez dans quelques instants.</p>:
          media&&current.mediaType==='video'?<video key={current.id} ref={videoRef} src={media} onError={()=>setFailedMedia(current.id)} controls autoPlay playsInline className="max-h-[82dvh] max-w-full rounded-xl bg-black object-contain"/>:
          media&&current.mediaType==='image'?<img src={media} onError={()=>setFailedMedia(current.id)} alt={current.caption||current.title} className="max-h-[82dvh] max-w-full rounded-xl object-contain"/>:
          <div className="flex min-h-[45vh] w-full max-w-2xl items-center justify-center rounded-2xl border border-white/10 bg-gradient-to-br from-ink-800 via-ink-900 to-[#111326] p-8 text-center shadow-2xl sm:p-14"><p className="whitespace-pre-wrap font-display text-xl leading-relaxed text-white sm:text-3xl">{current.caption||current.title}</p></div>}
      </div>
      {index>0&&<button type="button" aria-label="Temps fort précédent" onClick={()=>onChange(index-1)} className="absolute left-0 top-1/2 -translate-y-1/2 rounded-full border border-white/15 bg-black/55 p-2.5 text-white transition hover:bg-white/15 sm:-left-6"><ChevronLeft size={21}/></button>}
      {index<items.length-1&&<button type="button" aria-label="Temps fort suivant" onClick={()=>onChange(index+1)} className="absolute right-0 top-1/2 -translate-y-1/2 rounded-full border border-white/15 bg-black/55 p-2.5 text-white transition hover:bg-white/15 sm:-right-6"><ChevronRight size={21}/></button>}
    </div>
  </div>;
}
