import type { UploadedMedia } from '@/components/LocalMediaUpload';

/** Upload only after confirmation; never use the protected server URL for the local preview. */
export function uploadHighlightFile(file: File, onProgress: (progress: number) => void, signal: AbortSignal): Promise<UploadedMedia> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    const abort = () => xhr.abort();
    const cleanup = () => signal.removeEventListener('abort', abort);
    xhr.open('POST', '/api/upload');
    xhr.withCredentials = true;
    xhr.timeout = 15 * 60 * 1000;
    xhr.setRequestHeader('Accept', 'application/json');
    xhr.upload.onprogress = event => {
      if (event.lengthComputable) onProgress(Math.min(99, Math.round(event.loaded / event.total * 100)));
    };
    xhr.onload = () => {
      cleanup();
      let payload: Partial<UploadedMedia> & { error?: string } = {};
      try { payload = JSON.parse(xhr.responseText); } catch { /* handled below */ }
      if (xhr.status < 200 || xhr.status >= 300 || !payload.url || !payload.mimeType || typeof payload.sizeBytes !== 'number') {
        reject(new Error(payload.error || 'Le fichier n’a pas pu être envoyé. Réessayez.'));
        return;
      }
      onProgress(100);
      resolve({ url: payload.url, mimeType: payload.mimeType, sizeBytes: payload.sizeBytes });
    };
    xhr.onerror = () => { cleanup(); reject(new Error('Connexion interrompue pendant l’envoi. Réessayez.')); };
    xhr.ontimeout = () => { cleanup(); reject(new Error('L’envoi a pris trop de temps. Réessayez.')); };
    xhr.onabort = () => { cleanup(); reject(new Error('Envoi annulé.')); };
    signal.addEventListener('abort', abort, { once: true });
    if (signal.aborted) { cleanup(); reject(new Error('Envoi annulé.')); return; }
    const data = new FormData();
    data.append('file', file);
    xhr.send(data);
  });
}
