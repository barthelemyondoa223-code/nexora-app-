export interface UploadedReel {
  url: string;
  mimeType: 'video/mp4' | 'video/webm';
  sizeBytes: number;
}

const maxVideoBytes = 100 * 1024 * 1024;

export async function uploadGeneratedReel(video: Blob): Promise<UploadedReel> {
  if (video.size <= 0 || video.size > maxVideoBytes) {
    throw new Error('La vidéo doit peser moins de 100 Mo pour être importée.');
  }
  const mimeType = video.type.split(';')[0]?.toLowerCase();
  if (mimeType !== 'video/mp4' && mimeType !== 'video/webm') {
    throw new Error('Le navigateur a produit un format vidéo non pris en charge.');
  }

  const extension = mimeType === 'video/mp4' ? 'mp4' : 'webm';
  const form = new FormData();
  form.append('file', video, `nexora-reel-${Date.now()}.${extension}`);
  const response = await fetch('/api/upload', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { Accept: 'application/json' },
    body: form,
  });
  const payload = await response.json().catch(() => null) as Partial<UploadedReel> & { error?: string } | null;
  if (!response.ok || typeof payload?.url !== 'string' || typeof payload.sizeBytes !== 'number') {
    throw new Error(payload?.error || 'La vidéo n’a pas pu être importée. Réessayez.');
  }
  const expectedExtension = mimeType === 'video/mp4' ? 'mp4' : 'webm';
  if (
    payload.mimeType !== mimeType ||
    payload.sizeBytes !== video.size ||
    !/^\/uploads\/[0-9a-f-]{36}\.(?:mp4|webm)$/i.test(payload.url) ||
    !payload.url.endsWith(`.${expectedExtension}`)
  ) {
    throw new Error('Le serveur n’a pas confirmé le format de la vidéo importée.');
  }
  return {
    url: payload.url,
    mimeType,
    sizeBytes: payload.sizeBytes,
  };
}
