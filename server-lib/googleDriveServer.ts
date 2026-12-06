import crypto from 'node:crypto';
import { decryptVaultSecret, encryptVaultSecret } from './cryptoVault.ts';
import { getSupabaseAdmin } from './supabaseAdmin.ts';

const DRIVE_ROOT_FOLDER = 'RUMAH AKSARA - MGMP BAHASA INDONESIA SMA TANGSEL';
const DRIVE_SUBFOLDERS = {
  publik: '02_DOKUMEN_PUBLIK_PORTAL',
  internal: '01_DOKUMEN_INTERNAL_PENGURUS',
  arsip: '03_ARSIP_FORMULIR',
  backup: '04_BACKUP_DATABASE',
} as const;

export function isValidDriveId(id: string): boolean {
  return /^[a-zA-Z0-9_-]{6,200}$/.test(id);
}

export function getGoogleOAuthServerConfig(fallbackBaseUrl: string) {
  const clientId = (process.env.GOOGLE_OAUTH_CLIENT_ID || '').trim();
  const clientSecret = (process.env.GOOGLE_OAUTH_CLIENT_SECRET || '').trim();
  const redirectUri =
    (process.env.GOOGLE_OAUTH_REDIRECT_URI || '').trim() ||
    `${fallbackBaseUrl}/api/drive/oauth-callback`;

  const configured =
    Boolean(clientId) &&
    Boolean(clientSecret) &&
    !clientId.includes('YOUR_GOOGLE_OAUTH_CLIENT_ID') &&
    !clientSecret.includes('YOUR_GOOGLE_OAUTH_CLIENT_SECRET');

  return { configured, clientId, clientSecret, redirectUri };
}

export function signOAuthState(adminEmail: string): string {
  const secret =
    (process.env.DRIVE_TOKEN_ENCRYPTION_KEY || '').trim() ||
    (process.env.GOOGLE_OAUTH_CLIENT_SECRET || '').trim() ||
    'dev-oauth-state';
  const payload = Buffer.from(
    JSON.stringify({ email: adminEmail, ts: Date.now(), nonce: crypto.randomBytes(8).toString('hex') }),
    'utf8'
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

export function verifyOAuthState(state: string): { email: string; ts: number } | null {
  const parts = state.split('.');
  if (parts.length !== 2) return null;
  const secret =
    (process.env.DRIVE_TOKEN_ENCRYPTION_KEY || '').trim() ||
    (process.env.GOOGLE_OAUTH_CLIENT_SECRET || '').trim() ||
    'dev-oauth-state';
  const expectedSig = crypto.createHmac('sha256', secret).update(parts[0]).digest('base64url');
  if (parts[1].length !== expectedSig.length) return null;
  if (!crypto.timingSafeEqual(Buffer.from(parts[1]), Buffer.from(expectedSig))) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(parts[0], 'base64url').toString('utf8')) as {
      email?: string;
      ts?: number;
    };
    if (!parsed.email || !parsed.ts) return null;
    if (Date.now() - parsed.ts > 15 * 60 * 1000) return null; // 15 min expiry
    return { email: parsed.email, ts: parsed.ts };
  } catch {
    return null;
  }
}

