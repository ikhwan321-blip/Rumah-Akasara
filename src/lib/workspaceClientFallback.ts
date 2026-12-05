import type { PortalBackupSnapshot } from './workspaceSyncStore';

export class WorkspaceApiError extends Error {
  status: number;
  code: string;
  details?: Record<string, unknown>;

  constructor(
    message: string,
    status: number,
    code: string,
    details?: Record<string, unknown>
  ) {
    super(message);
    this.name = 'WorkspaceApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export interface WorkspaceDriveFile {
  id: string;
  name: string;
  mimeType: string;
  size?: string;
  modifiedTime?: string;
  webViewLink?: string;
  iconLink?: string;
  parents?: string[];
}

export interface WorkspaceInitResponse {
  rootFolderId: string;
  rootFolderName: string;
  rootFolderUrl: string;
  folders: {
    folder01DatabaseId: string;
    folder02ProfilId: string;
    folder03ProposalId: string;
    folder04KegiatanId: string;
    folder05PublikasiId: string;
    folder06SuratId: string;
    folder07PerangkatId: string;
    folder08ArsipId: string;
  };
  direktoriFolders?: {
    folderDirektoriAnggotaId: string;
    folderDatabaseAnggotaId: string;
    folderFotoProfilId: string;
    folderDokumenAnggotaId: string;
    folderFormulirResmiId: string;
    folderArsipDataId: string;
    folderBackupDatabaseId: string;
  };
  masterSpreadsheetId: string;
  masterSpreadsheetUrl: string;
  connectedEmail: string;
}

export interface WorkspaceInspectEntry {
  id: string;
  name: string;
  mimeType: string;
  size?: string;
  modifiedTime?: string;
  webViewLink?: string;
  parentFolderName: string;
  targetCategory:
    | 'FOTO_PROFIL_ANGGOTA'
    | 'FORMULIR_RESMI'
    | 'DOKUMEN_ANGGOTA'
    | 'BACKUP_DATABASE'
    | 'ARSIP_DATA';
}

export interface WorkspaceInspectResponse {
  connectedEmail: string;
  displayName: string;
  rootFolderFound: boolean;
  rootFolderId: string;
  rootFolderName: string;
  rootFolderUrl: string;
  folderCount: number;
  fileCount: number;
  subfolders: Array<{ id: string; name: string; fileCount: number }>;
  files: WorkspaceInspectEntry[];
}

export interface WorkspaceSyncResponse {
  syncedAt: string;
  spreadsheetUrl: string;
  counts: {
    members: number;
    officers: number;
    schools: number;
    activities: number;
    programs: number;
    publications: number;
  };
}

const WORKSPACE_ROOT_NAME = 'RUMAH AKSARA - MGMP BAHASA INDONESIA SMA TANGSEL';
const WORKSPACE_MASTER_SHEET_NAME = 'RUMAH AKSARA - MASTER DATABASE MGMP TANGSEL';
const WORKSPACE_SUBFOLDER_KEYS = [
  '02_PROFIL_ORGANISASI',
  '03_PROPOSAL_PROGRAM_KERJA',
  '04_KEGIATAN',
  '05_PUBLIKASI',
  '06_SURAT_MENYURAT',
  '07_PERANGKAT_PEMBELAJARAN',
] as const;

const DIREKTORI_FOLDER_KEYS = [
  'DATABASE ANGGOTA',
  'FOTO PROFIL ANGGOTA',
  'DOKUMEN ANGGOTA',
  'FORMULIR RESMI',
  'ARSIP DATA',
  'BACKUP DATABASE',
] as const;

const MASTER_SHEET_TABS = [
  'DATA_ANGGOTA',
  'DATA_PENGURUS',
  'DATA_SEKOLAH',
  'DATA_KEGIATAN',
  'DATA_AGENDA',
  'DATA_PUBLIKASI',
  'KONFIGURASI',
] as const;

function isValidDriveId(id: string): boolean {
  return /^[a-zA-Z0-9_-]{4,200}$/.test(id);
}

function escapeDriveQueryValue(val: string): string {
  return val.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
}

function cell(v: unknown): string {
  if (v === null || v === undefined) return '';
  return String(v);
}

function base64ToUint8Array(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function uint8ArrayToBase64(bytes: Uint8Array): string {
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
}

async function googleFetchJson<T>(
  url: string,
  accessToken: string,
  init: RequestInit = {}
): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set('Authorization', `Bearer ${accessToken}`);
  if (init.body && typeof init.body === 'string' && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  const res = await fetch(url, { ...init, headers });
  if (res.status === 401) {
    throw new WorkspaceApiError(
      'Sesi otorisasi Google Drive & Sheets telah berakhir. Silakan hubungkan ulang akun Google Anda.',
      401,
      'TOKEN_EXPIRED'
    );
  }
  if (!res.ok) {
    const errText = await res.text();
    let msg = `Permintaan Google Workspace gagal (${res.status}).`;
    try {
      const parsed = JSON.parse(errText) as { error?: { message?: string } };
      if (parsed?.error?.message) msg = parsed.error.message;
    } catch {
      if (errText) msg = errText.slice(0, 300);
    }
    throw new WorkspaceApiError(
      msg,
      res.status >= 400 && res.status < 600 ? res.status : 500,
      'GOOGLE_API_ERROR'
    );
  }
  if (res.status === 204) {
    return {} as T;
  }
  return (await res.json()) as T;
}

async function findOrCreateFolder(
  accessToken: string,
  name: string,
  parentId?: string
): Promise<WorkspaceDriveFile> {
  const parentClause = parentId ? ` and '${escapeDriveQueryValue(parentId)}' in parents` : '';
  const q = `name = '${escapeDriveQueryValue(
    name
  )}' and mimeType = 'application/vnd.google-apps.folder' and trashed = false${parentClause}`;
  const searchUrl = `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(
    q
  )}&fields=files(id,name,mimeType,webViewLink,modifiedTime)&pageSize=5`;

  const found = await googleFetchJson<{ files?: WorkspaceDriveFile[] }>(searchUrl, accessToken);
  if (found.files && found.files.length > 0) {
    return found.files[0];
  }

  return googleFetchJson<WorkspaceDriveFile>(
    'https://www.googleapis.com/drive/v3/files?fields=id,name,mimeType,webViewLink,modifiedTime',
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({
        name,
        mimeType: 'application/vnd.google-apps.folder',
        ...(parentId ? { parents: [parentId] } : {}),
      }),
    }
  );
}

async function uploadMultipartToDriveClient(params: {
  accessToken: string;
  folderId: string;
  fileName: string;
  mimeType: string;
  bytes: Uint8Array;
}): Promise<WorkspaceDriveFile> {
  const boundary = `rumah_aksara_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const metadataPart = JSON.stringify({
    name: params.fileName,
    parents: [params.folderId],
  });

  const prefix =
    `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${metadataPart}\r\n` +
    `--${boundary}\r\nContent-Type: ${params.mimeType}\r\n\r\n`;
  const suffix = `\r\n--${boundary}--`;
  const rawBuffer = new ArrayBuffer(params.bytes.byteLength);
  new Uint8Array(rawBuffer).set(params.bytes);
  const body = new Blob([prefix, rawBuffer, suffix], {
    type: `multipart/related; boundary=${boundary}`,
  });

  const res = await fetch(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,mimeType,size,modifiedTime,webViewLink,iconLink',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${params.accessToken}`,
        'Content-Type': `multipart/related; boundary=${boundary}`,
      },
      body,
    }
  );

  if (res.status === 401) {
    throw new WorkspaceApiError(
      'Token Google Drive telah berakhir. Hubungkan ulang akun Google Anda.',
      401,
      'TOKEN_EXPIRED'
    );
  }
  if (!res.ok) {
    const errText = await res.text();
    throw new WorkspaceApiError(
      errText.slice(0, 300) || 'Gagal mengunggah berkas ke Google Drive.',
      res.status >= 400 && res.status < 600 ? res.status : 500,
      'DRIVE_UPLOAD_FAILED'
    );
  }
  return (await res.json()) as WorkspaceDriveFile;
}

