import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { GoogleGenAI } from '@google/genai';
import * as XLSX from 'xlsx';
import {
  AlignmentType,
  BorderStyle,
  Document,
  Packer,
  Paragraph,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from 'docx';

import {
  handleDocumentDownloadProxy,
  handleDriveOAuthCallback,
  handleDriveOAuthStart,
  handleDriveServerManage,
  handleDriveServerStatus,
  handleDriveServerUpload,
} from './server-lib/routeHandlers.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

interface FirebaseAppletConfig {
  projectId: string;
  apiKey: string;
  firestoreDatabaseId?: string;
}

const firebaseConfig: FirebaseAppletConfig = JSON.parse(
  fs.readFileSync(path.resolve(__dirname, 'firebase-applet-config.json'), 'utf8')
);

const app = express();
const PORT = Number(process.env.PORT) || 3000;

const workspaceJsonParser = express.json({ limit: '12mb' });
const defaultJsonParser = express.json({ limit: '1mb' });
app.use((req, res, next) => {
  if (req.path.startsWith('/api/admin/workspace') || req.path.startsWith('/api/drive')) {
    return workspaceJsonParser(req, res, next);
  }
  return defaultJsonParser(req, res, next);
});

// Initialize Gemini client only when GEMINI_API_KEY is available
function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

// Google Search Grounding endpoint using gemini-4-hydrogen
app.post('/api/search-grounding', async (req, res) => {
  try {
    const rawQuery = typeof req.body?.query === 'string' ? req.body.query.trim() : '';
    const topic = typeof req.body?.topic === 'string' ? req.body.topic.trim() : 'umum';

    if (!rawQuery || rawQuery.length < 3 || rawQuery.length > 300) {
      return res.status(400).json({
        error: 'Masukkan kata kunci pencarian antara 3 hingga 300 karakter.',
      });
    }

    const ai = getGeminiClient();
    if (!ai) {
      return res.status(503).json({
        error: 'Layanan pencarian referensi web belum dikonfigurasi pada server.',
      });
    }

    const prompt = `Konteks: Portal MGMP Bahasa Indonesia SMA Kota Tangerang Selatan (Provinsi Banten). Topik: ${topic}.
Pertanyaan pengguna: ${rawQuery}

Berikan ringkasan informasi yang akurat, faktual, dan berbahasa Indonesia baku berdasarkan hasil pencarian web resmi terkini (seperti Kemendikbudristek, Badan Bahasa, Dinas Pendidikan dan Kebudayaan Provinsi Banten, atau sumber resmi terkait). Jangan mengarang data anggota atau jadwal internal MGMP yang tidak ada di sumber.`;

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        tools: [{ googleSearch: {} }],
      },
    });

    const rawChunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
    const sources = rawChunks
      .map((chunk: { web?: { uri?: string; title?: string } }) => ({
        title: chunk.web?.title || 'Sumber Web',
        uri: chunk.web?.uri || '',
      }))
      .filter((s: { uri: string }) => s.uri.startsWith('https://') || s.uri.startsWith('http://'));

    const uniqueSources = Array.from(
      new Map(sources.map((s: { uri: string; title: string }) => [s.uri, s])).values()
    );

    return res.json({
      answer: response.text || 'Tidak ditemukan ringkasan hasil pencarian.',
      sources: uniqueSources,
    });
  } catch (error: unknown) {
    console.error('Search grounding error:', error);
    const message = error instanceof Error ? error.message : 'Gagal mengambil referensi pencarian.';
    return res.status(500).json({ error: message });
  }
});

const OFFICIAL_SECRETARIAT_ADDRESS =
  'Komplek Pamulang Permai I, Jl. Pamulang Permai Barat 1, Kelurahan Pamulang Barat, Kecamatan Pamulang, Kota Tangerang Selatan, Banten 15417.';