export function buildGoogleDriveConsentUrl(baseUrl: string, adminEmail: string): string {
  const cfg = getGoogleOAuthServerConfig(baseUrl);
  if (!cfg.configured) {
    throw new Error(
      'GOOGLE_OAUTH_CLIENT_ID dan GOOGLE_OAUTH_CLIENT_SECRET belum dikonfigurasi pada server.'
    );
  }
  const state = signOAuthState(adminEmail);
  const params = new URLSearchParams({
    client_id: cfg.clientId,
    redirect_uri: cfg.redirectUri,
    response_type: 'code',
    access_type: 'offline',
    prompt: 'consent select_account',
    include_granted_scopes: 'true',
    scope: [
      'https://www.googleapis.com/auth/drive.file',
      'https://www.googleapis.com/auth/userinfo.email',
    ].join(' '),
    login_hint: adminEmail,
    state,
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
}

export async function exchangeCodeAndStoreDriveVault(
  code: string,
  baseUrl: string,
  actorEmail: string
): Promise<{ ownerEmail: string }> {
  const cfg = getGoogleOAuthServerConfig(baseUrl);
  if (!cfg.configured) {
    throw new Error('Konfigurasi Google OAuth server belum lengkap.');
  }
  const supa = getSupabaseAdmin();
  if (!supa) {
    throw new Error('Supabase server belum dikonfigurasi (SUPABASE_URL & SUPABASE_SERVICE_ROLE_KEY).');
  }

  const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code,
      client_id: cfg.clientId,
      client_secret: cfg.clientSecret,
      redirect_uri: cfg.redirectUri,
      grant_type: 'authorization_code',
    }),
  });

  if (!tokenRes.ok) {
    const text = await tokenRes.text();
    throw new Error(`Penukaran kode OAuth gagal (${tokenRes.status}): ${text.slice(0, 200)}`);
  }

  const tokenData = (await tokenRes.json()) as {
    access_token?: string;
    refresh_token?: string;
  };
  if (!tokenData.access_token) {
    throw new Error('Google tidak mengembalikan access token.');
  }

  const userInfoRes = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
    headers: { Authorization: `Bearer ${tokenData.access_token}` },
  });
  const userInfo = userInfoRes.ok
    ? ((await userInfoRes.json()) as { email?: string })
    : {};
  const ownerEmail = userInfo.email || actorEmail;

  const { data: existingVault } = await supa
    .from('pengaturan_drive_server')
    .select('*')
    .eq('id', 'main')
    .maybeSingle();

  let refreshTokenEncrypted = existingVault?.refresh_token_encrypted || '';
  if (tokenData.refresh_token) {
    refreshTokenEncrypted = encryptVaultSecret(tokenData.refresh_token);
  }
  if (!refreshTokenEncrypted) {
    throw new Error(
      'Google tidak mengirimkan Refresh Token baru. Cabut izin lama di keamanan akun Google lalu hubungkan ulang.'
    );
  }

  // Ensure folders exist in Drive
  const folders = await ensureDriveFolderStructure(tokenData.access_token);

  await supa.from('pengaturan_drive_server').upsert({
    id: 'main',
    drive_owner_email: ownerEmail,
    refresh_token_encrypted: refreshTokenEncrypted,
    root_folder_id: folders.rootId,
    folder_publik_id: folders.publikId,
    folder_internal_id: folders.internalId,
    folder_arsip_id: folders.arsipId,
    folder_backup_id: folders.backupId,
    terakhir_terhubung_pada: new Date().toISOString(),
    diperbarui_oleh: actorEmail,
  });

  return { ownerEmail };
}

export async function getServerDriveAccessToken(baseUrl: string): Promise<{
  accessToken: string;
  ownerEmail: string;
  folders: {
    rootId: string;
    publikId: string;
    internalId: string;
    arsipId: string;
    backupId: string;
  };
}> {
  const supa = getSupabaseAdmin();
  if (!supa) {
    throw new Error('Supabase server belum dikonfigurasi.');
  }
  const cfg = getGoogleOAuthServerConfig(baseUrl);
  if (!cfg.configured) {
    throw new Error('Kredensial Google OAuth server belum dikonfigurasi.');
  }

  const { data: vault, error } = await supa
    .from('pengaturan_drive_server')
    .select('*')
    .eq('id', 'main')
    .maybeSingle();

  if (error || !vault?.refresh_token_encrypted) {
    throw new Error('Google Drive Ketua/Admin belum terhubung di server.');
  }

  const refreshToken = decryptVaultSecret(vault.refresh_token_encrypted);
  const refreshRes = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: cfg.clientId,
      client_secret: cfg.clientSecret,
      refresh_token: refreshToken,
      grant_type: 'refresh_token',
    }),
  });

  if (!refreshRes.ok) {
    throw new Error('Refresh token Google Drive tidak valid atau telah dicabut.');
  }

  const tokenJson = (await refreshRes.json()) as { access_token?: string };
  if (!tokenJson.access_token) {
    throw new Error('Gagal memperbarui access token Google Drive.');
  }

  return {
    accessToken: tokenJson.access_token,
    ownerEmail: vault.drive_owner_email || '',
    folders: {
      rootId: vault.root_folder_id || '',
      publikId: vault.folder_publik_id || '',
      internalId: vault.folder_internal_id || '',
      arsipId: vault.folder_arsip_id || '',
      backupId: vault.folder_backup_id || '',
    },
  };
}

