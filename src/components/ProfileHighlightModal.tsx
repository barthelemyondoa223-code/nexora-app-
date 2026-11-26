import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { Image as ImageIcon, Link2, Video, X } from 'lucide-react';
import LocalMediaUpload, { type UploadedMedia } from '@/components/LocalMediaUpload';
import type { SocialPost } from '@/lib/socialApi';

export type HighlightInput={postId:string;title:string}|{mediaUrl:string;mediaType:'image'|'video';title:string};
interface Props {posts:SocialPost[];saving:boolean;serverError?:string;onClose:()=>void;onSave:(input:HighlightInput)=>void}

export default function ProfileHighlightModal({posts,saving,serverError,onClose,onSave}:Props){
  const [uploading,setUploading]=useState(false);
  const busy=saving||uploading;
  const busyRef=useRef(busy);
  busyRef.current=busy;
  const [title,setTitle]=useState('');
  const [source,setSource]=useState<'upload'|'post'>('upload');
  const [uploadKind,setUploadKind]=useState<'image'|'video'>('image');
  const [media,setMedia]=useState<{url:string;type:'image'|'video'}|null>(null);
  const [postId,setPostId]=useState('');
  const [error,setError]=useState('');
  const dialogRef=useRef<HTMLElement>(null);
  const closeRef=useRef(onClose);
  closeRef.current=onClose;

  useEffect(()=>{
    const previous=document.activeElement as HTMLElement|null;
    const focus=()=>dialogRef.current?.querySelector<HTMLElement>('input:not([type=file]),button,select')?.focus();
    focus();
    function keydown(event:globalThis.KeyboardEvent){
      if(event.key==='Escape'&&!busyRef.current){event.preventDefault();closeRef.current();}
      if(event.key==='Tab'&&dialogRef.current){
        const elements=Array.from(dialogRef.current.querySelectorAll<HTMLElement>('button:not(:disabled),input:not(:disabled),select:not(:disabled)'));
        if(!elements.length)return;
        const first=elements[0],last=elements[elements.length-1];
        if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus();}
        else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus();}
      }
    }
    document.addEventListener('keydown',keydown);
    return()=>{document.removeEventListener('keydown',keydown);previous?.focus();};
  },[]);

  function submit(){
    if(busy)return;
    if(!title.trim()){setError('Donnez un nom à ce temps fort.');return;}
    if(source==='upload'&&!media){setError('Importez une image ou une vidéo courte.');return;}
    if(source==='post'&&!postId){setError('Choisissez une publication publique.');return;}
    setError('');
    if(source==='post')onSave({postId,title:title.trim()});
    else if(media)onSave({mediaUrl:media.url,mediaType:media.type,title:title.trim()});
  }
  function handleKey(event:KeyboardEvent){if(event.key==='Enter'&&event.target===event.currentTarget)event.preventDefault();}

  return <div className="fixed inset-0 z-[90] flex items-end justify-center bg-[#03060d]/85 p-3 backdrop-blur-md sm:items-center" role="presentation" onMouseDown={event=>{if(event.target===event.currentTarget&&!busy)onClose();}}>
    <section ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby="highlight-dialog-title" onKeyDown={handleKey} className="relative max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-[1.75rem] border border-accent-blue/15 bg-gradient-to-b from-ink-800 to-ink-900 p-5 shadow-[0_28px_100px_rgba(0,0,0,.7)] animate-scale-in sm:p-7">
      <div className="pointer-events-none absolute -right-20 -top-24 h-56 w-56 rounded-full bg-accent-blue/[.07] blur-3xl"/>
      <header className="relative mb-6 flex items-start justify-between gap-4">
        <div><p className="text-[9px] font-bold uppercase tracking-[.24em] text-accent-blue">Votre profil · collection publique</p><h2 id="highlight-dialog-title" className="mt-2 font-display text-xl font-semibold text-white">Ajouter un temps fort</h2><p className="mt-1.5 max-w-sm text-xs leading-5 text-ink-300">Un fragment de votre univers, à retrouver au premier regard.</p></div>
        <button type="button" disabled={busy} onClick={onClose} aria-label="Fermer" className="rounded-full border border-white/10 bg-white/[.04] p-2 text-ink-200 transition hover:text-white disabled:opacity-50"><X size={17}/></button>
      </header>
      <label className="relative block text-xs font-medium text-ink-200">Nom du temps fort
        <input autoFocus value={title} onChange={event=>{setTitle(event.target.value);setError('');}} maxLength={32} placeholder="Ex. Coulisses, Escapades…" className="mt-2 w-full rounded-xl border border-white/10 bg-ink-900/80 px-3.5 py-3 text-sm text-white outline-none transition focus:border-accent-blue/45"/>
        <span className="absolute bottom-3 right-3 text-[10px] text-ink-400">{title.length}/32</span>
      </label>
      <div className="mt-5 grid grid-cols-2 rounded-xl border border-white/[.07] bg-ink-900/70 p-1">
        <button type="button" disabled={busy} onClick={()=>setSource('upload')} className={`inline-flex items-center justify-center gap-2 rounded-lg px-3 py-2.5 text-xs font-semibold transition ${source==='upload'?'bg-accent-blue/10 text-accent-blue':'text-ink-300 hover:text-white'}`}><ImageIcon size={14}/>Importer un média</button>
        <button type="button" disabled={busy} onClick={()=>setSource('post')} className={`inline-flex items-center justify-center gap-2 rounded-lg px-3 py-2.5 text-xs font-semibold transition ${source==='post'?'bg-accent-blue/10 text-accent-blue':'text-ink-300 hover:text-white'}`}><Link2 size={14}/>Publication publique</button>
      </div>
      {source==='upload'?<div className="mt-4 rounded-2xl border border-dashed border-accent-blue/20 bg-accent-blue/[.025] p-4">
        {media&&<div className="mb-4 overflow-hidden rounded-xl border border-white/10 bg-black">
          {media.type==='video'?<video src={media.url} controls playsInline preload="metadata" className="max-h-56 w-full object-contain"/>:<img src={media.url} alt="Aperçu du temps fort" className="max-h-56 w-full object-contain"/>}
        </div>}
        {!media&&<div className="mb-4 flex h-24 flex-col items-center justify-center gap-2 rounded-xl bg-ink-900/75 text-ink-400"><span className="flex items-center gap-3"><ImageIcon size={20}/><Video size={20}/></span><span className="text-[10px]">Image ou vidéo · 60 secondes maximum</span></div>}
        <div className="mb-3 flex gap-2">
          <button type="button" disabled={busy} onClick={()=>{setUploadKind('image');setMedia(null);}} className={`rounded-lg px-3 py-1.5 text-[10px] font-semibold ${uploadKind==='image'?'bg-white/10 text-white':'text-ink-400'}`}>Image</button>
          <button type="button" disabled={busy} onClick={()=>{setUploadKind('video');setMedia(null);}} className={`rounded-lg px-3 py-1.5 text-[10px] font-semibold ${uploadKind==='video'?'bg-white/10 text-white':'text-ink-400'}`}>Vidéo</button>
        </div>
        <LocalMediaUpload key={uploadKind} kind={uploadKind} onUploadingChange={setUploading} accept={uploadKind==='image'?'image/jpeg,image/png,image/webp,image/gif,image/avif':'video/mp4,video/webm'} disabled={saving} onUploaded={(uploaded:UploadedMedia)=>{
          const type=uploaded.mimeType.startsWith('video/')?'video':uploaded.mimeType.startsWith('image/')?'image':null;
          if(!type||type!==uploadKind){setError('Format média non pris en charge.');return;}
          setMedia({url:uploaded.url,type});setError('');
        }}/>
        <p className="mt-2 text-[10px] leading-4 text-ink-400">Import sécurisé depuis votre appareil. Vos temps forts indépendants sont visibles publiquement.</p>
      </div>:<div className="mt-4">
        <label className="block text-xs font-medium text-ink-200">Choisir une publication publique
          <select value={postId} onChange={event=>{setPostId(event.target.value);setError('');}} className="mt-2 w-full rounded-xl border border-white/10 bg-ink-900 px-3.5 py-3 text-sm text-white outline-none focus:border-accent-blue/45">
            <option value="">Sélectionner une publication</option>{posts.map(post=><option key={post.id} value={post.id}>{post.caption.slice(0,72)||'Publication sans légende'}</option>)}
          </select>
        </label>
        {!posts.length&&<p className="mt-3 rounded-xl border border-white/[.06] bg-white/[.025] px-3 py-3 text-xs text-ink-400">Aucune publication publique disponible. Vous pouvez importer un média indépendant.</p>}
        <p className="mt-2 text-[10px] text-ink-400">Vos publications déjà mises en avant restent inchangées.</p>
      </div>}
      {(error||serverError)&&<p role="alert" className="mt-3 rounded-lg border border-red-400/15 bg-red-400/[.06] px-3 py-2 text-xs text-red-200">{error||serverError}</p>}
      <footer className="mt-6 flex gap-2">
        <button type="button" onClick={onClose} disabled={busy} className="flex-1 rounded-xl border border-white/10 bg-white/[.035] px-4 py-3 text-sm text-ink-200 transition hover:text-white disabled:opacity-50">Annuler</button>
        <button type="button" onClick={submit} disabled={busy} className="flex-1 rounded-xl bg-gradient-blue px-4 py-3 text-sm font-bold text-ink-950 shadow-[0_8px_25px_rgba(0,212,255,.16)] transition hover:-translate-y-0.5 disabled:opacity-50">{uploading?'Import en cours…':saving?'Enregistrement…':'Ajouter au profil'}</button>
      </footer>
    </section>
  </div>;
}
