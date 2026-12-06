import fs from 'node:fs';
import path from 'node:path';
import { GoogleGenAI } from '@google/genai';
import { verifyStaffBearerToken } from './authGuard.ts';
import {
  buildGoogleDriveConsentUrl,
  downloadDriveMediaBuffer,
  exchangeCodeAndStoreDriveVault,
  getGoogleOAuthServerConfig,
  getServerDriveAccessToken,
  isValidDriveId,
  replaceDriveFileMedia,
  setDriveFilePublicVisibility,
  trashOrDeleteDriveFile,
  uploadFileToServerDrive,
  verifyOAuthState,
} from './googleDriveServer.ts';
import {
  getQueryParam,
  readJsonBody,
  resolveAppBaseUrl,
  sendBuffer,
  sendHtml,
  sendJson,
  type ApiRequest,
  type ApiResponse,
} from './httpTypes.ts';
import {
  buildDraftFormulirDocxBuffer,
  buildTemplateAnggotaXlsxBuffer,
  OFFICIAL_SECRETARIAT_ADDRESS,
  OFFICIAL_SECRETARIAT_MAPS_URL,
} from './officialDocsGenerator.ts';
import { getSupabaseAdmin, getSupabaseConfigStatus } from './supabaseAdmin.ts';

function sanitizeDownloadFilename(name: string): string {
  return (name || 'dokumen-rumah-aksara').replace(/["\r\n\\/]/g, '_').slice(0, 180);
}

export async function handleSecretariatGet(_req: ApiRequest, res: ApiResponse) {
  return sendJson(res, 200, {
    organizationName: 'MGMP Bahasa Indonesia SMA Kota Tangerang Selatan',
    secretariatTitle: 'Sekretariat MGMP Bahasa Indonesia SMA Kota Tangerang Selatan',
    secretariatAddress: OFFICIAL_SECRETARIAT_ADDRESS,
    secretariatMapsUrl: OFFICIAL_SECRETARIAT_MAPS_URL,
  });
}

export async function handleDraftFormulirDocx(_req: ApiRequest, res: ApiResponse) {
  try {
    const buffer = await buildDraftFormulirDocxBuffer();
    return sendBuffer(
      res,
      200,
      buffer,
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'attachment; filename="Draft_Formulir_MGMP_Tangsel.docx"'
    );
  } catch (err) {
    console.error('DOCX generation error:', err);
    return sendJson(res, 500, { error: 'Gagal membuat file DOCX formulir.' });
  }
}

export async function handleTemplateAnggotaXlsx(_req: ApiRequest, res: ApiResponse) {
  try {
    const buffer = buildTemplateAnggotaXlsxBuffer();
    return sendBuffer(
      res,
      200,
      buffer,
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'attachment; filename="Template_Daftar_Anggota_MGMP_4_Kolom.xlsx"'
    );
  } catch (err) {
    console.error('XLSX generation error:', err);
    return sendJson(res, 500, { error: 'Gagal membuat template Excel.' });
  }
}

export async function handleSearchGrounding(req: ApiRequest, res: ApiResponse) {
  if (req.method !== 'POST') {
    return sendJson(res, 405, { error: 'Metode tidak diizinkan.' });
  }
  try {
    const body = await readJsonBody<{ query?: unknown; topic?: unknown }>(req);
    const rawQuery = typeof body?.query === 'string' ? body.query.trim() : '';
    const topic = typeof body?.topic === 'string' ? body.topic.trim() : 'umum';

    if (!rawQuery || rawQuery.length < 3 || rawQuery.length > 300) {
      return sendJson(res, 400, {
        error: 'Masukkan kata kunci pencarian antara 3 hingga 300 karakter.',
      });
    }

    const apiKey = (process.env.GEMINI_API_KEY || '').trim();
    if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
      return sendJson(res, 503, {
        error: 'Layanan pencarian referensi web belum dikonfigurasi pada server.',
      });
    }

    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });

    const prompt = `Konteks: Portal MGMP Bahasa Indonesia SMA Kota Tangerang Selatan (Provinsi Banten). Topik: ${topic}.
Pertanyaan pengguna: ${rawQuery}

Berikan ringkasan informasi yang akurat, faktual, dan berbahasa Indonesia baku berdasarkan hasil pencarian web resmi terkini (seperti Kemendikbudristek, Badan Bahasa, Dinas Pendidikan dan Kebudayaan Provinsi Banten, atau sumber resmi terkait). Jangan mengarang data anggota atau jadwal internal MGMP yang tidak ada di sumber.`;

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: { tools: [{ googleSearch: {} }] },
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

    return sendJson(res, 200, {
      answer: response.text || 'Tidak ditemukan ringkasan hasil pencarian.',
      sources: uniqueSources,
    });
  } catch (error: unknown) {
    console.error('Search grounding error:', error);
    return sendJson(res, 500, {
      error: error instanceof Error ? error.message : 'Gagal mengambil referensi pencarian.',
    });
  }
}

