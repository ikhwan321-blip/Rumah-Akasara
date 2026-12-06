import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import { createClient } from '@supabase/supabase-js';
import {
  OFFICIAL_ORG_IDENTITY,
  OFFICIAL_PROPOSAL_2026_2029,
  OFFICIAL_SEED_DOCUMENTS,
  OFFICIAL_SEED_MEMBERS,
  OFFICIAL_SEED_PRIVATE_NOTES,
  OFFICIAL_SEED_SCHOOLS,
} from '../src/lib/officialSeedData.ts';
import type {
  ActivityLogItem,
  AttendanceRecord,
  AttendanceSignatureRecord,
  ConfirmationFormRecord,
  DocumentItem,
  MemberPrivate,
  MemberPublic,
  OrganizationContentItem,
  PortalSettingsRecord,
  SchoolRecord,
} from '../src/types/portal.ts';

dotenv.config({ path: '.env.local' });
dotenv.config({ path: '.env' });

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function parseArgs(): { backupPath?: string } {
  const backupArg = process.argv.find((arg) => arg.startsWith('--backup='));
  return {
    backupPath: backupArg ? backupArg.slice('--backup='.length).trim() : undefined,
  };
}

function resolveBidangId(divisionOrText: string): string | null {
  const lower = divisionOrText.toLowerCase();
  if (lower.includes('inti')) return 'bid_inti';
  if (lower.includes('kurikulum') || lower.includes('bidang i:')) return 'bid_1';
  if (lower.includes('profesionalisme') || lower.includes('bidang ii:')) return 'bid_2';
  if (lower.includes('media') || lower.includes('teknologi') || lower.includes('bidang iii:')) {
    return 'bid_3';
  }
  if (lower.includes('hubungan masyarakat') || lower.includes('humas') || lower.includes('bidang iv:')) {
    return 'bid_4';
  }
  return null;
}

function resolveJabatanId(positionName: string): string | null {
  const lower = positionName.trim().toLowerCase();
  if (lower === 'ketua') return 'jab_ketua';
  if (lower === 'sekretaris') return 'jab_sekretaris';
  if (lower === 'bendahara') return 'jab_bendahara';
  if (lower.includes('koordinator') && lower.includes('kurikulum')) return 'jab_koord_1';
  if (lower.includes('anggota') && lower.includes('kurikulum')) return 'jab_ang_1';
  if (lower.includes('koordinator') && lower.includes('profesionalisme')) return 'jab_koord_2';
  if (lower.includes('anggota') && lower.includes('profesionalisme')) return 'jab_ang_2';
  if (lower.includes('koordinator') && (lower.includes('media') || lower.includes('teknologi'))) {
    return 'jab_koord_3';
  }
  if (lower.includes('anggota') && (lower.includes('media') || lower.includes('teknologi'))) {
    return 'jab_ang_3';
  }
  if (lower.includes('koordinator') && lower.includes('hubungan masyarakat')) return 'jab_koord_4';
  if (lower.includes('anggota') && lower.includes('hubungan masyarakat')) return 'jab_ang_4';
  if (lower === 'anggota mgmp' || lower === 'anggota') return 'jab_anggota';
  return null;
}

function inferSchoolMeta(school: SchoolRecord): {
  jenjang: 'SMA' | 'SMK' | 'TK' | 'LAINNYA';
  statusNegeriSwasta: 'Negeri' | 'Swasta' | 'Tidak Diketahui';
} {
  if (school.isUnidentified) {
    return { jenjang: 'LAINNYA', statusNegeriSwasta: 'Tidak Diketahui' };
  }
  const upper = school.schoolName.toUpperCase();
  let jenjang: 'SMA' | 'SMK' | 'TK' | 'LAINNYA' = 'SMA';
  if (upper.startsWith('SMK')) jenjang = 'SMK';
  else if (upper.startsWith('TK ')) jenjang = 'TK';
  else if (upper.includes('SMA')) jenjang = 'SMA';
  else jenjang = 'SMA';

  let statusNegeriSwasta: 'Negeri' | 'Swasta' | 'Tidak Diketahui' = 'Swasta';
  if (
    upper.startsWith('SMAN ') ||
    /^SMA\s+\d+/i.test(upper) ||
    upper.includes('NEGERI')
  ) {
    statusNegeriSwasta = 'Negeri';
  } else if (upper === '-' || upper.includes('BELUM TERSEDIA')) {
    statusNegeriSwasta = 'Tidak Diketahui';
  }
  return { jenjang, statusNegeriSwasta };
}