const OFFICIAL_SECRETARIAT_MAPS_URL = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
  OFFICIAL_SECRETARIAT_ADDRESS.replace(/\.$/, '')
)}`;

// Official organization secretariat endpoint
app.get('/api/organization/secretariat', (_req, res) => {
  return res.json({
    organizationName: 'MGMP Bahasa Indonesia SMA Kota Tangerang Selatan',
    secretariatTitle: 'Sekretariat MGMP Bahasa Indonesia SMA Kota Tangerang Selatan',
    secretariatAddress: OFFICIAL_SECRETARIAT_ADDRESS,
    secretariatMapsUrl: OFFICIAL_SECRETARIAT_MAPS_URL,
  });
});

// Official Draft Formulir DOCX download endpoint
app.get('/api/official-documents/draft-formulir-docx', async (_req, res) => {
  try {
    const rowsData = [
      ['1', 'Nurul Assokhowati, M.Pd.', 'PPPK', 'AKTIF', 'Kosong'],
      ['2', 'Mardian Dinata, S.Pd.', 'PPPK', 'AKTIF', 'Kosong'],
      ['3', 'Ermawangsa Agustina, S.Pd.', 'PPPK', 'AKTIF', 'Kosong'],
      ['4', 'Himmatul Mukaromah, S.Pd.', 'PPPK', 'AKTIF', 'Kosong'],
    ];

    const tableHeader = ['No.', 'Nama Lengkap Guru', 'Kepegawaian', 'Status Keaktifan', 'Nomor Telepon'];
    const borderStyle = {
      style: BorderStyle.SINGLE,
      size: 6,
      color: '172B46',
    };
    const cellBorders = {
      top: borderStyle,
      bottom: borderStyle,
      left: borderStyle,
      right: borderStyle,
    };

    const doc = new Document({
      sections: [
        {
          properties: {},
          children: [
            new Paragraph({
              alignment: AlignmentType.CENTER,
              children: [new TextRun({ text: 'PEMERINTAH PROVINSI BANTEN', bold: true, size: 24 })],
            }),
            new Paragraph({
              alignment: AlignmentType.CENTER,
              children: [new TextRun({ text: 'DINAS PENDIDIKAN DAN KEBUDAYAAN', bold: true, size: 24 })],
            }),
            new Paragraph({
              alignment: AlignmentType.CENTER,
              children: [
                new TextRun({
                  text: 'MUSYAWARAH GURU MATA PELAJARAN (MGMP)',
                  bold: true,
                  size: 26,
                }),
              ],
            }),
            new Paragraph({
              alignment: AlignmentType.CENTER,
              children: [
                new TextRun({
                  text: 'BAHASA INDONESIA SMA KOTA TANGERANG SELATAN',
                  bold: true,
                  size: 26,
                }),
              ],
            }),
            new Paragraph({
              alignment: AlignmentType.CENTER,
              spacing: { after: 200 },
              children: [
                new TextRun({
                  text: `Sekretariat: ${OFFICIAL_SECRETARIAT_ADDRESS}`,
                  size: 18,
                }),
              ],
            }),
            new Paragraph({
              alignment: AlignmentType.CENTER,
              spacing: { before: 120, after: 120 },
              children: [
                new TextRun({
                  text: 'FORMULIR PEMUTAKHIRAN DATA DAN KONFIRMASI KEAKTIFAN ANGGOTA',
                  bold: true,
                  underline: {},
                  size: 22,
                }),
              ],
            }),
            new Paragraph({
              spacing: { after: 160 },
              children: [
                new TextRun({ text: 'Asal Sekolah: ', bold: true, size: 20 }),
                new TextRun({ text: 'SMAN 1 TANGERANG SELATAN', bold: true, size: 20 }),
              ],
            }),
            new Table({
              width: { size: 100, type: WidthType.PERCENTAGE },
              rows: [
                new TableRow({
                  tableHeader: true,
                  children: tableHeader.map(
                    (headerText) =>
                      new TableCell({
                        borders: cellBorders,
                        shading: { fill: 'EFE9D9' },
                        children: [
                          new Paragraph({
                            alignment: AlignmentType.CENTER,
                            children: [new TextRun({ text: headerText, bold: true, size: 20 })],
                          }),
                        ],
                      })
                  ),
                }),
                ...rowsData.map(
                  (row) =>
                    new TableRow({
                      children: row.map(
                        (cellText, idx) =>
                          new TableCell({
                            borders: cellBorders,
                            children: [
                              new Paragraph({
                                alignment: idx === 0 ? AlignmentType.CENTER : AlignmentType.LEFT,
                                children: [new TextRun({ text: cellText, size: 20 })],
                              }),
                            ],
                          })
                      ),
                    })
                ),
              ],
            }),
            new Paragraph({
              alignment: AlignmentType.RIGHT,
              spacing: { before: 400, after: 80 },
              children: [new TextRun({ text: 'Tangerang Selatan, 04 Desember 2026', size: 20 })],
            }),
            new Paragraph({
              alignment: AlignmentType.RIGHT,
              spacing: { after: 600 },
              children: [new TextRun({ text: 'Sekretaris MGMP Bahasa Indonesia SMA Tangsel,', size: 20 })],
            }),
            new Paragraph({
              alignment: AlignmentType.RIGHT,
              children: [
                new TextRun({
                  text: 'Nurhadi Muhammad, M.Pd.',
                  bold: true,
                  underline: {},
                  size: 20,
                }),
              ],
            }),
          ],
        },
      ],
    });

    const buffer = await Packer.toBuffer(doc);
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    );
    res.setHeader('Content-Disposition', 'attachment; filename="Draft_Formulir_MGMP_Tangsel.docx"');
    return res.send(buffer);
  } catch (error) {
    console.error('DOCX generation error:', error);
    return res.status(500).json({ error: 'Gagal membuat file DOCX formulir.' });
  }
});

// Official Excel Roster Template XLSX download endpoint (4-column standard)
app.get('/api/official-documents/template-anggota-xlsx', (_req, res) => {
  try {
    const data = [
      ['No.', 'Nama Anggota', 'Asal Sekolah', 'Jabatan'],
      [1, 'Arie Yunitarie, M.Pd.', 'SMAN 6 KOTA TANGERANG SELATAN (Prov. Banten, Kota Tangerang Selatan, Pamulang Barat)', 'Ketua'],
      [2, 'Nurhadi Muhammad, M.Pd.', 'SMAN 10 KOTA TANGERANG SELATAN (Prov. Banten, Kota Tangerang Selatan, Sawah Baru)', 'Sekretaris'],
      [3, 'Nurul Assokhowati, M.Pd.', 'SMAN 1 KOTA TANGERANG SELATAN (Prov. Banten, Kota Tangerang Selatan, Ciputat)', 'Bendahara'],
      [4, 'Anni Mulyati, S.Pd.', 'SMAN 4 KOTA TANGERANG SELATAN (Prov. Banten, Kota Tangerang Selatan, Ciputat)', 'Koordinator Bidang Kurikulum dan Pengembangan Pembelajaran'],
      [5, 'Khairul Amal, M.Pd.', 'SMAN 8 KOTA TANGERANG SELATAN (Prov. Banten, Kota Tangerang Selatan, Cireundeu)', 'Koordinator Bidang Pengembangan Profesionalisme Guru'],
    ];

    const workbook = XLSX.utils.book_new();
    const worksheet = XLSX.utils.aoa_to_sheet(data);
    worksheet['!cols'] = [{ wch: 6 }, { wch: 32 }, { wch: 32 }, { wch: 16 }];
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Daftar Anggota');

    const buffer = XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );
    res.setHeader(
      'Content-Disposition',
      'attachment; filename="Template_Daftar_Anggota_MGMP_4_Kolom.xlsx"'
    );
    return res.send(buffer);
  } catch (error) {
    console.error('XLSX generation error:', error);
    return res.status(500).json({ error: 'Gagal membuat template Excel.' });
  }
});

// ---------------------------------------------------------------------------
// Authenticated Admin Google Drive & Google Sheets Workspace API
// ---------------------------------------------------------------------------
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

const BOOTSTRAP_ADMIN_EMAILS = new Set([
  'ikhwaaaans@gmail.com',
  'ikhwan321@guru.sma.belajar.id',
]);

const MASTER_SHEET_TABS = [
  'DATA_ANGGOTA',
  'DATA_PENGURUS',
  'DATA_SEKOLAH',
  'DATA_KEGIATAN',
  'DATA_AGENDA',
  'DATA_PUBLIKASI',
  'KONFIGURASI',
] as const;

class WorkspaceHttpError extends Error {
  status: number;
  code: string;
  details?: unknown;
  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

function isValidDriveId(id: string): boolean {
  return /^[a-zA-Z0-9_-]{4,200}$/.test(id);
}

async function requireVerifiedAdmin(req: Request, res: Response, next: NextFunction) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({
        code: 'AUTH_REQUIRED',
        error: 'Token autentikasi Firebase pengurus tidak ditemukan.',
      });
    }
    const idToken = authHeader.slice('Bearer '.length).trim();
    if (!idToken) {
      return res.status(401).json({
        code: 'AUTH_REQUIRED',
        error: 'Token autentikasi Firebase tidak valid.',
      });
    }

    const lookupRes = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(
        firebaseConfig.apiKey
      )}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      }
    );

    if (!lookupRes.ok) {
      return res.status(401).json({
        code: 'INVALID_FIREBASE_TOKEN',
        error: 'Sesi Firebase tidak valid atau telah kedaluwarsa.',
      });
    }

    const lookupData = (await lookupRes.json()) as {
      users?: Array<{ localId?: string; email?: string; emailVerified?: boolean }>;
    };
    const fbUser = lookupData.users?.[0];
    if (!fbUser?.localId || !fbUser.email || !fbUser.emailVerified) {
      return res.status(401).json({
        code: 'EMAIL_NOT_VERIFIED',
        error: 'Akun Google harus terverifikasi untuk mengakses layanan pengurus.',
      });
    }

    const isBootstrap = BOOTSTRAP_ADMIN_EMAILS.has(fbUser.email.toLowerCase());
    let isListedAdmin = false;
    if (!isBootstrap) {
      const dbId = firebaseConfig.firestoreDatabaseId || '(default)';
      const adminDocRes = await fetch(
        `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
          firebaseConfig.projectId
        )}/databases/${encodeURIComponent(dbId)}/documents/admins/${encodeURIComponent(
          fbUser.localId
        )}`,
        {
          headers: { Authorization: `Bearer ${idToken}` },
        }
      );
      isListedAdmin = adminDocRes.ok;
    }

    if (!isBootstrap && !isListedAdmin) {
      return res.status(403).json({
        code: 'FORBIDDEN',
        error: 'Akun ini tidak memiliki izin administrator Rumah Aksara.',
      });
    }

    res.locals.adminUser = { uid: fbUser.localId, email: fbUser.email };
    return next();
  } catch (err) {
    console.error('Admin verification error:', err);
    return res.status(500).json({
      code: 'AUTH_CHECK_FAILED',
      error: 'Gagal memverifikasi otorisasi pengurus.',
    });
  }
}

function getGoogleAccessToken(req: Request): string {
  const tokenHeader = req.headers['x-google-access-token'];
  const token = Array.isArray(tokenHeader) ? tokenHeader[0] : tokenHeader;
  if (!token || typeof token !== 'string' || token.trim().length < 10) {
    throw new WorkspaceHttpError(
      401,
      'TOKEN_EXPIRED',
      'Token akses Google Drive & Sheets belum tersedia atau sudah berakhir. Silakan hubungkan ulang akun Google.'
    );
  }
  return token.trim();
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
    throw new WorkspaceHttpError(
      401,
      'TOKEN_EXPIRED',
      'Sesi otorisasi Google Drive & Sheets telah berakhir. Silakan hubungkan ulang akun Google Anda.'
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
    throw new WorkspaceHttpError(res.status >= 400 && res.status < 600 ? res.status : 500, 'GOOGLE_API_ERROR', msg);
  }
  if (res.status === 204) {
    return {} as T;
  }
  return (await res.json()) as T;
}

function escapeDriveQueryValue(val: string): string {
  return val.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
}

interface DriveFileMeta {
  id: string;
  name: string;
  mimeType: string;
  size?: string;
  modifiedTime?: string;
  webViewLink?: string;
  iconLink?: string;
}

async function findOrCreateFolder(
  accessToken: string,
  name: string,
  parentId?: string
): Promise<DriveFileMeta> {
  const parentClause = parentId ? ` and '${escapeDriveQueryValue(parentId)}' in parents` : '';
  const q = `name = '${escapeDriveQueryValue(
    name
  )}' and mimeType = 'application/vnd.google-apps.folder' and trashed = false${parentClause}`;
  const searchUrl = `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(
    q
  )}&fields=files(id,name,mimeType,webViewLink,modifiedTime)&pageSize=5`;

  const found = await googleFetchJson<{ files?: DriveFileMeta[] }>(searchUrl, accessToken);
  if (found.files && found.files.length > 0) {
    return found.files[0];
  }

  return googleFetchJson<DriveFileMeta>(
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

    // Re-fetch sheetIds including any newly created sheets, then remove empty default Sheet1 if present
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

async function uploadMultipartToDrive(params: {
  accessToken: string;
  folderId: string;
  fileName: string;
  mimeType: string;
  buffer: Buffer;
}): Promise<DriveFileMeta> {
  const boundary = `rumah_aksara_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const metadataPart = JSON.stringify({
    name: params.fileName,
    parents: [params.folderId],
  });

  const prefix = Buffer.from(
    `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${metadataPart}\r\n` +
      `--${boundary}\r\nContent-Type: ${params.mimeType}\r\n\r\n`,
    'utf8'
  );
  const suffix = Buffer.from(`\r\n--${boundary}--`, 'utf8');
  const multipartBody = Buffer.concat([prefix, params.buffer, suffix]);

  const res = await fetch(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,mimeType,size,modifiedTime,webViewLink,iconLink',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${params.accessToken}`,
        'Content-Type': `multipart/related; boundary=${boundary}`,
        'Content-Length': String(multipartBody.length),
      },
      body: multipartBody,
    }
  );

  if (res.status === 401) {
    throw new WorkspaceHttpError(
      401,
      'TOKEN_EXPIRED',
      'Token Google Drive telah berakhir. Hubungkan ulang akun Google Anda.'
    );
  }
  if (!res.ok) {
    const errText = await res.text();
    throw new WorkspaceHttpError(
      res.status >= 400 && res.status < 600 ? res.status : 500,
      'DRIVE_UPLOAD_FAILED',
      errText.slice(0, 300) || 'Gagal mengunggah berkas ke Google Drive.'
    );
  }
  return (await res.json()) as DriveFileMeta;
}