export async function handleDocumentDownloadProxy(req: ApiRequest, res: ApiResponse) {
  if (req.method !== 'GET') {
    return sendJson(res, 405, { error: 'Metode tidak diizinkan.' });
  }

  try {
    const docId = getQueryParam(req, 'id').trim();
    const directDriveId = getQueryParam(req, 'driveFileId').trim();
    const baseUrl = resolveAppBaseUrl(req);
    const supa = getSupabaseAdmin();

    if (docId) {
      if (!supa) {
        return sendJson(res, 503, {
          error: 'Endpoint proxy Supabase belum aktif karena SUPABASE_URL belum dikonfigurasi.',
        });
      }

      const { data: docRow, error } = await supa
        .from('dokumen')
        .select('*')
        .eq('id', docId)
        .maybeSingle();

      if (error || !docRow) {
        return sendJson(res, 404, { error: 'Dokumen tidak ditemukan.' });
      }

      // Enforce visibility separation
      if (docRow.visibilitas === 'internal') {
        const actor = await verifyStaffBearerToken(req);
        if (!actor) {
          return sendJson(res, 403, {
            error: 'Dokumen internal hanya dapat diunduh oleh pengurus MGMP terotorisasi.',
          });
        }
      }

      // Increment download counter non-blocking
      void supa
        .from('dokumen')
        .update({ jumlah_unduhan: Number(docRow.jumlah_unduhan || 0) + 1 })
        .eq('id', docId);

      if (docRow.storage_url === '/api/official-documents/draft-formulir-docx') {
        const buf = await buildDraftFormulirDocxBuffer();
        return sendBuffer(
          res,
          200,
          buf,
          'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
          'attachment; filename="Draft_Formulir_MGMP_Tangsel.docx"'
        );
      }

      if (docRow.storage_url === '/api/official-documents/template-anggota-xlsx') {
        const buf = buildTemplateAnggotaXlsxBuffer();
        return sendBuffer(
          res,
          200,
          buf,
          'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
          'attachment; filename="Template_Daftar_Anggota_MGMP_4_Kolom.xlsx"'
        );
      }

      if (docRow.sumber_penyimpanan === 'repo_statis' && typeof docRow.storage_url === 'string') {
        const cleanRel = docRow.storage_url.replace(/^\/+/, '');
        const publicBase = path.resolve(process.cwd(), 'public');
        const resolved = path.resolve(publicBase, cleanRel);
        if (!resolved.startsWith(publicBase + path.sep) || !fs.existsSync(resolved)) {
          return sendJson(res, 404, { error: 'Berkas statis tidak ditemukan di server.' });
        }
        const buf = fs.readFileSync(resolved);
        return sendBuffer(
          res,
          200,
          buf,
          docRow.mime_type || 'application/pdf',
          `attachment; filename="${sanitizeDownloadFilename(path.basename(resolved))}"`
        );
      }

      if (docRow.drive_file_id && isValidDriveId(docRow.drive_file_id)) {
        const driveAuth = await getServerDriveAccessToken(baseUrl);
        const downloaded = await downloadDriveMediaBuffer(
          driveAuth.accessToken,
          docRow.drive_file_id,
          docRow.mime_type || ''
        );
        return sendBuffer(
          res,
          200,
          downloaded.buffer,
          downloaded.contentType,
          `attachment; filename="${sanitizeDownloadFilename(downloaded.fileName)}"`
        );
      }

      return sendJson(res, 400, { error: 'Sumber unduhan dokumen tidak valid.' });
    }

    // Direct Drive file download requires staff auth OR verified public document record
    if (directDriveId && isValidDriveId(directDriveId)) {
      const actor = await verifyStaffBearerToken(req);
      let isAllowedPublic = false;
      if (!actor && supa) {
        const { data: pubDoc } = await supa
          .from('dokumen')
          .select('id')
          .eq('drive_file_id', directDriveId)
          .eq('visibilitas', 'publik')
          .maybeSingle();
        isAllowedPublic = Boolean(pubDoc);
      }
      if (!actor && !isAllowedPublic) {
        return sendJson(res, 403, { error: 'Akses unduhan berkas Drive ditolak.' });
      }
      const driveAuth = await getServerDriveAccessToken(baseUrl);
      const downloaded = await downloadDriveMediaBuffer(driveAuth.accessToken, directDriveId);
      return sendBuffer(
        res,
        200,
        downloaded.buffer,
        downloaded.contentType,
        `attachment; filename="${sanitizeDownloadFilename(downloaded.fileName)}"`
      );
    }

    return sendJson(res, 400, { error: 'Parameter id dokumen diperlukan.' });
  } catch (err) {
    console.error('Document proxy download error:', err);
    return sendJson(res, 500, {
      error: err instanceof Error ? err.message : 'Gagal mengunduh dokumen.',
    });
  }
}