async function findOrCreateDriveFolder(
  accessToken: string,
  name: string,
  parentId?: string
): Promise<string> {
  const safeName = name.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
  const parentClause = parentId ? ` and '${parentId}' in parents` : '';
  const q = `name = '${safeName}' and mimeType = 'application/vnd.google-apps.folder' and trashed = false${parentClause}`;
  const searchRes = await fetch(
    `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(q)}&fields=files(id,name)&pageSize=5`,
    { headers: { Authorization: `Bearer ${accessToken}` } }
  );
  if (searchRes.ok) {
    const found = (await searchRes.json()) as { files?: Array<{ id: string }> };
    if (found.files && found.files.length > 0) {
      return found.files[0].id;
    }
  }

  const createRes = await fetch('https://www.googleapis.com/drive/v3/files?fields=id', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      name,
      mimeType: 'application/vnd.google-apps.folder',
      ...(parentId ? { parents: [parentId] } : {}),
    }),
  });
  if (!createRes.ok) {
    throw new Error(`Gagal membuat folder Drive "${name}".`);
  }
  const created = (await createRes.json()) as { id: string };
  return created.id;
}

export async function ensureDriveFolderStructure(accessToken: string) {
  const rootId = await findOrCreateDriveFolder(accessToken, DRIVE_ROOT_FOLDER);
  const [publikId, internalId, arsipId, backupId] = await Promise.all([
    findOrCreateDriveFolder(accessToken, DRIVE_SUBFOLDERS.publik, rootId),
    findOrCreateDriveFolder(accessToken, DRIVE_SUBFOLDERS.internal, rootId),
    findOrCreateDriveFolder(accessToken, DRIVE_SUBFOLDERS.arsip, rootId),
    findOrCreateDriveFolder(accessToken, DRIVE_SUBFOLDERS.backup, rootId),
  ]);
  return { rootId, publikId, internalId, arsipId, backupId };
}

