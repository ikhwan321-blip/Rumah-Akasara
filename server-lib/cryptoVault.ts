import crypto from 'node:crypto';

// Ephemeral fallback key only for non-persistent local development when env var is unset
let ephemeralDevKey: Buffer | null = null;

function getEncryptionKey(requirePersistent: boolean): Buffer {
  const raw = (process.env.DRIVE_TOKEN_ENCRYPTION_KEY || '').trim();
  if (raw && raw !== '32_BYTE_OR_HEX_RANDOM_ENCRYPTION_SECRET') {
    return crypto.createHash('sha256').update(raw, 'utf8').digest();
  }
  if (requirePersistent && process.env.VERCEL === '1') {
    throw new Error(
      'DRIVE_TOKEN_ENCRYPTION_KEY belum diatur pada Environment Variables server. Atur kunci enkripsi 32+ karakter terlebih dahulu.'
    );
  }
  if (!ephemeralDevKey) {
    ephemeralDevKey = crypto.randomBytes(32);
  }
  return ephemeralDevKey;
}

export function encryptVaultSecret(plaintext: string): string {
  const key = getEncryptionKey(true);
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return `v1:${iv.toString('base64url')}:${authTag.toString('base64url')}:${encrypted.toString('base64url')}`;
}

export function decryptVaultSecret(ciphertext: string): string {
  if (!ciphertext || !ciphertext.startsWith('v1:')) {
    throw new Error('Format token terenkripsi tidak valid.');
  }
  const parts = ciphertext.split(':');
  if (parts.length !== 4) {
    throw new Error('Struktur token terenkripsi rusak.');
  }
  const key = getEncryptionKey(true);
  const iv = Buffer.from(parts[1], 'base64url');
  const authTag = Buffer.from(parts[2], 'base64url');
  const payload = Buffer.from(parts[3], 'base64url');

  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(authTag);
  const decrypted = Buffer.concat([decipher.update(payload), decipher.final()]);
  return decrypted.toString('utf8');
}
