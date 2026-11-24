import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';

function encryptionKey() {
  const configuredKey = process.env.NEXORA_CONNECTOR_ENCRYPTION_KEY;
  const fallbackKey = process.env.SESSION_SECRET;
  const secret = configuredKey || fallbackKey;
  if (!secret) throw new Error('Configurez NEXORA_CONNECTOR_ENCRYPTION_KEY ou SESSION_SECRET pour protéger les identifiants.');
  return createHash('sha256').update('nexora-seller-connectors:v1\0').update(secret).digest();
}

export function encryptConnectorCredentials(credentials: Record<string, string>) {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', encryptionKey(), iv);
  const ciphertext = Buffer.concat([cipher.update(JSON.stringify(credentials), 'utf8'), cipher.final()]);
  return `v1.${iv.toString('base64url')}.${cipher.getAuthTag().toString('base64url')}.${ciphertext.toString('base64url')}`;
}

export function decryptConnectorCredentials(ciphertext: string): Record<string, string> {
  const [version, encodedIv, encodedTag, encodedPayload] = ciphertext.split('.');
  if (version !== 'v1' || !encodedIv || !encodedTag || !encodedPayload) {
    throw new Error('Les identifiants enregistrés ne peuvent pas être déchiffrés. Reconnectez cette boutique.');
  }
  try {
    const decipher = createDecipheriv('aes-256-gcm', encryptionKey(), Buffer.from(encodedIv, 'base64url'));
    decipher.setAuthTag(Buffer.from(encodedTag, 'base64url'));
    const plaintext = Buffer.concat([
      decipher.update(Buffer.from(encodedPayload, 'base64url')),
      decipher.final(),
    ]).toString('utf8');
    const credentials: unknown = JSON.parse(plaintext);
    if (!credentials || typeof credentials !== 'object' || Array.isArray(credentials)) throw new Error('invalid payload');
    return credentials as Record<string, string>;
  } catch {
    throw new Error('Les identifiants enregistrés ne peuvent pas être déchiffrés. Reconnectez cette boutique.');
  }
}

export function maskCredential(value: string | undefined) {
  if (!value) return '';
  return `••••${value.slice(-4)}`;
}