function chunkArray<T>(items: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    out.push(items.slice(i, i + size));
  }
  return out;
}

async function run() {
  const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !serviceRoleKey) {
    console.error(
      'ERROR: SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY wajib diisi di environment / .env.local sebelum menjalankan migrasi.'
    );
    process.exit(1);
  }

  const { backupPath } = parseArgs();
  let backupData: Record<string, unknown> | null = null;
  if (backupPath) {
    const resolved = path.resolve(process.cwd(), backupPath);
    if (!fs.existsSync(resolved)) {
      console.error(`ERROR: Berkas backup tidak ditemukan: ${resolved}`);
      process.exit(1);
    }
    backupData = JSON.parse(fs.readFileSync(resolved, 'utf8')) as Record<string, unknown>;
    console.log(`Memuat data sumber dari berkas backup JSON: ${resolved}`);
  } else {
    console.log('Memuat data sumber resmi bawaan portal (officialSeedData.ts)...');
  }

  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  // 1. Seed master Bidang & Jabatan (idempotent)
  const bidangSeed = [
    {
      id: 'bid_inti',
      kode_bidang: 'INTI',
      nama_bidang: 'Pengurus Inti',
      deskripsi: 'Ketua, Sekretaris, dan Bendahara MGMP Bahasa Indonesia SMA Tangsel.',
      urutan: 0,
      periode: '2026–2029',
      aktif: true,
    },
    {
      id: 'bid_1',
      kode_bidang: 'BIDANG_1',
      nama_bidang: 'Bidang Kurikulum dan Pengembangan Pembelajaran',
      deskripsi: 'Bank Soal HOTS/TKA, Modul Ajar Kearifan Lokal, Peer Coaching.',
      urutan: 1,
      periode: '2026–2029',
      aktif: true,
    },
    {
      id: 'bid_2',
      kode_bidang: 'BIDANG_2',
      nama_bidang: 'Bidang Pengembangan Profesionalisme Guru',
      deskripsi: 'Workshop AI Pembelajaran, Satu Guru Satu Karya (SGSK), Sanggar Sastra Guru.',
      urutan: 2,
      periode: '2026–2029',
      aktif: true,
    },
    {
      id: 'bid_3',
      kode_bidang: 'BIDANG_3',
      nama_bidang: 'Bidang Pengembangan Media dan Teknologi Pembelajaran',
      deskripsi: 'Media Podcast & Konten Kreatif, LDBI & Festival Literasi Digital (FLDT).',
      urutan: 3,
      periode: '2026–2029',
      aktif: true,
    },
    {
      id: 'bid_4',
      kode_bidang: 'BIDANG_4',
      nama_bidang: 'Bidang Hubungan Masyarakat',
      deskripsi: 'Digitalisasi Sekretariat MGMP, Kemitraan Strategis, Rembuk Bahasa.',
      urutan: 4,
      periode: '2026–2029',
      aktif: true,
    },
  ];
  const { error: bidangErr } = await supabase
    .from('bidang')
    .upsert(bidangSeed, { onConflict: 'id' });
  if (bidangErr) throw new Error(`Gagal upsert bidang: ${bidangErr.message}`);

  const jabatanSeed = [
    { id: 'jab_ketua', nama_jabatan: 'Ketua', tingkat: 'inti', bidang_default_id: 'bid_inti', urutan: 1 },
    { id: 'jab_sekretaris', nama_jabatan: 'Sekretaris', tingkat: 'inti', bidang_default_id: 'bid_inti', urutan: 2 },
    { id: 'jab_bendahara', nama_jabatan: 'Bendahara', tingkat: 'inti', bidang_default_id: 'bid_inti', urutan: 3 },
    { id: 'jab_koord_1', nama_jabatan: 'Koordinator Bidang Kurikulum dan Pengembangan Pembelajaran', tingkat: 'koordinator', bidang_default_id: 'bid_1', urutan: 4 },
    { id: 'jab_ang_1', nama_jabatan: 'Anggota Bidang Kurikulum dan Pengembangan Pembelajaran', tingkat: 'anggota_bidang', bidang_default_id: 'bid_1', urutan: 5 },
    { id: 'jab_koord_2', nama_jabatan: 'Koordinator Bidang Pengembangan Profesionalisme Guru', tingkat: 'koordinator', bidang_default_id: 'bid_2', urutan: 6 },
    { id: 'jab_ang_2', nama_jabatan: 'Anggota Bidang Pengembangan Profesionalisme Guru', tingkat: 'anggota_bidang', bidang_default_id: 'bid_2', urutan: 7 },
    { id: 'jab_koord_3', nama_jabatan: 'Koordinator Bidang Pengembangan Media dan Teknologi Pembelajaran', tingkat: 'koordinator', bidang_default_id: 'bid_3', urutan: 8 },
    { id: 'jab_ang_3', nama_jabatan: 'Anggota Bidang Pengembangan Media dan Teknologi Pembelajaran', tingkat: 'anggota_bidang', bidang_default_id: 'bid_3', urutan: 9 },
    { id: 'jab_koord_4', nama_jabatan: 'Koordinator Bidang Hubungan Masyarakat', tingkat: 'koordinator', bidang_default_id: 'bid_4', urutan: 10 },
    { id: 'jab_ang_4', nama_jabatan: 'Anggota Bidang Hubungan Masyarakat', tingkat: 'anggota_bidang', bidang_default_id: 'bid_4', urutan: 11 },
    { id: 'jab_anggota', nama_jabatan: 'Anggota MGMP', tingkat: 'anggota', bidang_default_id: null, urutan: 12 },
  ];
  const { error: jabErr } = await supabase
    .from('jabatan')
    .upsert(jabatanSeed, { onConflict: 'id' });
  if (jabErr) throw new Error(`Gagal upsert jabatan: ${jabErr.message}`);

  // 2. Upsert Sekolah
  const schools = (
    Array.isArray(backupData?.schools) && backupData.schools.length > 0
      ? (backupData.schools as SchoolRecord[])
      : OFFICIAL_SEED_SCHOOLS
  );
  const schoolRows = schools.map((s) => {
    const meta = inferSchoolMeta(s);
    return {
      id: s.id,
      nama_sekolah: s.schoolName,
      jenjang: meta.jenjang,
      status_negeri_swasta: meta.statusNegeriSwasta,
      provinsi: s.province || 'Banten',
      kota: s.city || 'Kota Tangerang Selatan',
      kecamatan_kelurahan: s.district || '',
      status_verifikasi: s.verificationStatus || 'Belum diperbarui',
      is_unidentified: Boolean(s.isUnidentified),
    };
  });
  for (const batch of chunkArray(schoolRows, 100)) {
    const { error } = await supabase.from('sekolah').upsert(batch, { onConflict: 'id' });
    if (error) throw new Error(`Gagal upsert sekolah: ${error.message}`);
  }

  // 3. Upsert Anggota & Kontak Privat
  const members = (
    Array.isArray(backupData?.members) && backupData.members.length > 0
      ? (backupData.members as MemberPublic[])
      : OFFICIAL_SEED_MEMBERS
  );
  const memberPhotos = (backupData?.memberPhotos || {}) as Record<string, { dataUrl?: string }>;
  const memberRows = members.map((m) => ({
    id: m.id,
    nomor_sumber: m.sourceNumber,
    nama_sumber_asli: m.sourceName,
    sekolah_sumber_asli: m.sourceSchool,
    jabatan_sumber_asli: m.sourcePosition,
    nama_lengkap: m.fullName,
    sekolah_id: m.schoolId,
    nama_sekolah_tampil: m.schoolName,
    jabatan_id: resolveJabatanId(m.positionName),
    nama_jabatan: m.positionName || 'Anggota MGMP',
    bidang_id: resolveBidangId(m.divisionName || m.positionName),
    nama_bidang: m.divisionName || '',
    status_keorganisasian: m.organizationStatus || 'Anggota MGMP',
    jabatan_sk: m.skPosition || '',
    sekolah_sk: m.skSchool || '',
    has_source_conflict: Boolean(m.hasSourceConflict),
    status_kepegawaian: m.employmentStatus || 'Belum tersedia',
    status_keaktifan: m.membershipStatus || 'Belum diperbarui',
    status_verifikasi: m.verificationStatus || 'Belum diperbarui',
    asal_data: m.dataOrigin || 'PDF Daftar Anggota Resmi',
    is_email_as_name: Boolean(m.isEmailAsName),
    is_school_missing: Boolean(m.isSchoolMissing),
    potential_duplicate: Boolean(m.potentialDuplicate),
    foto_url: memberPhotos[m.id]?.dataUrl || m.photoUrl || '',
    foto_drive_file_id: m.photoDriveFileId || '',
    pemilik_auth_id: m.ownerUid && UUID_RE.test(m.ownerUid) ? m.ownerUid : null,
  }));
  for (const batch of chunkArray(memberRows, 100)) {
    const { error } = await supabase.from('anggota').upsert(batch, { onConflict: 'id' });
    if (error) throw new Error(`Gagal upsert anggota: ${error.message}`);
  }

  const backupPrivate = (backupData?.privateMembers || {}) as Record<string, MemberPrivate>;
  const privateRows = members.map((m) => {
    const priv = backupPrivate[m.id];
    const seedNote = OFFICIAL_SEED_PRIVATE_NOTES[m.id] || '';
    return {
      anggota_id: m.id,
      telepon: priv?.phone || '',
      email_pribadi: priv?.email || '',
      catatan_admin: priv?.notes || seedNote,
      diperbarui_oleh: priv?.updatedBy || 'migrate-to-supabase',
    };
  });
  for (const batch of chunkArray(privateRows, 100)) {
    const { error } = await supabase
      .from('anggota_kontak_privat')
      .upsert(batch, { onConflict: 'anggota_id' });
    if (error) throw new Error(`Gagal upsert anggota_kontak_privat: ${error.message}`);
  }

  // 4. Upsert Program Kerja & Pengumuman/Berita
  const backupContent = (Array.isArray(backupData?.allContentItems)
    ? backupData.allContentItems
    : []) as OrganizationContentItem[];

  const officialPrograms = OFFICIAL_PROPOSAL_2026_2029.programKerjaTahunan.map((p, idx) => ({
    id: `prog_sk_2026_${idx + 1}`,
    jenis_item: 'program',
    bidang_id: resolveBidangId(p.bidang),
    nama_program: p.namaProgram,
    tujuan_dan_bentuk: p.tujuanDanBentuk,
    target_sasaran: p.targetSasaran,
    waktu_pelaksanaan: p.waktu,
    tahun_peta_jalan: '2026–2029',
    status_pelaksanaan: 'Terjadwal',
    tanggal_kegiatan: p.waktu,
    waktu_mulai: '',
    lokasi: 'Kota Tangerang Selatan',
    penanggung_jawab: p.bidang,
    gambar_url: '',
    lampiran_url: OFFICIAL_PROPOSAL_2026_2029.pdfUrl,
    status_publikasi: 'published',
  }));

  const dynamicProgRows = backupContent
    .filter((c) => c.contentType === 'program' || c.contentType === 'kegiatan')
    .map((c) => ({
      id: c.id,
      jenis_item: c.contentType === 'kegiatan' ? 'kegiatan' : 'program',
      bidang_id: resolveBidangId(c.category || c.picName || ''),
      nama_program: c.title,
      tujuan_dan_bentuk: c.content || '',
      target_sasaran: c.goalText || '',
      waktu_pelaksanaan: c.eventDate || '',
      tahun_peta_jalan: c.category || 'Program Kerja',
      status_pelaksanaan: c.statusLabel || 'Terjadwal',
      tanggal_kegiatan: c.eventDate || '',
      waktu_mulai: c.eventTime || '',
      lokasi: c.location || '',
      penanggung_jawab: c.picName || '',
      gambar_url: c.imageUrl || '',
      lampiran_url: c.attachmentUrl || '',
      status_publikasi: c.publicationStatus || 'published',
    }));

  const allProgramRowsMap = new Map<string, (typeof officialPrograms)[number]>();
  for (const p of officialPrograms) allProgramRowsMap.set(p.id, p);
  for (const p of dynamicProgRows) allProgramRowsMap.set(p.id, p);

  const { error: progErr } = await supabase
    .from('program_kerja')
    .upsert(Array.from(allProgramRowsMap.values()), { onConflict: 'id' });
  if (progErr) throw new Error(`Gagal upsert program_kerja: ${progErr.message}`);

  const editorialRows = backupContent
    .filter((c) => c.contentType !== 'program' && c.contentType !== 'kegiatan')
    .map((c) => ({
      id: c.id,
      jenis_konten: c.contentType === 'berita' ? 'berita' : c.contentType,
      judul: c.title,
      isi_konten: c.content || '',
      kategori: c.category || '',
      tanggal_terbit: c.eventDate || '',
      lokasi: c.location || '',
      penulis: c.author || 'Sekretariat MGMP',
      gambar_url: c.imageUrl || '',
      lampiran_url: c.attachmentUrl || '',
      status_label: c.statusLabel || 'Terbit',
      status_publikasi: c.publicationStatus || 'published',
    }));
  if (editorialRows.length > 0) {
    const { error } = await supabase
      .from('pengumuman')
      .upsert(editorialRows, { onConflict: 'id' });
    if (error) throw new Error(`Gagal upsert pengumuman: ${error.message}`);
  }

  // 5. Upsert Dokumen (Publik & Internal)
  const docMap = new Map<string, DocumentItem>();
  for (const d of OFFICIAL_SEED_DOCUMENTS) docMap.set(d.id, d);
  for (const d of (backupData?.documents || []) as DocumentItem[]) docMap.set(d.id, d);
  for (const d of (backupData?.internalDocuments || []) as DocumentItem[]) docMap.set(d.id, d);

  const docRows = Array.from(docMap.values()).map((d) => {
    const sourceStorage =
      d.sourceStorage ||
      (d.driveFileId
        ? 'google_drive'
        : d.storageUrl.startsWith('/api/official-documents/')
        ? 'generator'
        : 'repo_statis');
    return {
      id: d.id,
      judul_dokumen: d.documentName,
      kategori: d.category,
      deskripsi: d.description || '',
      visibilitas: d.visibility === 'internal' ? 'internal' : 'publik',
      sumber_penyimpanan: sourceStorage,
      drive_file_id: d.driveFileId || '',
      storage_url: d.storageUrl,
      ekstensi_file: d.fileType || 'PDF',
      ukuran_teks: d.fileSize || '',
      diunggah_oleh_label: d.uploadedBy || 'Sekretariat MGMP',
    };
  });
  for (const batch of chunkArray(docRows, 100)) {
    const { error } = await supabase.from('dokumen').upsert(batch, { onConflict: 'id' });
    if (error) throw new Error(`Gagal upsert dokumen: ${error.message}`);
  }

  // 6. Upsert Pengaturan Portal
  const settings = backupData?.portalSettings as Partial<PortalSettingsRecord> | undefined;
  const { error: setErr } = await supabase.from('pengaturan_portal').upsert(
    {
      id: 'main',
      judul_portal: settings?.portalTitle || OFFICIAL_ORG_IDENTITY.portalName,
      nama_organisasi: settings?.organizationName || OFFICIAL_ORG_IDENTITY.organizationFull,
      alamat_sekretariat:
        settings?.secretariatAddress || OFFICIAL_ORG_IDENTITY.secretariatAddress,
      nama_ketua: settings?.chairpersonName || OFFICIAL_ORG_IDENTITY.defaultChairName,
      nama_sekretaris: settings?.secretaryName || OFFICIAL_ORG_IDENTITY.defaultSecretaryName,
      nama_bendahara: settings?.treasurerName || OFFICIAL_ORG_IDENTITY.defaultTreasurerName,
      banner_pengumuman: settings?.announcementBanner || '',
      diperbarui_oleh: 'migrate-to-supabase',
    },
    { onConflict: 'id' }
  );
  if (setErr) throw new Error(`Gagal upsert pengaturan_portal: ${setErr.message}`);

  // 7. Migrasi opsional Kehadiran, Arsip Formulir & Riwayat jika berasal dari backup JSON
  const authUsersRes = await supabase.auth.admin.listUsers({ page: 1, perPage: 1000 });
  const validAuthUids = new Set((authUsersRes.data?.users || []).map((u) => u.id));

  const backupAttendances = (backupData?.attendances || []) as AttendanceRecord[];
  const backupSigs = (backupData?.attendanceSignatures || {}) as Record<
    string,
    AttendanceSignatureRecord
  >;
  let migratedAttendanceCount = 0;
  for (const att of backupAttendances) {
    if (!UUID_RE.test(att.submitterUid) || !validAuthUids.has(att.submitterUid)) {
      continue;
    }
    const { error } = await supabase.from('kehadiran').upsert(
      {
        id: att.id,
        kegiatan_id: att.activityId,
        judul_kegiatan: att.activityTitle,
        tanggal_kegiatan: att.activityDate || '',
        anggota_id: att.memberId,
        nama_anggota: att.memberName,
        sekolah_id: att.schoolId,
        nama_sekolah: att.schoolName,
        status_hadir: att.status,
        catatan: att.notes || '',
        tanda_tangan_path: `kehadiran_tanda_tangan/${att.id}`,
        pengirim_uid: att.submitterUid,
      },
      { onConflict: 'id' }
    );
    if (!error) {
      migratedAttendanceCount += 1;
      const sig = backupSigs[att.id];
      if (sig?.signatureDataUrl) {
        await supabase.from('kehadiran_tanda_tangan').upsert(
          {
            kehadiran_id: att.id,
            kegiatan_id: att.activityId,
            anggota_id: att.memberId,
            data_url: sig.signatureDataUrl,
            pengirim_uid: att.submitterUid,
          },
          { onConflict: 'kehadiran_id' }
        );
      }
    }
  }

  const backupForms = (backupData?.confirmationForms || []) as ConfirmationFormRecord[];
  if (backupForms.length > 0) {
    const formRows = backupForms.map((f) => ({
      id: f.id,
      sekolah_id: f.schoolId,
      nama_sekolah: f.schoolName,
      nomor_formulir: f.formNumber,
      tanggal_dokumen: f.documentDate,
      penanda_tangan_nama: f.signatoryName,
      penanda_tangan_nip: f.signatoryNip || '',
      sekretaris_nama: f.secretaryName || '',
      sekretaris_nip: f.secretaryNip || '',
      jumlah_baris: f.rowCount || 0,
      status: f.status || 'Diarsipkan',
      drive_file_id: f.driveFileId || '',
      drive_web_view_link: f.driveWebViewLink || '',
      dibuat_oleh: f.createdBy && validAuthUids.has(f.createdBy) ? f.createdBy : null,
    }));
    await supabase.from('arsip_formulir').upsert(formRows, { onConflict: 'id' });
  }

  const backupLogs = (backupData?.activityLogs || []) as ActivityLogItem[];
  if (backupLogs.length > 0) {
    const logRows = backupLogs.slice(0, 200).map((l) => ({
      id: l.id,
      pelaku_uid: l.adminId || 'system',
      pelaku_email: l.adminEmail || 'admin',
      jenis_aktivitas: l.activityType,
      tabel_terdampak: l.affectedTable,
      id_rekaman_terdampak: l.affectedRecord,
      ringkasan: l.summary,
    }));
    await supabase.from('riwayat_perubahan').upsert(logRows, { onConflict: 'id' });
  }

  await supabase.from('riwayat_perubahan').insert({
    pelaku_uid: 'cli_migration',
    pelaku_email: 'migrate-to-supabase',
    jenis_aktivitas: 'MIGRASI_INITIAL_SUPABASE',
    tabel_terdampak: 'semua_tabel',
    id_rekaman_terdampak: 'batch_1',
    ringkasan: `Migrasi idempoten selesai: ${schoolRows.length} sekolah, ${memberRows.length} anggota, ${allProgramRowsMap.size} program/kegiatan, ${docRows.length} dokumen.`,
  });

  // 8. Verifikasi jumlah baris aktual di Supabase
  const tables = [
    'bidang',
    'jabatan',
    'sekolah',
    'anggota',
    'anggota_kontak_privat',
    'program_kerja',
    'pengumuman',
    'dokumen',
    'kehadiran',
    'riwayat_perubahan',
  ] as const;

  console.log('\n=== VERIFIKASI MIGRASI SUPABASE RUMAH AKSARA ===');
  for (const tbl of tables) {
    const { count, error } = await supabase.from(tbl).select('*', { count: 'exact', head: true });
    console.log(`- ${tbl.padEnd(24, ' ')}: ${error ? `ERROR (${error.message})` : `${count ?? 0} baris`}`);
  }
  if (backupAttendances.length > 0 && migratedAttendanceCount < backupAttendances.length) {
    console.log(
      `\nCatatan: ${migratedAttendanceCount}/${backupAttendances.length} rekaman kehadiran dimigrasikan (rekaman dengan UID Firebase non-UUID membutuhkan pemetaan auth.users Supabase terlebih dahulu).`
    );
  }
  console.log('\nMigrasi selesai tanpa duplikasi!');
}

run().catch((err) => {
  console.error('Migrasi gagal:', err);
  process.exit(1);
});