export async function handleDriveOAuthStart(req: ApiRequest, res: ApiResponse) {
  if (req.method !== 'GET' && req.method !== 'POST') {
    return sendJson(res, 405, { error: 'Metode tidak diizinkan.' });
  }
  const actor = await verifyStaffBearerToken(req);
  if (!actor || (actor.role !== 'admin' && actor.role !== 'ketua')) {
    return sendJson(res, 403, {
      error: 'Hanya Ketua atau Admin MGMP terotorisasi yang dapat menghubungkan Google Drive server.',
    });
  }

  try {
    const baseUrl = resolveAppBaseUrl(req);
    const url = buildGoogleDriveConsentUrl(baseUrl, actor.email);
    return sendJson(res, 200, { url });
  } catch (err) {
    return sendJson(res, 400, {
      error: err instanceof Error ? err.message : 'Konfigurasi Google OAuth server belum siap.',
    });
  }
}

export async function handleDriveOAuthCallback(req: ApiRequest, res: ApiResponse) {
  const code = getQueryParam(req, 'code').trim();
  const state = getQueryParam(req, 'state').trim();
  const oauthError = getQueryParam(req, 'error').trim();

  if (oauthError) {
    return sendHtml(
      res,
      400,
      `<html><body><script>window.opener&&window.opener.postMessage({type:'DRIVE_OAUTH_ERROR',error:${JSON.stringify(
        oauthError
      )}},'*');window.close();</script><p>Otorisasi dibatalkan: ${oauthError.replace(/</g, '&lt;')}</p></body></html>`
    );
  }

  const verifiedState = verifyOAuthState(state);
  if (!code || !verifiedState) {
    return sendHtml(
      res,
      400,
      '<html><body><p>Parameter OAuth tidak valid atau sesi kedaluwarsa. Tutup jendela ini dan coba lagi.</p></body></html>'
    );
  }

  try {
    const baseUrl = resolveAppBaseUrl(req);
    const result = await exchangeCodeAndStoreDriveVault(code, baseUrl, verifiedState.email);
    return sendHtml(
      res,
      200,
      `<html>
        <body style="font-family:sans-serif;padding:24px;color:#172B46;">
          <h3>Google Drive Terhubung</h3>
          <p>Akun <strong>${result.ownerEmail.replace(/</g, '&lt;')}</strong> berhasil terhubung ke server Rumah Aksara.</p>
          <script>
            if (window.opener) {
              window.opener.postMessage({ type: 'DRIVE_OAUTH_SUCCESS', ownerEmail: ${JSON.stringify(
                result.ownerEmail
              )} }, '*');
              window.close();
            }
          </script>
        </body>
      </html>`
    );
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Gagal menyimpan token Drive.';
    return sendHtml(
      res,
      500,
      `<html><body><script>window.opener&&window.opener.postMessage({type:'DRIVE_OAUTH_ERROR',error:${JSON.stringify(
        msg
      )}},'*');</script><p>${msg.replace(/</g, '&lt;')}</p></body></html>`
    );
  }
}

