import { useEffect, useId, useState } from 'react';
import { LoaderCircle, Upload } from 'lucide-react';
import type { MediaKind } from '@/lib/mediaUrl';

export interface UploadedMedia {
  url:string;
  mimeType:string;
  sizeBytes:number;
}

interface Props {
  kind:MediaKind;
  accept:string;
  onUploaded:(media:UploadedMedia)=>void;
  disabled?:boolean;
  onUploadingChange?:(uploading:boolean)=>void;
}

export default function LocalMediaUpload({kind,accept,onUploaded,disabled=false,onUploadingChange}:Props){
  const inputId=useId();
  const [uploading,setUploading]=useState(false);
  const [progress,setProgress]=useState(0);
  const [error,setError]=useState('');
  const [uploadedName,setUploadedName]=useState('');
  useEffect(()=>{onUploadingChange?.(uploading);},[uploading,onUploadingChange]);
  const maxBytes=kind==='video'?100*1024*1024:15*1024*1024;

  function upload(file:File){
    if(file.size>maxBytes){
      setError(kind==='video'?'La vidéo dépasse la limite de 100 Mo.':'L’image dépasse la limite de 15 Mo.');
      return;
    }
    setError('');
    setUploading(true);
    setProgress(0);
    const data=new FormData();
    data.append('file',file);
    const xhr=new XMLHttpRequest();
    xhr.open('POST','/api/upload');
    xhr.withCredentials=true;
    xhr.setRequestHeader('Accept','application/json');
    xhr.timeout=15*60*1000;
    xhr.upload.onprogress=event=>{
      if(event.lengthComputable)setProgress(Math.min(99,Math.round(event.loaded/event.total*100)));
    };
    xhr.onload=()=>{
      let payload:Partial<UploadedMedia>&{error?:string}={};
      try{payload=JSON.parse(xhr.responseText) as typeof payload;}catch{/* handled by the error below */}
      if(xhr.status<200||xhr.status>=300||!payload.url||!payload.mimeType||typeof payload.sizeBytes!=='number'){
        setError(payload.error||'Le fichier n’a pas pu être importé. Réessayez.');
      }else{
        setProgress(100);
        setUploadedName(file.name);
        onUploaded({url:payload.url,mimeType:payload.mimeType,sizeBytes:payload.sizeBytes});
      }
      setUploading(false);
    };
    xhr.onerror=()=>{setError('Connexion interrompue pendant l’envoi. Vérifiez le réseau et réessayez.');setUploading(false);};
    xhr.ontimeout=()=>{setError('Le téléversement a pris trop de temps. Réessayez avec une connexion plus stable.');setUploading(false);};
    xhr.onabort=()=>setUploading(false);
    xhr.send(data);
  }

  return <div className="space-y-2">
    <label htmlFor={inputId} className={`inline-flex cursor-pointer items-center gap-2 rounded-xl border border-nexora-500/20 px-3.5 py-2.5 text-xs font-semibold text-ink-100 transition hover:border-accent-blue/40 hover:bg-accent-blue/5 ${disabled||uploading?'pointer-events-none opacity-50':''}`}>
      {uploading?<LoaderCircle size={15} className="animate-spin text-accent-blue"/>:<Upload size={15} className="text-accent-blue"/>}
      {uploading?`Import en cours… ${progress}%`:"Importer depuis l’appareil"}
      <input id={inputId} type="file" accept={accept} disabled={disabled||uploading} className="sr-only"
        onChange={event=>{const file=event.currentTarget.files?.[0];if(file)upload(file);event.currentTarget.value='';}}/>
    </label>
    {uploading&&<div className="space-y-1" aria-live="polite">
      <div className="h-1.5 overflow-hidden rounded-full bg-ink-700" role="progressbar" aria-label="Progression de l’import" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress}>
        <div className="h-full rounded-full bg-gradient-accent transition-[width] duration-300" style={{width:`${progress}%`}}/>
      </div>
      <p className="text-[10px] text-ink-400">Gardez cette page ouverte pendant l’envoi; les fichiers volumineux peuvent prendre quelques minutes.</p>
    </div>}
    {!uploading&&uploadedName&&!error&&<p className="text-[10px] text-accent-green" role="status">Importé : {uploadedName}</p>}
    {error&&<p className="text-xs text-red-300" role="alert">{error}</p>}
  </div>;
}