function handleWorkspaceError(res: Response, error: unknown) {
  if (error instanceof WorkspaceHttpError) {
    return res.status(error.status).json({
      code: error.code,
      error: error.message,
      ...(error.details ? { details: error.details } : {}),
    });
  }
  console.error('Workspace API error:', error);
  const msg = error instanceof Error ? error.message : 'Terjadi kesalahan pada layanan Workspace.';
  return res.status(500).json({ code: 'INTERNAL_ERROR', error: msg });
}

const workspaceRouter = express.Router();
workspaceRouter.use(requireVerifiedAdmin);

workspaceRouter.get('/status', async (req, res) => {
  try {
    const accessToken = getGoogleAccessToken(req);
    const about = await googleFetchJson<{
      user?: { displayName?: string; emailAddress?: string };
    }>(
      'https://www.googleapis.com/drive/v3/about?fields=user(displayName,emailAddress)',
      accessToken
    );
    return res.json({
      connected: true,
      displayName: about.user?.displayName || res.locals.adminUser?.email || 'Admin',
      email: about.user?.emailAddress || res.locals.adminUser?.email || '',
    });
  } catch (error) {
    return handleWorkspaceError(res, error);
  }
});

workspaceRouter.post('/init', async (req, res) => {
  try {
    const accessToken = getGoogleAccessToken(req);
    const about = await googleFetchJson<{ user?: { emailAddress?: string } }>(
      'https://www.googleapis.com/drive/v3/about?fields=user(emailAddress)',
      accessToken
    );

    const rootFolder = await findOrCreateFolder(accessToken, WORKSPACE_ROOT_NAME);
    const subfolderMap: Record<string, DriveFileMeta> = {};
    for (const key of WORKSPACE_SUBFOLDER_KEYS) {
      subfolderMap[key] = await findOrCreateFolder(accessToken, key, rootFolder.id);
    }

    const direktoriAnggotaFolder = await findOrCreateFolder(
      accessToken,
      'DIREKTORI ANGGOTA',
      rootFolder.id
    );
    const direktoriSubMap: Record<string, DriveFileMeta> = {};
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

    const existingSheets = await googleFetchJson<{ files?: DriveFileMeta[] }>(
      `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(
        sheetQuery
      )}&fields=files(id,name,mimeType,webViewLink,modifiedTime,parents)&pageSize=10`,
      accessToken
    );

    let masterSheet: DriveFileMeta;
    const sheetInDbFolder = existingSheets.files?.find(
      (f) => Array.isArray((f as DriveFileMeta & { parents?: string[] }).parents) &&
        (f as DriveFileMeta & { parents?: string[] }).parents!.includes(dbFolder.id)
    );
    if (sheetInDbFolder) {
      masterSheet = sheetInDbFolder;
    } else if (existingSheets.files && existingSheets.files.length > 0) {
      masterSheet = existingSheets.files[0];
    } else {
      masterSheet = await googleFetchJson<DriveFileMeta>(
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

    return res.json({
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
      connectedEmail: about.user?.emailAddress || res.locals.adminUser?.email || '',
    });
  } catch (error) {
    return handleWorkspaceError(res, error);
  }
});

function classifyTargetCategory(
  folderName: string,
  fileName: string,
  mimeType: string
): 'FOTO_PROFIL_ANGGOTA' | 'FORMULIR_RESMI' | 'DOKUMEN_ANGGOTA' | 'BACKUP_DATABASE' | 'ARSIP_DATA' {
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

workspaceRouter.post('/inspect-source', async (req, res) => {
  try {
    const accessToken = getGoogleAccessToken(req);
    const requestedRootId =
      typeof req.body?.rootFolderId === 'string' ? req.body.rootFolderId.trim() : '';

    const about = await googleFetchJson<{
      user?: { displayName?: string; emailAddress?: string };
    }>(
      'https://www.googleapis.com/drive/v3/about?fields=user(displayName,emailAddress)',
      accessToken
    );

    let rootFolder: DriveFileMeta | null = null;
    if (requestedRootId && isValidDriveId(requestedRootId)) {
      try {
        rootFolder = await googleFetchJson<DriveFileMeta>(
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
      const found = await googleFetchJson<{ files?: DriveFileMeta[] }>(
        `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(
          q
        )}&fields=files(id,name,mimeType,webViewLink)&pageSize=5`,
        accessToken
      );
      rootFolder = found.files?.[0] || null;
    }

    if (!rootFolder) {
      return res.json({
        connectedEmail: about.user?.emailAddress || res.locals.adminUser?.email || '',
        displayName: about.user?.displayName || 'Pengurus',
        rootFolderFound: false,
        rootFolderId: '',
        rootFolderName: WORKSPACE_ROOT_NAME,
        rootFolderUrl: '',
        folderCount: 0,
        fileCount: 0,
        subfolders: [],
        files: [],
      });
    }

    const listChildren = async (parentId: string) => {
      const q = `'${escapeDriveQueryValue(parentId)}' in parents and trashed = false`;
      const resp = await googleFetchJson<{ files?: DriveFileMeta[] }>(
        `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(
          q
        )}&fields=files(id,name,mimeType,size,modifiedTime,webViewLink)&pageSize=100`,
        accessToken
      );
      return resp.files ?? [];
    };

    const collectedFiles: Array<{
      id: string;
      name: string;
      mimeType: string;
      size?: string;
      modifiedTime?: string;
      webViewLink?: string;
      parentFolderName: string;
      targetCategory: ReturnType<typeof classifyTargetCategory>;
    }> = [];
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
                nestedCount++;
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
            directCount++;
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

    return res.json({
      connectedEmail: about.user?.emailAddress || res.locals.adminUser?.email || '',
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
    });
  } catch (error) {
    return handleWorkspaceError(res, error);
  }
});

workspaceRouter.post('/export-file-content', async (req, res) => {
  try {
    const accessToken = getGoogleAccessToken(req);
    const fileId = typeof req.body?.fileId === 'string' ? req.body.fileId.trim() : '';
    if (!isValidDriveId(fileId)) {
      throw new WorkspaceHttpError(400, 'INVALID_FILE_ID', 'ID berkas Drive tidak valid.');
    }

    const meta = await googleFetchJson<DriveFileMeta>(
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
      throw new WorkspaceHttpError(
        401,
        'TOKEN_EXPIRED',
        'Sesi Google Drive telah berakhir saat mengunduh berkas.'
      );
    }
    if (!fileRes.ok) {
      throw new WorkspaceHttpError(
        fileRes.status,
        'EXPORT_FAILED',
        `Gagal mengekspor berkas "${meta.name}" dari Drive sumber.`
      );
    }

    const arrayBuf = await fileRes.arrayBuffer();
    const buffer = Buffer.from(arrayBuf);
    if (buffer.length > 8 * 1024 * 1024) {
      throw new WorkspaceHttpError(
        400,
        'FILE_TOO_LARGE',
        `Berkas "${meta.name}" melebihi batas transfer 8 MB.`
      );
    }

    return res.json({
      fileId: meta.id,
      fileName: outputName,
      mimeType: outputMime,
      size: buffer.length,
      base64Content: buffer.toString('base64'),
    });
  } catch (error) {
    return handleWorkspaceError(res, error);
  }
});

workspaceRouter.post('/upload-member-photo', async (req, res) => {
  try {
    const accessToken = getGoogleAccessToken(req);
    const { folderId, memberId, memberName, dataUrl } = (req.body || {}) as {
      folderId?: string;
      memberId?: string;
      memberName?: string;
      dataUrl?: string;
    };

    if (!folderId || !isValidDriveId(folderId.trim())) {
      throw new WorkspaceHttpError(
        400,
        'INVALID_FOLDER_ID',
        'Folder FOTO PROFIL ANGGOTA belum diinisialisasi.'
      );
    }
    const cleanMemberId = typeof memberId === 'string' ? memberId.replace(/[^a-zA-Z0-9_-]/g, '') : '';
    if (!cleanMemberId) {
      throw new WorkspaceHttpError(400, 'INVALID_MEMBER_ID', 'ID anggota tidak valid.');
    }
    if (!dataUrl || typeof dataUrl !== 'string') {
      throw new WorkspaceHttpError(400, 'INVALID_PHOTO', 'Data foto profil kosong.');
    }

    const match = dataUrl.match(/^data:(image\/(?:webp|jpeg|png));base64,([A-Za-z0-9+/=]+)$/);
    if (!match) {
      throw new WorkspaceHttpError(
        400,
        'UNSUPPORTED_PHOTO_FORMAT',
        'Format foto harus WEBP, JPEG, atau PNG.'
      );
    }
    const mimeType = match[1];
    const ext = mimeType === 'image/png' ? 'png' : mimeType === 'image/jpeg' ? 'jpg' : 'webp';
    const buffer = Buffer.from(match[2], 'base64');
    if (buffer.length === 0 || buffer.length > 2 * 1024 * 1024) {
      throw new WorkspaceHttpError(400, 'PHOTO_TOO_LARGE', 'Ukuran foto hasil crop maksimal 2 MB.');
    }

    const slug = String(memberName || cleanMemberId)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 48);
    const fileName = `${cleanMemberId}_${slug || 'foto'}.${ext}`;

    const uploaded = await uploadMultipartToDrive({
      accessToken,
      folderId: folderId.trim(),
      fileName,
      mimeType,
      buffer,
    });

    await googleFetchJson(
      `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(uploaded.id)}/permissions`,
      accessToken,
      {
        method: 'POST',
        body: JSON.stringify({ role: 'reader', type: 'anyone' }),
      }
    );

    return res.json({ file: uploaded });
  } catch (error) {
    return handleWorkspaceError(res, error);
  }
});

workspaceRouter.get('/files', async (req, res) => {
  try {
    const accessToken = getGoogleAccessToken(req);
    const folderId = typeof req.query.folderId === 'string' ? req.query.folderId.trim() : '';
    if (!isValidDriveId(folderId)) {
      throw new WorkspaceHttpError(400, 'INVALID_FOLDER_ID', 'ID folder Google Drive tidak valid.');
    }

    const q = `'${escapeDriveQueryValue(folderId)}' in parents and trashed = false`;
    const url = `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(
      q
    )}&fields=files(id,name,mimeType,size,modifiedTime,webViewLink,iconLink)&orderBy=modifiedTime desc&pageSize=100`;

    const result = await googleFetchJson<{ files?: DriveFileMeta[] }>(url, accessToken);
    return res.json({ files: result.files ?? [] });
  } catch (error) {
    return handleWorkspaceError(res, error);
  }
});

interface SyncPayloadBody {
  spreadsheetId?: string;
  lastSyncedAt?: string;
  forceOverwrite?: boolean;
  payload?: {
    members?: Array<Record<string, unknown>>;
    officers?: Array<Record<string, unknown>>;
    schools?: Array<Record<string, unknown>>;
    activities?: Array<Record<string, unknown>>;
    programs?: Array<Record<string, unknown>>;
    publications?: Array<Record<string, unknown>>;
    settings?: Record<string, unknown>;
  };
}

function cell(v: unknown): string {
  if (v === null || v === undefined) return '';
  return String(v);
}

workspaceRouter.post('/sync', async (req, res) => {
  try {
    const accessToken = getGoogleAccessToken(req);
    const body = (req.body || {}) as SyncPayloadBody;
    const spreadsheetId = (body.spreadsheetId || '').trim();
    if (!isValidDriveId(spreadsheetId)) {
      throw new WorkspaceHttpError(
        400,
        'INVALID_SPREADSHEET_ID',
        'ID Master Spreadsheet belum dikonfigurasi. Jalankan inisialisasi folder terlebih dahulu.'
      );
    }

    const fileMeta = await googleFetchJson<DriveFileMeta>(
      `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(
        spreadsheetId
      )}?fields=id,name,modifiedTime,webViewLink`,
      accessToken
    );

    const driveModifiedTime = fileMeta.modifiedTime || '';
    const lastSyncedAt = (body.lastSyncedAt || '').trim();
    if (!body.forceOverwrite && lastSyncedAt && driveModifiedTime) {
      const driveMs = Date.parse(driveModifiedTime);
      const lastMs = Date.parse(lastSyncedAt);
      if (Number.isFinite(driveMs) && Number.isFinite(lastMs) && driveMs > lastMs + 8000) {
        return res.status(409).json({
          code: 'SYNC_CONFLICT',
          error:
            'Terdeteksi perubahan langsung pada Google Sheets setelah sinkronisasi terakhir.',
          details: {
            driveModifiedTime,
            lastSyncedAt,
            spreadsheetUrl:
              fileMeta.webViewLink ||
              `https://docs.google.com/spreadsheets/d/${spreadsheetId}/edit`,
          },
        });
      }
    }

    const sheetIdMap = await ensureMasterSheetTabs(accessToken, spreadsheetId);
    const payload = body.payload || {};
    const members = Array.isArray(payload.members) ? payload.members : [];
    const officers = Array.isArray(payload.officers) ? payload.officers : [];
    const schools = Array.isArray(payload.schools) ? payload.schools : [];
    const activities = Array.isArray(payload.activities) ? payload.activities : [];
    const programs = Array.isArray(payload.programs) ? payload.programs : [];
    const publications = Array.isArray(payload.publications) ? payload.publications : [];
    const settings = payload.settings || {};

    const syncTimestamp = new Date().toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' });
    const adminEmail = String(res.locals.adminUser?.email || 'admin');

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
      ['Pengurus Penyinkron', adminEmail],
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

    // 1. Clear existing ranges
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

    // 2. Write fresh structured rows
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

    // 3. Format headers (Navy fill + Ivory bold text + freeze row 1)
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

    const updatedMeta = await googleFetchJson<DriveFileMeta>(
      `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(
        spreadsheetId
      )}?fields=id,name,modifiedTime,webViewLink`,
      accessToken
    );

    return res.json({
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
    });
  } catch (error) {
    return handleWorkspaceError(res, error);
  }
});

workspaceRouter.post('/upload', async (req, res) => {
  try {
    const accessToken = getGoogleAccessToken(req);
    const { folderId, fileName, mimeType, base64Content, visibility } = (req.body || {}) as {
      folderId?: string;
      fileName?: string;
      mimeType?: string;
      base64Content?: string;
      visibility?: string;
    };

    if (!folderId || !isValidDriveId(folderId.trim())) {
      throw new WorkspaceHttpError(400, 'INVALID_FOLDER_ID', 'Folder tujuan Drive tidak valid.');
    }
    const cleanName = typeof fileName === 'string' ? fileName.trim().slice(0, 200) : '';
    if (!cleanName) {
      throw new WorkspaceHttpError(400, 'INVALID_FILE_NAME', 'Nama berkas wajib diisi.');
    }
    if (!base64Content || typeof base64Content !== 'string') {
      throw new WorkspaceHttpError(400, 'EMPTY_FILE', 'Konten berkas tidak boleh kosong.');
    }

    const pureBase64 = base64Content.includes(',') ? base64Content.split(',')[1] : base64Content;
    const buffer = Buffer.from(pureBase64, 'base64');
    if (buffer.length === 0 || buffer.length > 8 * 1024 * 1024) {
      throw new WorkspaceHttpError(
        400,
        'FILE_TOO_LARGE',
        'Ukuran berkas harus antara 1 byte hingga 8 MB.'
      );
    }

    const uploaded = await uploadMultipartToDrive({
      accessToken,
      folderId: folderId.trim(),
      fileName: cleanName,
      mimeType: (typeof mimeType === 'string' && mimeType.trim()) || 'application/octet-stream',
      buffer,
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

    return res.json({ file: uploaded });
  } catch (error) {
    return handleWorkspaceError(res, error);
  }
});

workspaceRouter.delete('/files/:fileId', async (req, res) => {
  try {
    const accessToken = getGoogleAccessToken(req);
    const fileId = (req.params.fileId || '').trim();
    if (!isValidDriveId(fileId)) {
      throw new WorkspaceHttpError(400, 'INVALID_FILE_ID', 'ID berkas Drive tidak valid.');
    }
    await googleFetchJson(
      `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}`,
      accessToken,
      { method: 'DELETE' }
    );
    return res.json({ deleted: true, fileId });
  } catch (error) {
    return handleWorkspaceError(res, error);
  }
});

workspaceRouter.post('/backup', async (req, res) => {
  try {
    const accessToken = getGoogleAccessToken(req);
    const { folderId, fileName, snapshot } = (req.body || {}) as {
      folderId?: string;
      fileName?: string;
      snapshot?: Record<string, unknown>;
    };

    if (!folderId || !isValidDriveId(folderId.trim())) {
      throw new WorkspaceHttpError(400, 'INVALID_FOLDER_ID', 'Folder 08_ARSIP tidak valid.');
    }
    if (!snapshot || typeof snapshot !== 'object') {
      throw new WorkspaceHttpError(400, 'INVALID_SNAPSHOT', 'Data cadangan tidak valid.');
    }

    const cleanName =
      (typeof fileName === 'string' && fileName.trim().slice(0, 180)) ||
      `rumah-aksara-backup-${new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-')}.json`;

    const buffer = Buffer.from(JSON.stringify(snapshot, null, 2), 'utf8');
    const uploaded = await uploadMultipartToDrive({
      accessToken,
      folderId: folderId.trim(),
      fileName: cleanName,
      mimeType: 'application/json',
      buffer,
    });

    return res.json({ file: uploaded });
  } catch (error) {
    return handleWorkspaceError(res, error);
  }
});

workspaceRouter.get('/backup/:fileId', async (req, res) => {
  try {
    const accessToken = getGoogleAccessToken(req);
    const fileId = (req.params.fileId || '').trim();
    if (!isValidDriveId(fileId)) {
      throw new WorkspaceHttpError(400, 'INVALID_FILE_ID', 'ID file cadangan tidak valid.');
    }

    const downloadRes = await fetch(
      `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?alt=media`,
      {
        headers: { Authorization: `Bearer ${accessToken}` },
      }
    );

    if (downloadRes.status === 401) {
      throw new WorkspaceHttpError(
        401,
        'TOKEN_EXPIRED',
        'Sesi Google Drive telah berakhir. Hubungkan ulang akun Google Anda.'
      );
    }
    if (!downloadRes.ok) {
      throw new WorkspaceHttpError(
        downloadRes.status,
        'BACKUP_DOWNLOAD_FAILED',
        'Gagal mengunduh file cadangan dari Google Drive.'
      );
    }

    const parsed = (await downloadRes.json()) as Record<string, unknown>;
    if (
      !parsed ||
      !Array.isArray(parsed.members) ||
      !Array.isArray(parsed.schools) ||
      !Array.isArray(parsed.contentItems)
    ) {
      throw new WorkspaceHttpError(
        400,
        'INVALID_BACKUP_SCHEMA',
        'Format berkas cadangan JSON tidak sesuai skema portal Rumah Aksara.'
      );
    }

    return res.json({ snapshot: parsed });
  } catch (error) {
    return handleWorkspaceError(res, error);
  }
});

app.use('/api/admin/workspace', workspaceRouter);

// Unified Supabase + Server Google Drive OAuth & Document Proxy Routes (Parity with /api/*.ts on Vercel)
app.get('/api/dokumen/unduh', (req, res) => void handleDocumentDownloadProxy(req, res));
app.all('/api/drive/oauth-start', (req, res) => void handleDriveOAuthStart(req, res));
app.get(['/api/drive/oauth-callback', '/api/drive/oauth-callback/'], (req, res) =>
  void handleDriveOAuthCallback(req, res)
);
app.get('/api/drive/status', (req, res) => void handleDriveServerStatus(req, res));
app.post('/api/drive/upload', (req, res) => void handleDriveServerUpload(req, res));
app.all('/api/drive/manage', (req, res) => void handleDriveServerManage(req, res));

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Rumah Aksara server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