export async function uploadFileToServerDrive(params: {
  accessToken: string;
  folderId: string;
  fileName: string;
  mimeType: string;
  buffer: Buffer;
  makePublic: boolean;
}) {
  const boundary = `rumah_aksara_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
  const metadataPart = JSON.stringify({
    name: params.fileName,
    parents: params.folderId ? [params.folderId] : undefined,
  });

  const body = Buffer.concat([
    Buffer.from(`--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${metadataPart}\r\n`),
    Buffer.from(`--${boundary}\r\nContent-Type: ${params.mimeType}\r\n\r\n`),
    params.buffer,
    Buffer.from(`\r\n--${boundary}--`),
  ]);

  const res = await fetch(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,mimeType,size,webViewLink',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${params.accessToken}`,
        'Content-Type': `multipart/related; boundary=${boundary}`,
      },
      body,
    }
  );
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Upload ke Google Drive gagal (${res.status}): ${errText.slice(0, 200)}`);
  }

  const file = (await res.json()) as {
    id: string;
    name: string;
    mimeType: string;
    size?: string;
    webViewLink?: string;
  };

  if (params.makePublic && isValidDriveId(file.id)) {
    await setDriveFilePublicVisibility(params.accessToken, file.id, true);
  }

  return file;
}

export async function setDriveFilePublicVisibility(
  accessToken: string,
  fileId: string,
  isPublic: boolean
): Promise<void> {
  if (!isValidDriveId(fileId)) throw new Error('ID berkas Google Drive tidak valid.');
  if (isPublic) {
    await fetch(
      `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}/permissions`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ role: 'reader', type: 'anyone' }),
      }
    );
  } else {
    // Remove 'anyone' permission if switching to Internal
    const permRes = await fetch(
      `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}/permissions?fields=permissions(id,type)`,
      { headers: { Authorization: `Bearer ${accessToken}` } }
    );
    if (permRes.ok) {
      const data = (await permRes.json()) as { permissions?: Array<{ id: string; type: string }> };
      const anyonePerms = (data.permissions || []).filter((p) => p.type === 'anyone');
      for (const p of anyonePerms) {
        await fetch(
          `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}/permissions/${encodeURIComponent(p.id)}`,
          { method: 'DELETE', headers: { Authorization: `Bearer ${accessToken}` } }
        );
      }
    }
  }
}

export async function replaceDriveFileMedia(params: {
  accessToken: string;
  fileId: string;
  mimeType: string;
  buffer: Buffer;
}) {
  if (!isValidDriveId(params.fileId)) throw new Error('ID berkas Google Drive tidak valid.');
  const res = await fetch(
    `https://www.googleapis.com/upload/drive/v3/files/${encodeURIComponent(
      params.fileId
    )}?uploadType=media&fields=id,name,mimeType,size,webViewLink`,
    {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${params.accessToken}`,
        'Content-Type': params.mimeType,
      },
      body: new Uint8Array(params.buffer),
    }
  );
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Pembaruan berkas Drive gagal (${res.status}): ${errText.slice(0, 200)}`);
  }
  return (await res.json()) as {
    id: string;
    name: string;
    mimeType: string;
    size?: string;
    webViewLink?: string;
  };
}

export async function trashOrDeleteDriveFile(accessToken: string, fileId: string): Promise<void> {
  if (!isValidDriveId(fileId)) throw new Error('ID berkas Google Drive tidak valid.');
  const res = await fetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}`,
    {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ trashed: true }),
    }
  );
  if (!res.ok && res.status !== 404) {
    throw new Error(`Gagal memindahkan berkas Drive ke sampah (${res.status}).`);
  }
}

export async function downloadDriveMediaBuffer(
  accessToken: string,
  fileId: string,
  mimeType = ''
): Promise<{ buffer: Buffer; contentType: string; fileName: string }> {
  if (!isValidDriveId(fileId)) throw new Error('ID berkas Google Drive tidak valid.');

  const metaRes = await fetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?fields=id,name,mimeType`,
    { headers: { Authorization: `Bearer ${accessToken}` } }
  );
  if (!metaRes.ok) {
    throw new Error(`Berkas Drive tidak ditemukan (${metaRes.status}).`);
  }
  const meta = (await metaRes.json()) as { name?: string; mimeType?: string };
  const resolvedMime = meta.mimeType || mimeType || 'application/octet-stream';
  let fileName = meta.name || 'dokumen-rumah-aksara';
  let downloadUrl = `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?alt=media`;
  let outContentType = resolvedMime;

  if (resolvedMime === 'application/vnd.google-apps.document') {
    outContentType = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
    downloadUrl = `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}/export?mimeType=${encodeURIComponent(outContentType)}`;
    if (!fileName.toLowerCase().endsWith('.docx')) fileName += '.docx';
  } else if (resolvedMime === 'application/vnd.google-apps.spreadsheet') {
    outContentType = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
    downloadUrl = `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}/export?mimeType=${encodeURIComponent(outContentType)}`;
    if (!fileName.toLowerCase().endsWith('.xlsx')) fileName += '.xlsx';
  }

  const mediaRes = await fetch(downloadUrl, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!mediaRes.ok) {
    throw new Error(`Gagal mengunduh konten berkas Drive (${mediaRes.status}).`);
  }
  const arrBuf = await mediaRes.arrayBuffer();
  return {
    buffer: Buffer.from(arrBuf),
    contentType: outContentType,
    fileName,
  };
}