export async function handleDriveServerStatus(req: ApiRequest, res: ApiResponse) {
  if (req.method !== 'GET') {
    return sendJson(res, 405, { error: 'Metode tidak diizinkan.' });
  }
  const actor = await verifyStaffBearerToken(req);
  if (!actor) {
    return sendJson(res, 403, { error: 'Hanya pengurus terotorisasi yang dapat melihat status server Drive.' });
  }

  const baseUrl = resolveAppBaseUrl(req);
  const supaCfg = getSupabaseConfigStatus();
  const oauthCfg = getGoogleOAuthServerConfig(baseUrl);

  if (!supaCfg.configured) {
    return sendJson(res, 200, {
      supabaseConfigured: false,
      oauthConfigured: oauthCfg.configured,
      driveConnected: false,
      ownerEmail: '',
      redirectUri: oauthCfg.redirectUri,
      quota: null,
    });
  }

  const supa = getSupabaseAdmin()!;
  const { data: vault } = await supa
    .from('pengaturan_drive_server')
    .select(
      'drive_owner_email, root_folder_id, folder_publik_id, folder_internal_id, terakhir_terhubung_pada'
    )
    .eq('id', 'main')
    .maybeSingle();

  let quota: { limit?: string; usage?: string } | null = null;
  let driveHealthy = false;

  if (vault?.drive_owner_email && oauthCfg.configured) {
    try {
      const authInfo = await getServerDriveAccessToken(baseUrl);
      const aboutRes = await fetch(
        'https://www.googleapis.com/drive/v3/about?fields=storageQuota,user(emailAddress)',
        { headers: { Authorization: `Bearer ${authInfo.accessToken}` } }
      );
      if (aboutRes.ok) {
        const aboutData = (await aboutRes.json()) as {
          storageQuota?: { limit?: string; usage?: string };
        };
        quota = aboutData.storageQuota || null;
        driveHealthy = true;
      }
    } catch {
      driveHealthy = false;
    }
  }

  return sendJson(res, 200, {
    supabaseConfigured: true,
    oauthConfigured: oauthCfg.configured,
    driveConnected: Boolean(vault?.drive_owner_email),
    driveHealthy,
    ownerEmail: vault?.drive_owner_email || '',
    rootFolderId: vault?.root_folder_id || '',
    folderPublikId: vault?.folder_publik_id || '',
    folderInternalId: vault?.folder_internal_id || '',
    lastConnectedAt: vault?.terakhir_terhubung_pada || null,
    redirectUri: oauthCfg.redirectUri,
    quota,
  });
}

