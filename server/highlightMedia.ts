import { execFile } from 'node:child_process';
import { resolve } from 'node:path';
import { promisify } from 'node:util';
import { pool } from './db.js';

const probe = promisify(execFile);

/** Only local, signature-checked uploads owned by this account may be published. */
export async function validateHighlightMedia(ownerId: string, url: string, kind: 'image' | 'video'): Promise<string | null> {
  if (!/^\/uploads\/[0-9a-f-]{36}\.(?:mp4|webm|jpg|png|webp|gif|avif)$/i.test(url)) {
    return 'Importez un fichier depuis votre appareil avant de l’ajouter.';
  }
  const filename = url.slice('/uploads/'.length);
  const result = await pool.query(
    'SELECT 1 FROM media_uploads WHERE owner_id=$1 AND filename=$2 AND mime_type LIKE $3',
    [ownerId, filename, `${kind}/%`],
  );
  if (!result.rowCount) return 'Ce média ne vous appartient pas ou son format ne correspond pas.';
  if (kind === 'video') {
    try {
      const { stdout } = await probe('ffprobe', [
        '-v', 'error', '-protocol_whitelist', 'file', '-select_streams', 'v:0',
        '-show_entries', 'stream=duration:format=duration', '-of', 'json',
        resolve(process.cwd(), 'uploads', filename),
      ], { timeout: 15_000, maxBuffer: 16_384 });
      const metadata = JSON.parse(stdout) as { streams?: Array<{ duration?: string }>; format?: { duration?: string } };
      const duration = Number(metadata.format?.duration ?? metadata.streams?.[0]?.duration);
      if (!metadata.streams?.length || !Number.isFinite(duration) || duration <= 0 || duration > 60) {
        return 'Choisissez une vidéo lisible de 60 secondes maximum.';
      }
    } catch {
      return 'La vidéo ne peut pas être vérifiée. Importez un fichier MP4 ou WebM lisible de 60 secondes maximum.';
    }
  }
  return null;
}