async function ensureMasterSheetTabs(
  accessToken: string,
  spreadsheetId: string
): Promise<Map<string, number>> {
  const sheetMeta = await googleFetchJson<{
    sheets?: Array<{ properties?: { sheetId?: number; title?: string } }>;
  }>(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
      spreadsheetId
    )}?fields=sheets.properties(sheetId,title)`,
    accessToken
  );

  const existingSheets = new Map<string, number>();
  for (const s of sheetMeta.sheets ?? []) {
    if (s.properties?.title && typeof s.properties.sheetId === 'number') {
      existingSheets.set(s.properties.title, s.properties.sheetId);
    }
  }

  const requests: Array<Record<string, unknown>> = [];
  for (const tabName of MASTER_SHEET_TABS) {
    if (!existingSheets.has(tabName)) {
      requests.push({
        addSheet: {
          properties: {
            title: tabName,
            gridProperties: { frozenRowCount: 1 },
          },
        },
      });
    }
  }

  if (requests.length > 0) {
    await googleFetchJson(
      `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
        spreadsheetId
      )}:batchUpdate`,
      accessToken,
      {
        method: 'POST',
        body: JSON.stringify({ requests }),
      }
    );

    const refreshed = await googleFetchJson<{
      sheets?: Array<{ properties?: { sheetId?: number; title?: string } }>;
    }>(
      `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
        spreadsheetId
      )}?fields=sheets.properties(sheetId,title)`,
      accessToken
    );
    existingSheets.clear();
    for (const s of refreshed.sheets ?? []) {
      if (s.properties?.title && typeof s.properties.sheetId === 'number') {
        existingSheets.set(s.properties.title, s.properties.sheetId);
      }
    }
    const defaultSheetId = existingSheets.get('Sheet1');
    if (typeof defaultSheetId === 'number' && existingSheets.size > 1) {
      await googleFetchJson(
        `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
          spreadsheetId
        )}:batchUpdate`,
        accessToken,
        {
          method: 'POST',
          body: JSON.stringify({
            requests: [{ deleteSheet: { sheetId: defaultSheetId } }],
          }),
        }
      );
      existingSheets.delete('Sheet1');
    }
  }

  return existingSheets;
}

function classifyTargetCategory(
  folderName: string,
  fileName: string,
  mimeType: string
): WorkspaceInspectEntry['targetCategory'] {
  const f = `${folderName} ${fileName}`.toLowerCase();
  if (mimeType.startsWith('image/') || f.includes('foto') || f.includes('profil')) {
    return 'FOTO_PROFIL_ANGGOTA';
  }
  if (f.includes('formulir') || f.includes('surat') || f.includes('keaktifan')) {
    return 'FORMULIR_RESMI';
  }
  if (f.includes('backup') || f.includes('arsip') || f.endsWith('.json')) {
    return f.includes('backup') ? 'BACKUP_DATABASE' : 'ARSIP_DATA';
  }
  if (f.includes('anggota') || f.includes('excel') || f.includes('daftar') || f.includes('01_database')) {
    return 'DOKUMEN_ANGGOTA';
  }
  return 'ARSIP_DATA';
}

export async function executeWorkspaceClientFallback<T>(
  path: string,
  method: string,
  bodyObj: Record<string, unknown> | undefined,
  accessToken: string,
  adminEmail: string
): Promise<T> {
  const upperMethod = method.toUpperCase();

  if (path === '/api/admin/workspace/status' && upperMethod === 'GET') {
    const about = await googleFetchJson<{
      user?: { displayName?: string; emailAddress?: string };
    }>(
      'https://www.googleapis.com/drive/v3/about?fields=user(displayName,emailAddress)',
      accessToken
    );
    return {
      connected: true,
      displayName: about.user?.displayName || adminEmail || 'Admin',
      email: about.user?.emailAddress || adminEmail || '',
    } as T;
  }

  if (path === '/api/admin/workspace/init' && upperMethod === 'POST') {
    const about = await googleFetchJson<{ user?: { emailAddress?: string } }>(
      'https://www.googleapis.com/drive/v3/about?fields=user(emailAddress)',
      accessToken
    );

    const rootFolder = await findOrCreateFolder(accessToken, WORKSPACE_ROOT_NAME);
    const subfolderMap: Record<string, WorkspaceDriveFile> = {};
    for (const key of WORKSPACE_SUBFOLDER_KEYS) {
      subfolderMap[key] = await findOrCreateFolder(accessToken, key, rootFolder.id);
    }

    const direktoriAnggotaFolder = await findOrCreateFolder(
      accessToken,
      'DIREKTORI ANGGOTA',
      rootFolder.id
    );
    const direktoriSubMap: Record<string, WorkspaceDriveFile> = {};
    for (const key of DIREKTORI_FOLDER_KEYS) {
      direktoriSubMap[key] = await findOrCreateFolder(
        accessToken,
        key,
        direktoriAnggotaFolder.id
      );
    }

    const dbFolder = direktoriSubMap['DATABASE ANGGOTA'];
    const sheetQuery = `name = '${escapeDriveQueryValue(
      WORKSPACE_MASTER_SHEET_NAME
    )}' and mimeType = 'application/vnd.google-apps.spreadsheet' and trashed = false`;

    const existingSheets = await googleFetchJson<{ files?: WorkspaceDriveFile[] }>(
      `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(
        sheetQuery
      )}&fields=files(id,name,mimeType,webViewLink,modifiedTime,parents)&pageSize=10`,
      accessToken
    );

    let masterSheet: WorkspaceDriveFile;
    const sheetInDbFolder = existingSheets.files?.find(
      (f) => Array.isArray(f.parents) && f.parents.includes(dbFolder.id)
    );
    if (sheetInDbFolder) {
      masterSheet = sheetInDbFolder;
    } else if (existingSheets.files && existingSheets.files.length > 0) {
      masterSheet = existingSheets.files[0];
    } else {
      masterSheet = await googleFetchJson<WorkspaceDriveFile>(
        'https://www.googleapis.com/drive/v3/files?fields=id,name,mimeType,webViewLink,modifiedTime',
        accessToken,
        {
          method: 'POST',
          body: JSON.stringify({
            name: WORKSPACE_MASTER_SHEET_NAME,
            mimeType: 'application/vnd.google-apps.spreadsheet',
            parents: [dbFolder.id],
          }),
        }
      );
    }

    await ensureMasterSheetTabs(accessToken, masterSheet.id);

    const resp: WorkspaceInitResponse = {
      rootFolderId: rootFolder.id,
      rootFolderName: rootFolder.name,
      rootFolderUrl:
        rootFolder.webViewLink || `https://drive.google.com/drive/folders/${rootFolder.id}`,
      folders: {
        folder01DatabaseId: direktoriSubMap['DATABASE ANGGOTA'].id,
        folder02ProfilId: subfolderMap['02_PROFIL_ORGANISASI'].id,
        folder03ProposalId: subfolderMap['03_PROPOSAL_PROGRAM_KERJA'].id,
        folder04KegiatanId: subfolderMap['04_KEGIATAN'].id,
        folder05PublikasiId: subfolderMap['05_PUBLIKASI'].id,
        folder06SuratId: subfolderMap['06_SURAT_MENYURAT'].id,
        folder07PerangkatId: subfolderMap['07_PERANGKAT_PEMBELAJARAN'].id,
        folder08ArsipId: direktoriSubMap['BACKUP DATABASE'].id,
      },
      direktoriFolders: {
        folderDirektoriAnggotaId: direktoriAnggotaFolder.id,
        folderDatabaseAnggotaId: direktoriSubMap['DATABASE ANGGOTA'].id,
        folderFotoProfilId: direktoriSubMap['FOTO PROFIL ANGGOTA'].id,
        folderDokumenAnggotaId: direktoriSubMap['DOKUMEN ANGGOTA'].id,
        folderFormulirResmiId: direktoriSubMap['FORMULIR RESMI'].id,
        folderArsipDataId: direktoriSubMap['ARSIP DATA'].id,
        folderBackupDatabaseId: direktoriSubMap['BACKUP DATABASE'].id,
      },
      masterSpreadsheetId: masterSheet.id,
      masterSpreadsheetUrl:
        masterSheet.webViewLink ||
        `https://docs.google.com/spreadsheets/d/${masterSheet.id}/edit`,
      connectedEmail: about.user?.emailAddress || adminEmail || '',
    };
    return resp as T;
  }

  if (path === '/api/admin/workspace/inspect-source' && upperMethod === 'POST') {
    const requestedRootId =
      typeof bodyObj?.rootFolderId === 'string' ? bodyObj.rootFolderId.trim() : '';

    const about = await googleFetchJson<{
      user?: { displayName?: string; emailAddress?: string };
    }>(
      'https://www.googleapis.com/drive/v3/about?fields=user(displayName,emailAddress)',
      accessToken
    );

    let rootFolder: WorkspaceDriveFile | null = null;
    if (requestedRootId && isValidDriveId(requestedRootId)) {
      try {
        rootFolder = await googleFetchJson<WorkspaceDriveFile>(
          `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(
            requestedRootId
          )}?fields=id,name,mimeType,webViewLink,trashed`,
          accessToken
        );
      } catch {
        rootFolder = null;
      }
    }

    if (!rootFolder) {
      const q = `name = '${escapeDriveQueryValue(
        WORKSPACE_ROOT_NAME
      )}' and mimeType = 'application/vnd.google-apps.folder' and trashed = false`;
      const found = await googleFetchJson<{ files?: WorkspaceDriveFile[] }>(
        `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(
          q
        )}&fields=files(id,name,mimeType,webViewLink)&pageSize=5`,
        accessToken
      );
      rootFolder = found.files?.[0] || null;
    }

    if (!rootFolder) {
      const emptyResp: WorkspaceInspectResponse = {
        connectedEmail: about.user?.emailAddress || adminEmail || '',
        displayName: about.user?.displayName || 'Pengurus',
        rootFolderFound: false,
        rootFolderId: '',
        rootFolderName: WORKSPACE_ROOT_NAME,
        rootFolderUrl: '',
        folderCount: 0,
        fileCount: 0,
        subfolders: [],
        files: [],
      };
      return emptyResp as T;
    }

    const listChildren = async (parentId: string) => {
      const q = `'${escapeDriveQueryValue(parentId)}' in parents and trashed = false`;
      const resp = await googleFetchJson<{ files?: WorkspaceDriveFile[] }>(
        `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(
          q
        )}&fields=files(id,name,mimeType,size,modifiedTime,webViewLink)&pageSize=100`,
        accessToken
      );
      return resp.files ?? [];
    };

    const collectedFiles: WorkspaceInspectEntry[] = [];
    const subfolderSummaries: Array<{ id: string; name: string; fileCount: number }> = [];

    const level1 = await listChildren(rootFolder.id);
    for (const item of level1) {
      if (item.mimeType === 'application/vnd.google-apps.folder') {
        const level2 = await listChildren(item.id);
        let directCount = 0;
        for (const sub of level2) {
          if (sub.mimeType === 'application/vnd.google-apps.folder') {
            const level3 = await listChildren(sub.id);
            let nestedCount = 0;
            for (const leaf of level3) {
              if (leaf.mimeType !== 'application/vnd.google-apps.folder') {
                nestedCount += 1;
                collectedFiles.push({
                  ...leaf,
                  parentFolderName: `${item.name} / ${sub.name}`,
                  targetCategory: classifyTargetCategory(sub.name, leaf.name, leaf.mimeType),
                });
              }
            }
            subfolderSummaries.push({
              id: sub.id,
              name: `${item.name} / ${sub.name}`,
              fileCount: nestedCount,
            });
          } else {
            directCount += 1;
            collectedFiles.push({
              ...sub,
              parentFolderName: item.name,
              targetCategory: classifyTargetCategory(item.name, sub.name, sub.mimeType),
            });
          }
        }
        subfolderSummaries.push({ id: item.id, name: item.name, fileCount: directCount });
      } else {
        collectedFiles.push({
          ...item,
          parentFolderName: rootFolder.name,
          targetCategory: classifyTargetCategory(rootFolder.name, item.name, item.mimeType),
        });
      }
    }

    const inspectResp: WorkspaceInspectResponse = {
      connectedEmail: about.user?.emailAddress || adminEmail || '',
      displayName: about.user?.displayName || 'Pengurus',
      rootFolderFound: true,
      rootFolderId: rootFolder.id,
      rootFolderName: rootFolder.name,
      rootFolderUrl:
        rootFolder.webViewLink || `https://drive.google.com/drive/folders/${rootFolder.id}`,
      folderCount: subfolderSummaries.length,
      fileCount: collectedFiles.length,
      subfolders: subfolderSummaries,
      files: collectedFiles,
    };
    return inspectResp as T;
  }

  if (path === '/api/admin/workspace/export-file-content' && upperMethod === 'POST') {
    const fileId = typeof bodyObj?.fileId === 'string' ? bodyObj.fileId.trim() : '';
    if (!isValidDriveId(fileId)) {
      throw new WorkspaceApiError('ID berkas Drive tidak valid.', 400, 'INVALID_FILE_ID');
    }

    const meta = await googleFetchJson<WorkspaceDriveFile>(
      `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(
        fileId
      )}?fields=id,name,mimeType,size`,
      accessToken
    );

    let downloadUrl = `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(
      fileId
    )}?alt=media`;
    let outputName = meta.name;
    let outputMime = meta.mimeType || 'application/octet-stream';

    if (meta.mimeType === 'application/vnd.google-apps.spreadsheet') {
      outputMime = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
      downloadUrl = `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(
        fileId
      )}/export?mimeType=${encodeURIComponent(outputMime)}`;
      if (!outputName.toLowerCase().endsWith('.xlsx')) outputName = `${outputName}.xlsx`;
    } else if (meta.mimeType === 'application/vnd.google-apps.document') {
      outputMime = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
      downloadUrl = `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(
        fileId
      )}/export?mimeType=${encodeURIComponent(outputMime)}`;
      if (!outputName.toLowerCase().endsWith('.docx')) outputName = `${outputName}.docx`;
    } else if (meta.mimeType.startsWith('application/vnd.google-apps.')) {
      outputMime = 'application/pdf';
      downloadUrl = `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(
        fileId
      )}/export?mimeType=${encodeURIComponent(outputMime)}`;
      if (!outputName.toLowerCase().endsWith('.pdf')) outputName = `${outputName}.pdf`;
    }

    const fileRes = await fetch(downloadUrl, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (fileRes.status === 401) {
      throw new WorkspaceApiError(
        'Sesi Google Drive telah berakhir saat mengunduh berkas.',
        401,
        'TOKEN_EXPIRED'
      );
    }
    if (!fileRes.ok) {
      throw new WorkspaceApiError(
        `Gagal mengekspor berkas "${meta.name}" dari Drive sumber.`,
        fileRes.status,
        'EXPORT_FAILED'
      );
    }

    const bytes = new Uint8Array(await fileRes.arrayBuffer());
    if (bytes.length > 8 * 1024 * 1024) {
      throw new WorkspaceApiError(
        `Berkas "${meta.name}" melebihi batas transfer 8 MB.`,
        400,
        'FILE_TOO_LARGE'
      );
    }

    return {
      fileId: meta.id,
      fileName: outputName,
      mimeType: outputMime,
      size: bytes.length,
      base64Content: uint8ArrayToBase64(bytes),
    } as T;
  }

  if (path === '/api/admin/workspace/upload-member-photo' && upperMethod === 'POST') {
    const folderId = typeof bodyObj?.folderId === 'string' ? bodyObj.folderId.trim() : '';
    const memberId = typeof bodyObj?.memberId === 'string' ? bodyObj.memberId : '';
    const memberName = typeof bodyObj?.memberName === 'string' ? bodyObj.memberName : '';
    const dataUrl = typeof bodyObj?.dataUrl === 'string' ? bodyObj.dataUrl : '';

    if (!folderId || !isValidDriveId(folderId)) {
      throw new WorkspaceApiError(
        'Folder FOTO PROFIL ANGGOTA belum diinisialisasi.',
        400,
        'INVALID_FOLDER_ID'
      );
    }
    const cleanMemberId = memberId.replace(/[^a-zA-Z0-9_-]/g, '');
    if (!cleanMemberId) {
      throw new WorkspaceApiError('ID anggota tidak valid.', 400, 'INVALID_MEMBER_ID');
    }
    const match = dataUrl.match(/^data:(image\/(?:webp|jpeg|png));base64,([A-Za-z0-9+/=]+)$/);
    if (!match) {
      throw new WorkspaceApiError(
        'Format foto harus WEBP, JPEG, atau PNG.',
        400,
        'UNSUPPORTED_PHOTO_FORMAT'
      );
    }
    const mimeType = match[1];
    const ext = mimeType === 'image/png' ? 'png' : mimeType === 'image/jpeg' ? 'jpg' : 'webp';
    const bytes = base64ToUint8Array(match[2]);
    if (bytes.length === 0 || bytes.length > 2 * 1024 * 1024) {
      throw new WorkspaceApiError('Ukuran foto hasil crop maksimal 2 MB.', 400, 'PHOTO_TOO_LARGE');
    }

    const slug = (memberName || cleanMemberId)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 48);
    const fileName = `${cleanMemberId}_${slug || 'foto'}.${ext}`;

    const uploaded = await uploadMultipartToDriveClient({
      accessToken,
      folderId,
      fileName,
      mimeType,
      bytes,
    });

    await googleFetchJson(
      `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(uploaded.id)}/permissions`,
      accessToken,
      {
        method: 'POST',
        body: JSON.stringify({ role: 'reader', type: 'anyone' }),
      }
    );

    return { file: uploaded } as T;
  }

  if (path.startsWith('/api/admin/workspace/files?') && upperMethod === 'GET') {
    const queryStr = path.split('?')[1] || '';
    const folderId = new URLSearchParams(queryStr).get('folderId')?.trim() || '';
    if (!isValidDriveId(folderId)) {
      throw new WorkspaceApiError('ID folder Google Drive tidak valid.', 400, 'INVALID_FOLDER_ID');
    }
    const q = `'${escapeDriveQueryValue(folderId)}' in parents and trashed = false`;
    const url = `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(
      q
    )}&fields=files(id,name,mimeType,size,modifiedTime,webViewLink,iconLink)&orderBy=modifiedTime desc&pageSize=100`;
    const result = await googleFetchJson<{ files?: WorkspaceDriveFile[] }>(url, accessToken);
    return { files: result.files ?? [] } as T;
  }

  if (path === '/api/admin/workspace/sync' && upperMethod === 'POST') {
    const spreadsheetId =
      typeof bodyObj?.spreadsheetId === 'string' ? bodyObj.spreadsheetId.trim() : '';
    if (!isValidDriveId(spreadsheetId)) {
      throw new WorkspaceApiError(
        'ID Master Spreadsheet belum dikonfigurasi. Jalankan inisialisasi folder terlebih dahulu.',
        400,
        'INVALID_SPREADSHEET_ID'
      );
    }

    const fileMeta = await googleFetchJson<WorkspaceDriveFile>(
      `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(
        spreadsheetId
      )}?fields=id,name,modifiedTime,webViewLink`,
      accessToken
    );

    const driveModifiedTime = fileMeta.modifiedTime || '';
    const lastSyncedAt =
      typeof bodyObj?.lastSyncedAt === 'string' ? bodyObj.lastSyncedAt.trim() : '';
    if (!bodyObj?.forceOverwrite && lastSyncedAt && driveModifiedTime) {
      const driveMs = Date.parse(driveModifiedTime);
      const lastMs = Date.parse(lastSyncedAt);
      if (Number.isFinite(driveMs) && Number.isFinite(lastMs) && driveMs > lastMs + 8000) {
        throw new WorkspaceApiError(
          'Terdeteksi perubahan langsung pada Google Sheets setelah sinkronisasi terakhir.',
          409,
          'SYNC_CONFLICT',
          {
            driveModifiedTime,
            lastSyncedAt,
            spreadsheetUrl:
              fileMeta.webViewLink ||
              `https://docs.google.com/spreadsheets/d/${spreadsheetId}/edit`,
          }
        );
      }
    }

    const sheetIdMap = await ensureMasterSheetTabs(accessToken, spreadsheetId);
    const payload = (bodyObj?.payload || {}) as Record<string, unknown>;
    const members = Array.isArray(payload.members)
      ? (payload.members as Array<Record<string, unknown>>)
      : [];
    const officers = Array.isArray(payload.officers)
      ? (payload.officers as Array<Record<string, unknown>>)
      : [];
    const schools = Array.isArray(payload.schools)
      ? (payload.schools as Array<Record<string, unknown>>)
      : [];
    const activities = Array.isArray(payload.activities)
      ? (payload.activities as Array<Record<string, unknown>>)
      : [];
    const programs = Array.isArray(payload.programs)
      ? (payload.programs as Array<Record<string, unknown>>)
      : [];
    const publications = Array.isArray(payload.publications)
      ? (payload.publications as Array<Record<string, unknown>>)
      : [];
    const settings = (payload.settings || {}) as Record<string, unknown>;

    const syncTimestamp = new Date().toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' });

    const anggotaRows: string[][] = [
      [
        'No.',
        'ID Sistem',
        'Nama Lengkap',
        'Asal Sekolah',
        'Jabatan',
        'Bidang',
        'Status Organisasi',
        'Kepegawaian',
        'Keaktifan',
        'Status Verifikasi',
        'Sumber Data',
        'Konflik Lintas Dokumen',
      ],
      ...members.map((m, idx) => [
        cell(m.sourceNumber ?? idx + 1),
        cell(m.id),
        cell(m.fullName),
        cell(m.schoolName),
        cell(m.positionName),
        cell(m.divisionName || '-'),
        cell(m.organizationStatus || 'Anggota MGMP'),
        cell(m.employmentStatus),
        cell(m.membershipStatus),
        cell(m.verificationStatus),
        cell(m.dataOrigin),
        m.hasSourceConflict ? 'Ya' : 'Tidak',
      ]),
    ];

    const pengurusRows: string[][] = [
      [
        'No.',
        'Nama Pengurus',
        'Jabatan',
        'Bidang Kepengurusan',
        'Status Organisasi',
        'Asal Sekolah',
        'Status Verifikasi',
      ],
      ...officers.map((o, idx) => [
        String(idx + 1),
        cell(o.fullName),
        cell(o.positionName),
        cell(o.divisionName || '-'),
        cell(o.organizationStatus || '-'),
        cell(o.schoolName),
        cell(o.verificationStatus),
      ]),
    ];

    const sekolahRows: string[][] = [
      [
        'No.',
        'ID Sekolah',
        'Nama Sekolah',
        'Provinsi',
        'Kota/Kabupaten',
        'Kecamatan',
        'Jumlah Anggota',
        'Status Verifikasi',
      ],
      ...schools.map((s, idx) => [
        String(idx + 1),
        cell(s.id),
        cell(s.schoolName),
        cell(s.province || 'Banten'),
        cell(s.city || 'Kota Tangerang Selatan'),
        cell(s.district || '-'),
        cell(s.memberCount ?? 0),
        cell(s.verificationStatus),
      ]),
    ];

    const kegiatanRows: string[][] = [
      [
        'No.',
        'ID',
        'Judul Kegiatan',
        'Kategori',
        'Tanggal',
        'Waktu',
        'Lokasi',
        'Penanggung Jawab',
        'Status Pelaksanaan',
        'Publikasi',
      ],
      ...activities.map((a, idx) => [
        String(idx + 1),
        cell(a.id),
        cell(a.title),
        cell(a.category),
        cell(a.eventDate),
        cell(a.eventTime),
        cell(a.location),
        cell(a.picName),
        cell(a.statusLabel),
        cell(a.publicationStatus),
      ]),
    ];

    const agendaRows: string[][] = [
      [
        'No.',
        'ID',
        'Judul Program / Agenda',
        'Kategori / Bidang',
        'Target Waktu',
        'Penanggung Jawab',
        'Tujuan / Catatan',
        'Status',
        'Publikasi',
      ],
      ...programs.map((p, idx) => [
        String(idx + 1),
        cell(p.id),
        cell(p.title),
        cell(p.category),
        cell(p.eventDate),
        cell(p.picName),
        cell(p.goalText || p.content),
        cell(p.statusLabel),
        cell(p.publicationStatus),
      ]),
    ];

    const publikasiRows: string[][] = [
      ['No.', 'ID', 'Jenis', 'Judul', 'Kategori', 'Tanggal', 'Penulis', 'Status Publikasi'],
      ...publications.map((pub, idx) => [
        String(idx + 1),
        cell(pub.id),
        cell(pub.contentType),
        cell(pub.title),
        cell(pub.category),
        cell(pub.eventDate),
        cell(pub.author),
        cell(pub.publicationStatus),
      ]),
    ];

    const konfigurasiRows: string[][] = [
      ['Kunci Konfigurasi', 'Nilai Aktif Portal'],
      ['Judul Portal', cell(settings.portalTitle || 'Rumah Aksara')],
      [
        'Nama Organisasi',
        cell(settings.organizationName || 'MGMP Bahasa Indonesia SMA Kota Tangerang Selatan'),
      ],
      ['Alamat Sekretariat', cell(settings.secretariatAddress)],
      ['Tautan Google Maps Sekretariat', cell(settings.secretariatMapsUrl)],
      ['Ketua Aktif', cell(settings.chairpersonName)],
      ['Sekretaris Aktif', cell(settings.secretaryName)],
      ['Bendahara Aktif', cell(settings.treasurerName)],
      ['Pita Pengumuman', cell(settings.announcementBanner || '-')],
      ['Terakhir Disinkronkan (WIB)', syncTimestamp],
      ['Pengurus Penyinkron', adminEmail || 'admin'],
    ];

    const tabData: Array<{ tab: (typeof MASTER_SHEET_TABS)[number]; values: string[][] }> = [
      { tab: 'DATA_ANGGOTA', values: anggotaRows },
      { tab: 'DATA_PENGURUS', values: pengurusRows },
      { tab: 'DATA_SEKOLAH', values: sekolahRows },
      { tab: 'DATA_KEGIATAN', values: kegiatanRows },
      { tab: 'DATA_AGENDA', values: agendaRows },
      { tab: 'DATA_PUBLIKASI', values: publikasiRows },
      { tab: 'KONFIGURASI', values: konfigurasiRows },
    ];

    await googleFetchJson(
      `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
        spreadsheetId
      )}/values:batchClear`,
      accessToken,
      {
        method: 'POST',
        body: JSON.stringify({
          ranges: tabData.map((t) => `'${t.tab}'!A1:Z5000`),
        }),
      }
    );

    await googleFetchJson(
      `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
        spreadsheetId
      )}/values:batchUpdate`,
      accessToken,
      {
        method: 'POST',
        body: JSON.stringify({
          valueInputOption: 'USER_ENTERED',
          data: tabData.map((t) => ({
            range: `'${t.tab}'!A1`,
            values: t.values,
          })),
        }),
      }
    );

    const formatRequests: Array<Record<string, unknown>> = [];
    for (const t of tabData) {
      const sheetId = sheetIdMap.get(t.tab);
      if (typeof sheetId !== 'number') continue;
      const colCount = t.values[0]?.length || 1;
      formatRequests.push({
        updateSheetProperties: {
          properties: { sheetId, gridProperties: { frozenRowCount: 1 } },
          fields: 'gridProperties.frozenRowCount',
        },
      });
      formatRequests.push({
        repeatCell: {
          range: {
            sheetId,
            startRowIndex: 0,
            endRowIndex: 1,
            startColumnIndex: 0,
            endColumnIndex: colCount,
          },
          cell: {
            userEnteredFormat: {
              backgroundColor: { red: 0.09, green: 0.168, blue: 0.274 },
              textFormat: {
                foregroundColor: { red: 0.972, green: 0.96, blue: 0.929 },
                bold: true,
              },
            },
          },
          fields: 'userEnteredFormat(backgroundColor,textFormat)',
        },
      });
    }

    if (formatRequests.length > 0) {
      await googleFetchJson(
        `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
          spreadsheetId
        )}:batchUpdate`,
        accessToken,
        {
          method: 'POST',
          body: JSON.stringify({ requests: formatRequests }),
        }
      );
    }

    const updatedMeta = await googleFetchJson<WorkspaceDriveFile>(
      `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(
        spreadsheetId
      )}?fields=id,name,modifiedTime,webViewLink`,
      accessToken
    );

    const syncResp: WorkspaceSyncResponse = {
      syncedAt: updatedMeta.modifiedTime || new Date().toISOString(),
      spreadsheetUrl:
        updatedMeta.webViewLink ||
        `https://docs.google.com/spreadsheets/d/${spreadsheetId}/edit`,
      counts: {
        members: members.length,
        officers: officers.length,
        schools: schools.length,
        activities: activities.length,
        programs: programs.length,
        publications: publications.length,
      },
    };
    return syncResp as T;
  }

  if (path === '/api/admin/workspace/upload' && upperMethod === 'POST') {
    const folderId = typeof bodyObj?.folderId === 'string' ? bodyObj.folderId.trim() : '';
    const fileName = typeof bodyObj?.fileName === 'string' ? bodyObj.fileName.trim().slice(0, 200) : '';
    const mimeType =
      typeof bodyObj?.mimeType === 'string' && bodyObj.mimeType.trim()
        ? bodyObj.mimeType.trim()
        : 'application/octet-stream';
    const base64Content = typeof bodyObj?.base64Content === 'string' ? bodyObj.base64Content : '';
    const visibility = typeof bodyObj?.visibility === 'string' ? bodyObj.visibility : 'Internal';

    if (!folderId || !isValidDriveId(folderId)) {
      throw new WorkspaceApiError('Folder tujuan Drive tidak valid.', 400, 'INVALID_FOLDER_ID');
    }
    if (!fileName) {
      throw new WorkspaceApiError('Nama berkas wajib diisi.', 400, 'INVALID_FILE_NAME');
    }
    if (!base64Content) {
      throw new WorkspaceApiError('Konten berkas tidak boleh kosong.', 400, 'EMPTY_FILE');
    }

    const pureBase64 = base64Content.includes(',') ? base64Content.split(',')[1] : base64Content;
    const bytes = base64ToUint8Array(pureBase64);
    if (bytes.length === 0 || bytes.length > 8 * 1024 * 1024) {
      throw new WorkspaceApiError(
        'Ukuran berkas harus antara 1 byte hingga 8 MB.',
        400,
        'FILE_TOO_LARGE'
      );
    }

    const uploaded = await uploadMultipartToDriveClient({
      accessToken,
      folderId,
      fileName,
      mimeType,
      bytes,
    });

    if (visibility === 'Publik') {
      await googleFetchJson(
        `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(uploaded.id)}/permissions`,
        accessToken,
        {
          method: 'POST',
          body: JSON.stringify({ role: 'reader', type: 'anyone' }),
        }
      );
    }

    return { file: uploaded } as T;
  }

  if (path.startsWith('/api/admin/workspace/files/') && upperMethod === 'DELETE') {
    const fileId = decodeURIComponent(path.replace('/api/admin/workspace/files/', '')).trim();
    if (!isValidDriveId(fileId)) {
      throw new WorkspaceApiError('ID berkas Drive tidak valid.', 400, 'INVALID_FILE_ID');
    }
    await googleFetchJson(
      `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}`,
      accessToken,
      { method: 'DELETE' }
    );
    return { deleted: true, fileId } as T;
  }

  if (path === '/api/admin/workspace/backup' && upperMethod === 'POST') {
    const folderId = typeof bodyObj?.folderId === 'string' ? bodyObj.folderId.trim() : '';
    const fileName = typeof bodyObj?.fileName === 'string' ? bodyObj.fileName.trim().slice(0, 180) : '';
    const snapshot = bodyObj?.snapshot as Record<string, unknown> | undefined;

    if (!folderId || !isValidDriveId(folderId)) {
      throw new WorkspaceApiError('Folder 08_ARSIP tidak valid.', 400, 'INVALID_FOLDER_ID');
    }
    if (!snapshot || typeof snapshot !== 'object') {
      throw new WorkspaceApiError('Data cadangan tidak valid.', 400, 'INVALID_SNAPSHOT');
    }

    const cleanName =
      fileName ||
      `rumah-aksara-backup-${new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-')}.json`;

    const bytes = new TextEncoder().encode(JSON.stringify(snapshot, null, 2));
    const uploaded = await uploadMultipartToDriveClient({
      accessToken,
      folderId,
      fileName: cleanName,
      mimeType: 'application/json',
      bytes,
    });

    return { file: uploaded } as T;
  }

  if (path.startsWith('/api/admin/workspace/backup/') && upperMethod === 'GET') {
    const fileId = decodeURIComponent(path.replace('/api/admin/workspace/backup/', '')).trim();
    if (!isValidDriveId(fileId)) {
      throw new WorkspaceApiError('ID file cadangan tidak valid.', 400, 'INVALID_FILE_ID');
    }

    const downloadRes = await fetch(
      `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?alt=media`,
      {
        headers: { Authorization: `Bearer ${accessToken}` },
      }
    );
    if (downloadRes.status === 401) {
      throw new WorkspaceApiError(
        'Sesi Google Drive telah berakhir. Hubungkan ulang akun Google Anda.',
        401,
        'TOKEN_EXPIRED'
      );
    }
    if (!downloadRes.ok) {
      throw new WorkspaceApiError(
        'Gagal mengunduh file cadangan dari Google Drive.',
        downloadRes.status,
        'BACKUP_DOWNLOAD_FAILED'
      );
    }

    const parsed = (await downloadRes.json()) as PortalBackupSnapshot;
    if (
      !parsed ||
      !Array.isArray(parsed.members) ||
      !Array.isArray(parsed.schools) ||
      !Array.isArray(parsed.contentItems)
    ) {
      throw new WorkspaceApiError(
        'Format berkas cadangan JSON tidak sesuai skema portal Rumah Aksara.',
        400,
        'INVALID_BACKUP_SCHEMA'
      );
    }

    return { snapshot: parsed } as T;
  }

  throw new WorkspaceApiError(
    'Layanan Workspace tidak dikenali.',
    404,
    'UNSUPPORTED_WORKSPACE_ACTION'
  );
}