export async function handleDriveServerUpload(req: ApiRequest, res: ApiResponse) {
  if (req.method !== 'POST') {
    return sendJson(res, 405, { error: 'Metode tidak diizinkan.' });
  }
  const actor = await verifyStaffBearerToken(req);
  if (!actor) {
    return sendJson(res, 403, { error: 'Hanya pengurus terotorisasi yang dapat mengunggah dokumen.' });
  }

  try {
    const body = await readJsonBody<{
      judulDokumen?: string;
      kategori?: string;
      deskripsi?: string;
      visibilitas?: 'publik' | 'internal';
      fileName?: string;
      mimeType?: string;
      base64Content?: string;
    }>(req);

    const fileName = (body.fileName || '').trim();
    const judulDokumen = (body.judulDokumen || fileName).trim();
    const visibilitas = body.visibilitas === 'internal' ? 'internal' : 'publik';
    const kategori = (body.kategori || 'Administrasi organisasi').trim();
    const deskripsi = (body.deskripsi || '').trim();
    const mimeType = (body.mimeType || 'application/octet-stream').trim();
    const base64Raw = (body.base64Content || '').replace(/^data:[^;]+;base64,/, '');

    if (!fileName || !base64Raw) {
      return sendJson(res, 400, { error: 'Berkas dan nama berkas wajib diisi.' });
    }

    const buffer = Buffer.from(base64Raw, 'base64');
    if (buffer.length > 4 * 1024 * 1024) {
      return sendJson(res, 413, {
        error: 'Ukuran berkas melebihi batas unggah server 4 MB.',
      });
    }

    const supa = getSupabaseAdmin();
    if (!supa) {
      return sendJson(res, 503, { error: 'Supabase server belum dikonfigurasi.' });
    }

    const baseUrl = resolveAppBaseUrl(req);
    const driveAuth = await getServerDriveAccessToken(baseUrl);
    const targetFolderId =
      visibilitas === 'internal' ? driveAuth.folders.internalId : driveAuth.folders.publikId;

    const uploaded = await uploadFileToServerDrive({
      accessToken: driveAuth.accessToken,
      folderId: targetFolderId,
      fileName,
      mimeType,
      buffer,
      makePublic: visibilitas === 'publik',
    });

    const docId = `doc_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const ext = (fileName.split('.').pop() || 'FILE').toUpperCase().slice(0, 12);
    const sizeKb = Math.max(1, Math.round(buffer.length / 1024));

    const { data: inserted, error: dbErr } = await supa
      .from('dokumen')
      .insert({
        id: docId,
        judul_dokumen: judulDokumen.slice(0, 240),
        kategori,
        deskripsi: deskripsi.slice(0, 1000),
        visibilitas,
        sumber_penyimpanan: 'google_drive',
        drive_file_id: uploaded.id,
        drive_folder_id: targetFolderId,
        storage_url: `/api/dokumen/unduh?id=${encodeURIComponent(docId)}`,
        mime_type: mimeType.slice(0, 120),
        ekstensi_file: ext,
        ukuran_teks: sizeKb >= 1024 ? `${(sizeKb / 1024).toFixed(1)} MB` : `${sizeKb} KB`,
        ukuran_bytes: buffer.length,
        diunggah_oleh_uid: actor.provider === 'supabase' ? actor.uid : null,
        diunggah_oleh_label: actor.email,
      })
      .select('*')
      .single();

    if (dbErr) {
      throw new Error(`Berkas masuk ke Drive, namun gagal mencatat ke database: ${dbErr.message}`);
    }

    await supa.from('riwayat_perubahan').insert({
      pelaku_uid: actor.uid,
      pelaku_email: actor.email,
      jenis_aktivitas: 'UNGGAH_DOKUMEN_DRIVE',
      tabel_terdampak: 'dokumen',
      id_rekaman_terdampak: docId,
      ringkasan: `Mengunggah dokumen "${judulDokumen}" (${visibilitas}) ke Google Drive.`,
      data_sesudah: inserted,
    });

    return sendJson(res, 200, { document: inserted, driveFile: uploaded });
  } catch (err) {
    console.error('Server Drive upload error:', err);
    return sendJson(res, 500, {
      error: err instanceof Error ? err.message : 'Gagal mengunggah berkas ke Google Drive.',
    });
  }
}

export async function handleDriveServerManage(req: ApiRequest, res: ApiResponse) {
  const actor = await verifyStaffBearerToken(req);
  if (!actor) {
    return sendJson(res, 403, { error: 'Hanya pengurus terotorisasi yang dapat mengelola dokumen.' });
  }

  const supa = getSupabaseAdmin();
  if (!supa) {
    return sendJson(res, 503, { error: 'Supabase server belum dikonfigurasi.' });
  }
  const baseUrl = resolveAppBaseUrl(req);

  try {
    if (req.method === 'PATCH') {
      const body = await readJsonBody<{
        id?: string;
        judulDokumen?: string;
        kategori?: string;
        deskripsi?: string;
        visibilitas?: 'publik' | 'internal';
        base64Content?: string;
        mimeType?: string;
      }>(req);

      const docId = (body.id || '').trim();
      if (!docId) return sendJson(res, 400, { error: 'ID dokumen wajib diisi.' });

      const { data: existingDoc } = await supa
        .from('dokumen')
        .select('*')
        .eq('id', docId)
        .maybeSingle();

      if (!existingDoc) return sendJson(res, 404, { error: 'Dokumen tidak ditemukan.' });

      let updatedMime = existingDoc.mime_type;
      let updatedBytes = existingDoc.ukuran_bytes;
      let updatedUkuranTeks = existingDoc.ukuran_teks;

      if (existingDoc.drive_file_id && isValidDriveId(existingDoc.drive_file_id)) {
        const driveAuth = await getServerDriveAccessToken(baseUrl);
        if (body.visibilitas && body.visibilitas !== existingDoc.visibilitas) {
          await setDriveFilePublicVisibility(
            driveAuth.accessToken,
            existingDoc.drive_file_id,
            body.visibilitas === 'publik'
          );
        }
        if (body.base64Content) {
          const cleanB64 = body.base64Content.replace(/^data:[^;]+;base64,/, '');
          const buf = Buffer.from(cleanB64, 'base64');
          if (buf.length > 4 * 1024 * 1024) {
            return sendJson(res, 413, { error: 'Ukuran file melebihi batas 4 MB.' });
          }
          updatedMime = body.mimeType || updatedMime || 'application/octet-stream';
          await replaceDriveFileMedia({
            accessToken: driveAuth.accessToken,
            fileId: existingDoc.drive_file_id,
            mimeType: updatedMime,
            buffer: buf,
          });
          updatedBytes = buf.length;
          const kb = Math.max(1, Math.round(buf.length / 1024));
          updatedUkuranTeks = kb >= 1024 ? `${(kb / 1024).toFixed(1)} MB` : `${kb} KB`;
        }
      }

      const patchPayload = {
        judul_dokumen: (body.judulDokumen || existingDoc.judul_dokumen).slice(0, 240),
        kategori: body.kategori || existingDoc.kategori,
        deskripsi: body.deskripsi !== undefined ? body.deskripsi.slice(0, 1000) : existingDoc.deskripsi,
        visibilitas: body.visibilitas || existingDoc.visibilitas,
        mime_type: updatedMime,
        ukuran_bytes: updatedBytes,
        ukuran_teks: updatedUkuranTeks,
      };

      const { data: updatedRow, error: updErr } = await supa
        .from('dokumen')
        .update(patchPayload)
        .eq('id', docId)
        .select('*')
        .single();

      if (updErr) throw new Error(updErr.message);

      await supa.from('riwayat_perubahan').insert({
        pelaku_uid: actor.uid,
        pelaku_email: actor.email,
        jenis_aktivitas: 'UBAH_DOKUMEN',
        tabel_terdampak: 'dokumen',
        id_rekaman_terdampak: docId,
        ringkasan: `Memperbarui dokumen "${updatedRow.judul_dokumen}" (${updatedRow.visibilitas}).`,
        data_sebelum: existingDoc,
        data_sesudah: updatedRow,
      });

      return sendJson(res, 200, { document: updatedRow });
    }

    if (req.method === 'DELETE') {
      const docId = getQueryParam(req, 'id').trim();
      if (!docId) return sendJson(res, 400, { error: 'Parameter id dokumen diperlukan.' });

      const { data: existingDoc } = await supa
        .from('dokumen')
        .select('*')
        .eq('id', docId)
        .maybeSingle();

      if (!existingDoc) return sendJson(res, 404, { error: 'Dokumen tidak ditemukan.' });

      if (existingDoc.drive_file_id && isValidDriveId(existingDoc.drive_file_id)) {
        try {
          const driveAuth = await getServerDriveAccessToken(baseUrl);
          await trashOrDeleteDriveFile(driveAuth.accessToken, existingDoc.drive_file_id);
        } catch (driveErr) {
          console.warn('Warning trashing Drive file:', driveErr);
        }
      }

      const { error: delErr } = await supa.from('dokumen').delete().eq('id', docId);
      if (delErr) throw new Error(delErr.message);

      await supa.from('riwayat_perubahan').insert({
        pelaku_uid: actor.uid,
        pelaku_email: actor.email,
        jenis_aktivitas: 'HAPUS_DOKUMEN',
        tabel_terdampak: 'dokumen',
        id_rekaman_terdampak: docId,
        ringkasan: `Menghapus dokumen "${existingDoc.judul_dokumen}".`,
        data_sebelum: existingDoc,
      });

      return sendJson(res, 200, { deleted: true, id: docId });
    }

    return sendJson(res, 405, { error: 'Metode tidak diizinkan.' });
  } catch (err) {
    console.error('Server Drive manage error:', err);
    return sendJson(res, 500, {
      error: err instanceof Error ? err.message : 'Gagal memperbarui/menghapus dokumen.',
    });
  }
}
