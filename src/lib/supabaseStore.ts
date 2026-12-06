import { getFirebaseIdToken } from './firebase';
import { getSupabaseAccessToken, getSupabaseClient } from './supabase';
import {
  buildSecretariatGoogleMapsUrl,
  OFFICIAL_ORG_IDENTITY,
  resolveSecretariatAddress,
} from './officialSeedData';
import type {
  ActivityLogItem,
  AttendanceRecord,
  AttendanceSignatureRecord,
  AttendanceStatus,
  BidangRecord,
  ConfirmationFormRecord,
  DocumentItem,
  JabatanRecord,
  MemberPhotoRecord,
  MemberPrivate,
  MemberPublic,
  MembershipUpdateRecord,
  OrganizationContentItem,
  PortalSettingsRecord,
  PortalUserRoleRecord,
  SchoolRecord,
  ServerDriveStatus,
} from '../types/portal';

async function getActiveBearerToken(): Promise<string | null> {
  const supa = await getSupabaseAccessToken();
  if (supa) return supa;
  try {
    return await getFirebaseIdToken();
  } catch {
    return null;
  }
}

export async function fetchServerDriveStatus(): Promise<ServerDriveStatus> {
  const token = await getActiveBearerToken();
  if (!token) {
    throw new Error('Autentikasi pengurus dibutuhkan.');
  }
  const res = await fetch('/api/drive/status', {
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = (await res.json().catch(() => ({}))) as ServerDriveStatus & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || 'Gagal memeriksa status server Google Drive.');
  }
  return data;
}

export async function startServerDriveOAuthPopup(): Promise<{ ownerEmail: string }> {
  const token = await getActiveBearerToken();
  if (!token) throw new Error('Autentikasi pengurus dibutuhkan.');

  const res = await fetch('/api/drive/oauth-start', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = (await res.json().catch(() => ({}))) as { url?: string; error?: string };
  if (!res.ok || !data.url) {
    throw new Error(data.error || 'Gagal memulai otorisasi Google Drive server.');
  }

  return new Promise((resolve, reject) => {
    const popup = window.open(data.url, 'rumah_aksara_drive_oauth', 'width=560,height=680');
    if (!popup) {
      reject(new Error('Popup diblokir peramban. Izinkan popup lalu coba lagi.'));
      return;
    }

    const cleanup = () => {
      window.removeEventListener('message', onMsg);
      window.clearInterval(pollTimer);
    };

    const onMsg = (ev: MessageEvent) => {
      if (ev.data?.type === 'DRIVE_OAUTH_SUCCESS') {
        cleanup();
        resolve({ ownerEmail: String(ev.data.ownerEmail || '') });
      } else if (ev.data?.type === 'DRIVE_OAUTH_ERROR') {
        cleanup();
        reject(new Error(String(ev.data.error || 'Otorisasi Google Drive gagal.')));
      }
    };

    const pollTimer = window.setInterval(() => {
      if (popup.closed) {
        cleanup();
        reject(new Error('Jendela otorisasi Google Drive ditutup sebelum selesai.'));
      }
    }, 600);

    window.addEventListener('message', onMsg);
  });
}

export async function uploadDocumentViaServerDrive(params: {
  judulDokumen: string;
  kategori: DocumentItem['category'];
  deskripsi: string;
  visibilitas: 'publik' | 'internal';
  fileName: string;
  mimeType: string;
  base64Content: string;
}) {
  const token = await getActiveBearerToken();
  if (!token) throw new Error('Autentikasi pengurus dibutuhkan.');
  const res = await fetch('/api/drive/upload', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(params),
  });
  const data = (await res.json().catch(() => ({}))) as { error?: string; document?: unknown };
  if (!res.ok) {
    throw new Error(data.error || 'Gagal mengunggah dokumen ke Google Drive server.');
  }
  return data;
}

export async function updateServerDriveDocument(params: {
  id: string;
  judulDokumen?: string;
  kategori?: DocumentItem['category'];
  deskripsi?: string;
  visibilitas?: 'publik' | 'internal';
  base64Content?: string;
  mimeType?: string;
}) {
  const token = await getActiveBearerToken();
  if (!token) throw new Error('Autentikasi pengurus dibutuhkan.');
  const res = await fetch('/api/drive/manage', {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(params),
  });
  const data = (await res.json().catch(() => ({}))) as { error?: string; document?: unknown };
  if (!res.ok) {
    throw new Error(data.error || 'Gagal memperbarui dokumen.');
  }
  return data;
}

export async function deleteServerDriveDocument(id: string) {
  const token = await getActiveBearerToken();
  if (!token) throw new Error('Autentikasi pengurus dibutuhkan.');
  const res = await fetch(`/api/drive/manage?id=${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = (await res.json().catch(() => ({}))) as { error?: string };
  if (!res.ok) {
    throw new Error(data.error || 'Gagal menghapus dokumen.');
  }
  return data;
}

export async function fetchPublicPortalDataFromSupabase(): Promise<{
  members: MemberPublic[];
  schools: SchoolRecord[];
  bidangList: BidangRecord[];
  jabatanList: JabatanRecord[];
  documents: DocumentItem[];
  contentItems: OrganizationContentItem[];
  portalSettings: PortalSettingsRecord | null;
}> {
  const supa = getSupabaseClient();
  if (!supa) throw new Error('Supabase belum dikonfigurasi.');

  const [
    anggotaRes,
    sekolahRes,
    bidangRes,
    jabatanRes,
    dokRes,
    progRes,
    pengRes,
    settingRes,
  ] = await Promise.all([
    supa.from('anggota').select('*').order('nomor_sumber', { ascending: true }),
    supa.from('sekolah').select('*').order('nama_sekolah', { ascending: true }),
    supa.from('bidang').select('*').order('urutan', { ascending: true }),
    supa.from('jabatan').select('*').order('urutan', { ascending: true }),
    supa
      .from('dokumen')
      .select('*')
      .eq('visibilitas', 'publik')
      .order('dibuat_pada', { ascending: false }),
    supa
      .from('program_kerja')
      .select('*')
      .eq('status_publikasi', 'published')
      .order('dibuat_pada', { ascending: false }),
    supa
      .from('pengumuman')
      .select('*')
      .eq('status_publikasi', 'published')
      .order('dibuat_pada', { ascending: false }),
    supa.from('pengaturan_portal').select('*').eq('id', 'main').maybeSingle(),
  ]);

  if (anggotaRes.error) throw new Error(anggotaRes.error.message);

  const members: MemberPublic[] = (anggotaRes.data || []).map((row) => ({
    id: row.id,
    sourceNumber: row.nomor_sumber,
    sourceName: row.nama_sumber_asli,
    sourceSchool: row.sekolah_sumber_asli,
    sourcePosition: row.jabatan_sumber_asli,
    fullName: row.nama_lengkap,
    schoolId: row.sekolah_id,
    schoolName: row.nama_sekolah_tampil,
    positionName: row.nama_jabatan,
    divisionName: row.nama_bidang || '',
    organizationStatus: row.status_keorganisasian || 'Anggota MGMP',
    skPosition: row.jabatan_sk || '',
    skSchool: row.sekolah_sk || '',
    hasSourceConflict: Boolean(row.has_source_conflict),
    employmentStatus: row.status_kepegawaian || 'Belum tersedia',
    membershipStatus: row.status_keaktifan || 'Belum diperbarui',
    verificationStatus: row.status_verifikasi,
    isEmailAsName: Boolean(row.is_email_as_name),
    isSchoolMissing: Boolean(row.is_school_missing),
    potentialDuplicate: Boolean(row.potential_duplicate),
    dataOrigin: row.asal_data || 'PDF Daftar Anggota Resmi',
    photoUrl: row.foto_url || undefined,
    photoDriveFileId: row.foto_drive_file_id || undefined,
    ownerUid: row.pemilik_auth_id || undefined,
    createdAt: row.dibuat_pada,
    updatedAt: row.diperbarui_pada,
  }));

  const schools: SchoolRecord[] = (sekolahRes.data || []).map((s) => ({
    id: s.id,
    schoolName: s.nama_sekolah,
    province: s.provinsi,
    city: s.kota,
    district: s.kecamatan_kelurahan || '',
    verificationStatus: s.status_verifikasi,
    isUnidentified: Boolean(s.is_unidentified),
    createdAt: s.dibuat_pada,
    updatedAt: s.diperbarui_pada,
  }));

  const bidangList: BidangRecord[] = (bidangRes.data || []).map((b) => ({
    id: b.id,
    kodeBidang: b.kode_bidang,
    namaBidang: b.nama_bidang,
    deskripsi: b.deskripsi || '',
    urutan: Number(b.urutan || 0),
    periode: b.periode || '2026–2029',
    aktif: Boolean(b.aktif),
  }));

  const jabatanList: JabatanRecord[] = (jabatanRes.data || []).map((j) => ({
    id: j.id,
    namaJabatan: j.nama_jabatan,
    tingkat: j.tingkat,
    bidangDefaultId: j.bidang_default_id || null,
    urutan: Number(j.urutan || 0),
  }));

  const documents: DocumentItem[] = (dokRes.data || []).map((d) => ({
    id: d.id,
    documentName: d.judul_dokumen,
    category: d.kategori,
    description: d.deskripsi || '',
    storageUrl: d.storage_url,
    fileType: d.ekstensi_file || 'PDF',
    fileSize: d.ukuran_teks || '',
    uploadedBy: d.diunggah_oleh_label || 'Sekretariat MGMP',
    visibility: d.visibilitas,
    sourceStorage: d.sumber_penyimpanan,
    driveFileId: d.drive_file_id || undefined,
    downloadCount: Number(d.jumlah_unduhan || 0),
    createdAt: d.dibuat_pada,
    updatedAt: d.diperbarui_pada,
  }));

  const progContent: OrganizationContentItem[] = (progRes.data || []).map((p) => ({
    id: p.id,
    contentType: p.jenis_item === 'kegiatan' ? 'kegiatan' : 'program',
    title: p.nama_program,
    content: p.tujuan_dan_bentuk || '',
    category: p.tahun_peta_jalan || 'Program Kerja',
    eventDate: p.tanggal_kegiatan || p.waktu_pelaksanaan || '',
    eventTime: p.waktu_mulai || '',
    location: p.lokasi || '',
    picName: p.penanggung_jawab || '',
    goalText: p.target_sasaran || '',
    author: 'Pengurus MGMP',
    imageUrl: p.gambar_url || '',
    attachmentUrl: p.lampiran_url || '',
    statusLabel: p.status_pelaksanaan || 'Terjadwal',
    publicationStatus: p.status_publikasi,
    createdAt: p.dibuat_pada,
    updatedAt: p.diperbarui_pada,
  }));

  const pengContent: OrganizationContentItem[] = (pengRes.data || []).map((p) => ({
    id: p.id,
    contentType: p.jenis_konten === 'pengumuman' ? 'berita' : p.jenis_konten,
    title: p.judul,
    content: p.isi_konten || '',
    category: p.kategori || '',
    eventDate: p.tanggal_terbit || '',
    location: p.lokasi || '',
    author: p.penulis || 'Sekretariat MGMP',
    imageUrl: p.gambar_url || '',
    attachmentUrl: p.lampiran_url || '',
    statusLabel: p.status_label || '',
    publicationStatus: p.status_publikasi,
    createdAt: p.dibuat_pada,
    updatedAt: p.diperbarui_pada,
  }));

  const portalSettings: PortalSettingsRecord | null = settingRes.data
    ? {
        id: settingRes.data.id,
        portalTitle: settingRes.data.judul_portal,
        organizationName: settingRes.data.nama_organisasi,
        secretariatAddress: settingRes.data.alamat_sekretariat,
        chairpersonName: settingRes.data.nama_ketua,
        secretaryName: settingRes.data.nama_sekretaris,
        treasurerName: settingRes.data.nama_bendahara,
        announcementBanner: settingRes.data.banner_pengumuman || '',
        updatedBy: settingRes.data.diperbarui_oleh || '',
        updatedAt: settingRes.data.diperbarui_pada,
      }
    : null;

  return {
    members,
    schools,
    bidangList,
    jabatanList,
    documents,
    contentItems: [...progContent, ...pengContent],
    portalSettings,
  };
}

export async function fetchAdminDataFromSupabase(): Promise<{
  privateMembers: Record<string, MemberPrivate>;
  membershipUpdates: MembershipUpdateRecord[];
  attendances: AttendanceRecord[];
  attendanceSignatures: Record<string, AttendanceSignatureRecord>;
  activityLogs: ActivityLogItem[];
  internalDocuments: DocumentItem[];
  allContentItems: OrganizationContentItem[];
  confirmationForms: ConfirmationFormRecord[];
  userRoles: PortalUserRoleRecord[];
}> {
  const supa = getSupabaseClient();
  if (!supa) throw new Error('Supabase belum dikonfigurasi.');

  const [privRes, updRes, attRes, sigRes, logRes, dokAllRes, progAllRes, pengAllRes, formRes, usersRes] =
    await Promise.all([
      supa.from('anggota_kontak_privat').select('*'),
      supa.from('pemutakhiran_anggota').select('*').order('dibuat_pada', { ascending: false }),
      supa.from('kehadiran').select('*').order('waktu_hadir', { ascending: false }),
      supa.from('kehadiran_tanda_tangan').select('*'),
      supa.from('riwayat_perubahan').select('*').order('waktu_kejadian', { ascending: false }).limit(200),
      supa.from('dokumen').select('*').order('dibuat_pada', { ascending: false }),
      supa.from('program_kerja').select('*').order('dibuat_pada', { ascending: false }),
      supa.from('pengumuman').select('*').order('dibuat_pada', { ascending: false }),
      supa.from('arsip_formulir').select('*').order('dibuat_pada', { ascending: false }),
      supa.from('pengguna_dan_hak_akses').select('*').order('email', { ascending: true }),
    ]);

  const privateMembers: Record<string, MemberPrivate> = {};
  for (const r of privRes.data || []) {
    privateMembers[r.anggota_id] = {
      memberId: r.anggota_id,
      phone: r.telepon || '',
      email: r.email_pribadi || '',
      notes: r.catatan_admin || '',
      updatedBy: r.diperbarui_oleh || '',
      updatedAt: r.diperbarui_pada,
    };
  }

  const membershipUpdates: MembershipUpdateRecord[] = (updRes.data || []).map((u) => ({
    id: u.id,
    submitterUid: u.pengaju_uid,
    memberId: u.anggota_id,
    memberName: u.nama_anggota_awal,
    proposedFullName: u.usulan_nama_lengkap,
    proposedSchoolId: u.usulan_sekolah_id || '',
    proposedSchoolName: u.usulan_nama_sekolah,
    proposedPosition: u.usulan_jabatan || '',
    proposedDivisionName: u.usulan_bidang || '',
    proposedOrganizationStatus: u.usulan_status_organisasi || '',
    proposedEmploymentStatus: u.usulan_status_kepegawaian || '',
    proposedMembershipStatus: u.usulan_status_keaktifan || '',
    proposedPhone: u.usulan_telepon || '',
    proposedEmail: u.usulan_email || '',
    proposedPhotoDataUrl: u.usulan_foto_data_url || undefined,
    verificationStatus: u.status_verifikasi,
    verifiedBy: u.diverifikasi_oleh || '',
    notes: u.catatan_pengurus || '',
    createdAt: u.dibuat_pada,
    updatedAt: u.diperbarui_pada,
  }));

  const attendances: AttendanceRecord[] = (attRes.data || []).map((a) => ({
    id: a.id,
    activityId: a.kegiatan_id,
    activityTitle: a.judul_kegiatan,
    activityDate: a.tanggal_kegiatan || '',
    memberId: a.anggota_id,
    memberName: a.nama_anggota,
    schoolId: a.sekolah_id,
    schoolName: a.nama_sekolah,
    status: a.status_hadir,
    notes: a.catatan || '',
    submitterUid: a.pengirim_uid,
    submittedAt: a.waktu_hadir,
  }));

  const attendanceSignatures: Record<string, AttendanceSignatureRecord> = {};
  for (const s of sigRes.data || []) {
    attendanceSignatures[s.kehadiran_id] = {
      id: s.kehadiran_id,
      attendanceId: s.kehadiran_id,
      activityId: s.kegiatan_id,
      memberId: s.anggota_id,
      submitterUid: s.pengirim_uid,
      signatureDataUrl: s.data_url,
      createdAt: s.dibuat_pada,
    };
  }

  const activityLogs: ActivityLogItem[] = (logRes.data || []).map((l) => ({
    id: l.id,
    adminId: l.pelaku_uid,
    adminEmail: l.pelaku_email,
    activityType: l.jenis_aktivitas,
    affectedTable: l.tabel_terdampak,
    affectedRecord: l.id_rekaman_terdampak,
    summary: l.ringkasan,
    activityTime: l.waktu_kejadian,
  }));

  const internalDocuments: DocumentItem[] = (dokAllRes.data || []).map((d) => ({
    id: d.id,
    documentName: d.judul_dokumen,
    category: d.kategori,
    description: d.deskripsi || '',
    storageUrl: d.storage_url,
    fileType: d.ekstensi_file || 'PDF',
    fileSize: d.ukuran_teks || '',
    uploadedBy: d.diunggah_oleh_label || 'Sekretariat MGMP',
    visibility: d.visibilitas,
    sourceStorage: d.sumber_penyimpanan,
    driveFileId: d.drive_file_id || undefined,
    downloadCount: Number(d.jumlah_unduhan || 0),
    createdAt: d.dibuat_pada,
    updatedAt: d.diperbarui_pada,
  }));

  const progAll: OrganizationContentItem[] = (progAllRes.data || []).map((p) => ({
    id: p.id,
    contentType: p.jenis_item === 'kegiatan' ? 'kegiatan' : 'program',
    title: p.nama_program,
    content: p.tujuan_dan_bentuk || '',
    category: p.tahun_peta_jalan || 'Program Kerja',
    eventDate: p.tanggal_kegiatan || p.waktu_pelaksanaan || '',
    eventTime: p.waktu_mulai || '',
    location: p.lokasi || '',
    picName: p.penanggung_jawab || '',
    goalText: p.target_sasaran || '',
    author: 'Pengurus MGMP',
    imageUrl: p.gambar_url || '',
    attachmentUrl: p.lampiran_url || '',
    statusLabel: p.status_pelaksanaan || 'Terjadwal',
    publicationStatus: p.status_publikasi,
    createdAt: p.dibuat_pada,
    updatedAt: p.diperbarui_pada,
  }));

  const pengAll: OrganizationContentItem[] = (pengAllRes.data || []).map((p) => ({
    id: p.id,
    contentType: p.jenis_konten === 'pengumuman' ? 'berita' : p.jenis_konten,
    title: p.judul,
    content: p.isi_konten || '',
    category: p.kategori || '',
    eventDate: p.tanggal_terbit || '',
    location: p.lokasi || '',
    author: p.penulis || 'Sekretariat MGMP',
    imageUrl: p.gambar_url || '',
    attachmentUrl: p.lampiran_url || '',
    statusLabel: p.status_label || '',
    publicationStatus: p.status_publikasi,
    createdAt: p.dibuat_pada,
    updatedAt: p.diperbarui_pada,
  }));

  const confirmationForms: ConfirmationFormRecord[] = (formRes.data || []).map((f) => ({
    id: f.id,
    schoolId: f.sekolah_id,
    schoolName: f.nama_sekolah,
    formNumber: f.nomor_formulir,
    documentDate: f.tanggal_dokumen,
    signatoryName: f.penanda_tangan_nama,
    signatoryNip: f.penanda_tangan_nip || '',
    secretaryName: f.sekretaris_nama || '',
    secretaryNip: f.sekretaris_nip || '',
    rowCount: Number(f.jumlah_baris || 0),
    status: f.status || 'Diarsipkan',
    driveFileId: f.drive_file_id || undefined,
    driveWebViewLink: f.drive_web_view_link || undefined,
    createdBy: f.dibuat_oleh || '',
    createdAt: f.dibuat_pada,
  }));

  const userRoles: PortalUserRoleRecord[] = (usersRes.data || []).map((u) => ({
    id: u.id,
    email: u.email,
    namaLengkap: u.nama_lengkap || '',
    peran: u.peran,
    aktif: Boolean(u.aktif),
    anggotaId: u.anggota_id || null,
  }));

  return {
    privateMembers,
    membershipUpdates,
    attendances,
    attendanceSignatures,
    activityLogs,
    internalDocuments,
    allContentItems: [...progAll, ...pengAll],
    confirmationForms,
    userRoles,
  };
}

function slugifyId(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 80);
}

function mapBidangId(divisionName: string): string | null {
  const lower = divisionName.toLowerCase();
  if (lower.includes('inti')) return 'bid_inti';
  if (lower.includes('kurikulum')) return 'bid_1';
  if (lower.includes('profesionalisme')) return 'bid_2';
  if (lower.includes('media') || lower.includes('teknologi')) return 'bid_3';
  if (lower.includes('hubungan masyarakat')) return 'bid_4';
  return null;
}

export async function logAdminActivityInSupabase(params: {
  adminId: string;
  adminEmail: string;
  activityType: string;
  affectedTable: string;
  affectedRecord: string;
  summary: string;
}): Promise<void> {
  const supa = getSupabaseClient();
  if (!supa) return;
  await supa.from('riwayat_perubahan').insert({
    pelaku_uid: params.adminId,
    pelaku_email: params.adminEmail,
    jenis_aktivitas: params.activityType,
    tabel_terdampak: params.affectedTable,
    id_rekaman_terdampak: params.affectedRecord,
    ringkasan: params.summary,
  });
}

export async function saveMemberInSupabase(params: {
  memberId?: string;
  sourceNumber: number;
  fullName: string;
  schoolName: string;
  positionName: string;
  divisionName?: string;
  organizationStatus?: string;
  employmentStatus: string;
  membershipStatus: string;
  verificationStatus: MemberPublic['verificationStatus'];
  phone?: string;
  email?: string;
  notes?: string;
  adminUid: string;
  adminEmail: string;
}): Promise<void> {
  const supa = getSupabaseClient();
  if (!supa) throw new Error('Supabase belum dikonfigurasi.');

  const isSchoolMissing = !params.schoolName.trim() || params.schoolName.trim() === '-';
  const schoolId = isSchoolMissing
    ? 'school_unidentified'
    : `school_${slugifyId(params.schoolName)}`;
  const schoolDisplay = isSchoolMissing ? 'Belum tersedia' : params.schoolName.trim();

  await supa.from('sekolah').upsert(
    {
      id: schoolId,
      nama_sekolah: schoolDisplay,
      provinsi: 'Banten',
      kota: 'Kota Tangerang Selatan',
      status_verifikasi: isSchoolMissing ? 'Belum diperbarui' : 'Disetujui',
      is_unidentified: isSchoolMissing,
    },
    { onConflict: 'id' }
  );

  const memberId = params.memberId || `mem_${Date.now()}`;
  const division = params.divisionName ?? '';

  const payload = {
    id: memberId,
    nomor_sumber: params.sourceNumber,
    nama_sumber_asli: params.fullName.trim(),
    sekolah_sumber_asli: isSchoolMissing ? '-' : schoolDisplay,
    jabatan_sumber_asli: params.positionName.trim(),
    nama_lengkap: params.fullName.trim(),
    sekolah_id: schoolId,
    nama_sekolah_tampil: schoolDisplay,
    nama_jabatan: params.positionName.trim() || 'Anggota MGMP',
    bidang_id: mapBidangId(division),
    nama_bidang: division,
    status_keorganisasian: params.organizationStatus?.trim() || 'Anggota MGMP',
    status_kepegawaian: params.employmentStatus || 'Belum tersedia',
    status_keaktifan: params.membershipStatus || 'Belum diperbarui',
    status_verifikasi: params.verificationStatus,
    is_email_as_name: params.fullName.includes('@'),
    is_school_missing: isSchoolMissing,
  };

  if (params.memberId) {
    const { error } = await supa
      .from('anggota')
      .update({
        nama_lengkap: payload.nama_lengkap,
        sekolah_id: payload.sekolah_id,
        nama_sekolah_tampil: payload.nama_sekolah_tampil,
        nama_jabatan: payload.nama_jabatan,
        bidang_id: payload.bidang_id,
        nama_bidang: payload.nama_bidang,
        status_keorganisasian: payload.status_keorganisasian,
        status_kepegawaian: payload.status_kepegawaian,
        status_keaktifan: payload.status_keaktifan,
        status_verifikasi: payload.status_verifikasi,
        is_email_as_name: payload.is_email_as_name,
        is_school_missing: payload.is_school_missing,
      })
      .eq('id', params.memberId);
    if (error) throw new Error(error.message);
  } else {
    const { error } = await supa.from('anggota').insert(payload);
    if (error) throw new Error(error.message);
  }

  await supa.from('anggota_kontak_privat').upsert(
    {
      anggota_id: memberId,
      telepon: params.phone || '',
      email_pribadi: params.email || '',
      catatan_admin: params.notes || '',
      diperbarui_oleh: params.adminEmail,
    },
    { onConflict: 'anggota_id' }
  );

  await logAdminActivityInSupabase({
    adminId: params.adminUid,
    adminEmail: params.adminEmail,
    activityType: params.memberId ? 'UBAH_ANGGOTA' : 'TAMBAH_ANGGOTA',
    affectedTable: 'anggota',
    affectedRecord: memberId,
    summary: `Menyimpan data anggota "${params.fullName.trim()}" (${schoolDisplay}).`,
  });
}

export async function deleteMemberInSupabase(
  memberId: string,
  fullName: string,
  adminUid: string,
  adminEmail: string
): Promise<void> {
  const supa = getSupabaseClient();
  if (!supa) throw new Error('Supabase belum dikonfigurasi.');
  const { error } = await supa.from('anggota').delete().eq('id', memberId);
  if (error) throw new Error(error.message);
  await logAdminActivityInSupabase({
    adminId: adminUid,
    adminEmail,
    activityType: 'HAPUS_ANGGOTA',
    affectedTable: 'anggota',
    affectedRecord: memberId,
    summary: `Menghapus entri anggota "${fullName}".`,
  });
}

export async function updateSchoolInSupabase(params: {
  schoolId: string;
  schoolName: string;
  district: string;
  verificationStatus: string;
  isUnidentified: boolean;
  adminUid: string;
  adminEmail: string;
}): Promise<void> {
  const supa = getSupabaseClient();
  if (!supa) throw new Error('Supabase belum dikonfigurasi.');
  const { error } = await supa
    .from('sekolah')
    .update({
      nama_sekolah: params.schoolName.trim(),
      kecamatan_kelurahan: params.district.trim(),
      status_verifikasi: params.verificationStatus,
      is_unidentified: params.isUnidentified,
    })
    .eq('id', params.schoolId);
  if (error) throw new Error(error.message);
  await logAdminActivityInSupabase({
    adminId: params.adminUid,
    adminEmail: params.adminEmail,
    activityType: 'UBAH_SEKOLAH',
    affectedTable: 'sekolah',
    affectedRecord: params.schoolId,
    summary: `Memperbarui sekolah "${params.schoolName.trim()}".`,
  });
}

export async function saveContentInSupabase(params: {
  id?: string;
  contentType: OrganizationContentItem['contentType'];
  title: string;
  content: string;
  category: string;
  eventDate: string;
  eventTime?: string;
  location: string;
  picName?: string;
  goalText?: string;
  author: string;
  imageUrl?: string;
  attachmentUrl?: string;
  statusLabel: string;
  publicationStatus: 'draft' | 'published';
  adminUid: string;
  adminEmail: string;
}): Promise<void> {
  const supa = getSupabaseClient();
  if (!supa) throw new Error('Supabase belum dikonfigurasi.');

  const id = params.id || `cnt_${Date.now()}`;
  const isProgramTable = params.contentType === 'program' || params.contentType === 'kegiatan';

  if (isProgramTable) {
    const { error } = await supa.from('program_kerja').upsert(
      {
        id,
        jenis_item: params.contentType === 'kegiatan' ? 'kegiatan' : 'program',
        nama_program: params.title.trim(),
        tujuan_dan_bentuk: params.content.trim(),
        target_sasaran: params.goalText || '',
        waktu_pelaksanaan: params.eventDate,
        tahun_peta_jalan: params.category || 'Program Kerja',
        status_pelaksanaan: params.statusLabel || 'Terjadwal',
        tanggal_kegiatan: params.eventDate,
        waktu_mulai: params.eventTime || '',
        lokasi: params.location || '',
        penanggung_jawab: params.picName || '',
        gambar_url: params.imageUrl || '',
        lampiran_url: params.attachmentUrl || '',
        status_publikasi: params.publicationStatus,
      },
      { onConflict: 'id' }
    );
    if (error) throw new Error(error.message);
  } else {
    const { error } = await supa.from('pengumuman').upsert(
      {
        id,
        jenis_konten: params.contentType,
        judul: params.title.trim(),
        isi_konten: params.content.trim(),
        kategori: params.category,
        tanggal_terbit: params.eventDate,
        lokasi: params.location,
        penulis: params.author || 'Pengurus MGMP',
        gambar_url: params.imageUrl || '',
        lampiran_url: params.attachmentUrl || '',
        status_label: params.statusLabel || 'Terbit',
        status_publikasi: params.publicationStatus,
      },
      { onConflict: 'id' }
    );
    if (error) throw new Error(error.message);
  }

  await logAdminActivityInSupabase({
    adminId: params.adminUid,
    adminEmail: params.adminEmail,
    activityType: params.id ? 'UBAH_KONTEN' : 'TAMBAH_KONTEN',
    affectedTable: isProgramTable ? 'program_kerja' : 'pengumuman',
    affectedRecord: id,
    summary: `Menyimpan ${params.contentType} "${params.title.trim()}".`,
  });
}

export async function deleteContentInSupabase(
  item: OrganizationContentItem,
  adminUid: string,
  adminEmail: string
): Promise<void> {
  const supa = getSupabaseClient();
  if (!supa) throw new Error('Supabase belum dikonfigurasi.');
  const table =
    item.contentType === 'program' || item.contentType === 'kegiatan'
      ? 'program_kerja'
      : 'pengumuman';
  const { error } = await supa.from(table).delete().eq('id', item.id);
  if (error) throw new Error(error.message);
  await logAdminActivityInSupabase({
    adminId: adminUid,
    adminEmail,
    activityType: 'HAPUS_KONTEN',
    affectedTable: table,
    affectedRecord: item.id,
    summary: `Menghapus konten "${item.title}".`,
  });
}

export async function saveDocumentInSupabase(params: {
  documentName: string;
  category: DocumentItem['category'];
  description: string;
  storageUrl: string;
  fileType: string;
  fileSize: string;
  visibility?: 'publik' | 'internal';
  adminUid: string;
  adminEmail: string;
}): Promise<void> {
  const supa = getSupabaseClient();
  if (!supa) throw new Error('Supabase belum dikonfigurasi.');
  const id = `doc_${Date.now()}`;
  const { error } = await supa.from('dokumen').insert({
    id,
    judul_dokumen: params.documentName.trim(),
    kategori: params.category,
    deskripsi: params.description.trim(),
    visibilitas: params.visibility || 'publik',
    sumber_penyimpanan: params.storageUrl.startsWith('/api/') ? 'generator' : 'repo_statis',
    storage_url: params.storageUrl.trim(),
    ekstensi_file: params.fileType.trim().toUpperCase(),
    ukuran_teks: params.fileSize.trim(),
    diunggah_oleh_label: params.adminEmail,
  });
  if (error) throw new Error(error.message);
  await logAdminActivityInSupabase({
    adminId: params.adminUid,
    adminEmail: params.adminEmail,
    activityType: 'TAMBAH_DOKUMEN',
    affectedTable: 'dokumen',
    affectedRecord: id,
    summary: `Menambahkan dokumen "${params.documentName.trim()}" (${params.visibility || 'publik'}).`,
  });
}

export async function deleteDocumentInSupabase(
  docId: string,
  title: string,
  adminUid: string,
  adminEmail: string
): Promise<void> {
  const supa = getSupabaseClient();
  if (!supa) throw new Error('Supabase belum dikonfigurasi.');
  const { error } = await supa.from('dokumen').delete().eq('id', docId);
  if (error) throw new Error(error.message);
  await logAdminActivityInSupabase({
    adminId: adminUid,
    adminEmail,
    activityType: 'HAPUS_DOKUMEN',
    affectedTable: 'dokumen',
    affectedRecord: docId,
    summary: `Menghapus dokumen "${title}".`,
  });
}

export async function savePortalSettingsInSupabase(params: {
  portalTitle: string;
  organizationName: string;
  secretariatAddress: string;
  chairpersonName: string;
  secretaryName: string;
  treasurerName: string;
  announcementBanner: string;
  adminUid: string;
  adminEmail: string;
}): Promise<void> {
  const supa = getSupabaseClient();
  if (!supa) throw new Error('Supabase belum dikonfigurasi.');
  const { error } = await supa.from('pengaturan_portal').upsert(
    {
      id: 'main',
      judul_portal: params.portalTitle.trim(),
      nama_organisasi: params.organizationName.trim(),
      alamat_sekretariat: params.secretariatAddress.trim(),
      nama_ketua: params.chairpersonName.trim(),
      nama_sekretaris: params.secretaryName.trim(),
      nama_bendahara: params.treasurerName.trim(),
      banner_pengumuman: params.announcementBanner.trim(),
      diperbarui_oleh: params.adminEmail,
    },
    { onConflict: 'id' }
  );
  if (error) throw new Error(error.message);
  await logAdminActivityInSupabase({
    adminId: params.adminUid,
    adminEmail: params.adminEmail,
    activityType: 'UBAH_PENGATURAN',
    affectedTable: 'pengaturan_portal',
    affectedRecord: 'main',
    summary: 'Memperbarui identitas portal & pengaturan sekretariat.',
  });
}

export async function reviewMembershipUpdateInSupabase(params: {
  update: MembershipUpdateRecord;
  decision: 'Disetujui' | 'Ditolak' | 'Perlu perbaikan';
  notes: string;
  adminUid: string;
  adminEmail: string;
}): Promise<void> {
  const supa = getSupabaseClient();
  if (!supa) throw new Error('Supabase belum dikonfigurasi.');

  const { error } = await supa
    .from('pemutakhiran_anggota')
    .update({
      status_verifikasi: params.decision,
      diverifikasi_oleh: params.adminEmail,
      catatan_pengurus: params.notes,
    })
    .eq('id', params.update.id);
  if (error) throw new Error(error.message);

  if (params.decision === 'Disetujui') {
    const isMissing =
      !params.update.proposedSchoolName.trim() ||
      params.update.proposedSchoolName.trim().toLowerCase() === 'belum tersedia';
    const targetSchoolId =
      params.update.proposedSchoolId ||
      (isMissing ? 'school_unidentified' : `school_${slugifyId(params.update.proposedSchoolName)}`);

    await supa.from('sekolah').upsert(
      {
        id: targetSchoolId,
        nama_sekolah: isMissing ? 'Belum tersedia' : params.update.proposedSchoolName.trim(),
        provinsi: 'Banten',
        kota: 'Kota Tangerang Selatan',
        status_verifikasi: isMissing ? 'Belum diperbarui' : 'Disetujui',
        is_unidentified: isMissing,
      },
      { onConflict: 'id' }
    );

    const updateAnggota: Record<string, unknown> = {
      nama_lengkap: params.update.proposedFullName,
      sekolah_id: targetSchoolId,
      nama_sekolah_tampil: params.update.proposedSchoolName,
      status_kepegawaian: params.update.proposedEmploymentStatus || 'Belum tersedia',
      status_keaktifan: params.update.proposedMembershipStatus || 'AKTIF',
      status_verifikasi: 'Disetujui',
      is_email_as_name: params.update.proposedFullName.includes('@'),
      is_school_missing: isMissing,
    };
    if (params.update.proposedPhotoDataUrl) {
      updateAnggota.foto_url = params.update.proposedPhotoDataUrl;
    }

    await supa.from('anggota').update(updateAnggota).eq('id', params.update.memberId);

    if (params.update.proposedPhone || params.update.proposedEmail) {
      await supa.from('anggota_kontak_privat').upsert(
        {
          anggota_id: params.update.memberId,
          telepon: params.update.proposedPhone || '',
          email_pribadi: params.update.proposedEmail || '',
          catatan_admin: params.notes || '',
          diperbarui_oleh: params.adminEmail,
        },
        { onConflict: 'anggota_id' }
      );
    }
  }

  await logAdminActivityInSupabase({
    adminId: params.adminUid,
    adminEmail: params.adminEmail,
    activityType: 'VERIFIKASI_PEMUTAKHIRAN',
    affectedTable: 'pemutakhiran_anggota',
    affectedRecord: params.update.id,
    summary: `Keputusan "${params.decision}" untuk pemutakhiran data ${params.update.memberName}.`,
  });
}

export async function deleteAttendanceInSupabase(
  attendanceId: string,
  memberName: string,
  adminUid: string,
  adminEmail: string
): Promise<void> {
  const supa = getSupabaseClient();
  if (!supa) throw new Error('Supabase belum dikonfigurasi.');
  const { error } = await supa.from('kehadiran').delete().eq('id', attendanceId);
  if (error) throw new Error(error.message);
  await logAdminActivityInSupabase({
    adminId: adminUid,
    adminEmail,
    activityType: 'HAPUS_KEHADIRAN',
    affectedTable: 'kehadiran',
    affectedRecord: attendanceId,
    summary: `Menghapus rekaman kehadiran ${memberName}.`,
  });
}

export async function fetchMyMembershipUpdatesFromSupabase(
  uid: string
): Promise<MembershipUpdateRecord[]> {
  const supa = getSupabaseClient();
  if (!supa) return [];
  const { data } = await supa
    .from('pemutakhiran_anggota')
    .select('*')
    .eq('pengaju_uid', uid)
    .order('dibuat_pada', { ascending: false });
  return (data || []).map((u) => ({
    id: u.id,
    submitterUid: u.pengaju_uid,
    memberId: u.anggota_id,
    memberName: u.nama_anggota_awal,
    proposedFullName: u.usulan_nama_lengkap,
    proposedSchoolId: u.usulan_sekolah_id || '',
    proposedSchoolName: u.usulan_nama_sekolah,
    proposedPosition: u.usulan_jabatan || '',
    proposedDivisionName: u.usulan_bidang || '',
    proposedOrganizationStatus: u.usulan_status_organisasi || '',
    proposedEmploymentStatus: u.usulan_status_kepegawaian || '',
    proposedMembershipStatus: u.usulan_status_keaktifan || '',
    proposedPhone: u.usulan_telepon || '',
    proposedEmail: u.usulan_email || '',
    proposedPhotoDataUrl: u.usulan_foto_data_url || undefined,
    verificationStatus: u.status_verifikasi,
    verifiedBy: u.diverifikasi_oleh || '',
    notes: u.catatan_pengurus || '',
    createdAt: u.dibuat_pada,
    updatedAt: u.diperbarui_pada,
  }));
}

export async function submitMembershipUpdateInSupabase(params: {
  submitterUid: string;
  memberId: string;
  memberName: string;
  proposedFullName: string;
  proposedSchoolId: string;
  proposedSchoolName: string;
  proposedPosition: string;
  proposedDivisionName?: string;
  proposedOrganizationStatus?: string;
  proposedEmploymentStatus: string;
  proposedMembershipStatus: string;
  proposedPhone: string;
  proposedEmail: string;
  proposedPhotoDataUrl?: string;
}): Promise<void> {
  const supa = getSupabaseClient();
  if (!supa) throw new Error('Supabase belum dikonfigurasi.');
  const { error } = await supa.from('pemutakhiran_anggota').insert({
    id: `upd_${Date.now()}`,
    pengaju_uid: params.submitterUid,
    anggota_id: params.memberId,
    nama_anggota_awal: params.memberName,
    usulan_nama_lengkap: params.proposedFullName,
    usulan_sekolah_id: params.proposedSchoolId || null,
    usulan_nama_sekolah: params.proposedSchoolName,
    usulan_jabatan: params.proposedPosition,
    usulan_bidang: params.proposedDivisionName || '',
    usulan_status_organisasi: params.proposedOrganizationStatus || '',
    usulan_status_kepegawaian: params.proposedEmploymentStatus,
    usulan_status_keaktifan: params.proposedMembershipStatus,
    usulan_telepon: params.proposedPhone,
    usulan_email: params.proposedEmail,
    usulan_foto_data_url: params.proposedPhotoDataUrl || '',
    status_verifikasi: 'Menunggu verifikasi',
  });
  if (error) throw new Error(error.message);
}

export async function resubmitMembershipUpdateInSupabase(params: {
  updateId: string;
  proposedFullName: string;
  proposedSchoolId: string;
  proposedSchoolName: string;
  proposedEmploymentStatus: string;
  proposedMembershipStatus: string;
  proposedPhone: string;
  proposedEmail: string;
  proposedPhotoDataUrl?: string;
}): Promise<void> {
  const supa = getSupabaseClient();
  if (!supa) throw new Error('Supabase belum dikonfigurasi.');
  const { error } = await supa
    .from('pemutakhiran_anggota')
    .update({
      usulan_nama_lengkap: params.proposedFullName,
      usulan_sekolah_id: params.proposedSchoolId || null,
      usulan_nama_sekolah: params.proposedSchoolName,
      usulan_status_kepegawaian: params.proposedEmploymentStatus,
      usulan_status_keaktifan: params.proposedMembershipStatus,
      usulan_telepon: params.proposedPhone,
      usulan_email: params.proposedEmail,
      ...(params.proposedPhotoDataUrl ? { usulan_foto_data_url: params.proposedPhotoDataUrl } : {}),
      status_verifikasi: 'Menunggu verifikasi',
    })
    .eq('id', params.updateId);
  if (error) throw new Error(error.message);
}

export async function checkDuplicateAttendanceInSupabase(
  activityId: string,
  memberId: string
): Promise<boolean> {
  const supa = getSupabaseClient();
  if (!supa) return false;
  const attId = `${activityId}__${memberId}`;
  const { data } = await supa.from('kehadiran').select('id').eq('id', attId).maybeSingle();
  return Boolean(data?.id);
}

export async function submitAttendanceWithSignatureInSupabase(params: {
  activityId: string;
  activityTitle: string;
  activityDate: string;
  memberId: string;
  memberName: string;
  schoolId: string;
  schoolName: string;
  status: AttendanceStatus;
  notes: string;
  signatureDataUrl: string;
  submitterUid: string;
}): Promise<void> {
  const supa = getSupabaseClient();
  if (!supa) throw new Error('Supabase belum dikonfigurasi.');
  const attId = `${params.activityId}__${params.memberId}`;
  const { error: attErr } = await supa.from('kehadiran').insert({
    id: attId,
    kegiatan_id: params.activityId,
    judul_kegiatan: params.activityTitle,
    tanggal_kegiatan: params.activityDate,
    anggota_id: params.memberId,
    nama_anggota: params.memberName,
    sekolah_id: params.schoolId,
    nama_sekolah: params.schoolName,
    status_hadir: params.status,
    catatan: params.notes,
    tanda_tangan_path: `kehadiran_tanda_tangan/${attId}`,
    pengirim_uid: params.submitterUid,
  });
  if (attErr) throw new Error(attErr.message);

  const { error: sigErr } = await supa.from('kehadiran_tanda_tangan').insert({
    kehadiran_id: attId,
    kegiatan_id: params.activityId,
    anggota_id: params.memberId,
    data_url: params.signatureDataUrl,
    pengirim_uid: params.submitterUid,
  });
  if (sigErr) throw new Error(sigErr.message);
}

export function downloadFullPortalBackupJson(params: {
  exportedBy: string;
  activeBackend: 'supabase' | 'firebase';
  members: MemberPublic[];
  privateMembers: Record<string, MemberPrivate>;
  memberPhotos: Record<string, MemberPhotoRecord>;
  schools: SchoolRecord[];
  bidangList: BidangRecord[];
  jabatanList: JabatanRecord[];
  documents: DocumentItem[];
  internalDocuments: DocumentItem[];
  allContentItems: OrganizationContentItem[];
  attendances: AttendanceRecord[];
  attendanceSignatures: Record<string, AttendanceSignatureRecord>;
  membershipUpdates: MembershipUpdateRecord[];
  confirmationForms: ConfirmationFormRecord[];
  portalSettings: PortalSettingsRecord | null;
  activityLogs: ActivityLogItem[];
  userRoles: PortalUserRoleRecord[];
}): string {
  const payload = {
    schemaVersion: 'rumah-aksara-full-backup-v2.0',
    exportedAt: new Date().toISOString(),
    exportedBy: params.exportedBy,
    sourceBackend: params.activeBackend,
    summaryCounts: {
      members: params.members.length,
      privateMembers: Object.keys(params.privateMembers).length,
      memberPhotos: Object.keys(params.memberPhotos).length,
      schools: params.schools.length,
      documents: params.documents.length,
      internalDocuments: params.internalDocuments.length,
      contentItems: params.allContentItems.length,
      attendances: params.attendances.length,
      attendanceSignatures: Object.keys(params.attendanceSignatures).length,
      membershipUpdates: params.membershipUpdates.length,
      confirmationForms: params.confirmationForms.length,
      activityLogs: params.activityLogs.length,
    },
    portalSettings: params.portalSettings || {
      id: 'main',
      portalTitle: OFFICIAL_ORG_IDENTITY.portalName,
      organizationName: OFFICIAL_ORG_IDENTITY.organizationFull,
      secretariatAddress: resolveSecretariatAddress(),
      secretariatMapsUrl: buildSecretariatGoogleMapsUrl(),
      chairpersonName: OFFICIAL_ORG_IDENTITY.defaultChairName,
      secretaryName: OFFICIAL_ORG_IDENTITY.defaultSecretaryName,
      treasurerName: OFFICIAL_ORG_IDENTITY.defaultTreasurerName,
      announcementBanner: '',
    },
    bidangList: params.bidangList,
    jabatanList: params.jabatanList,
    schools: params.schools,
    members: params.members,
    privateMembers: params.privateMembers,
    memberPhotos: params.memberPhotos,
    documents: params.documents,
    internalDocuments: params.internalDocuments,
    allContentItems: params.allContentItems,
    attendances: params.attendances,
    attendanceSignatures: params.attendanceSignatures,
    membershipUpdates: params.membershipUpdates,
    confirmationForms: params.confirmationForms,
    activityLogs: params.activityLogs,
    userRoles: params.userRoles,
  };

  const dateTag = new Date().toISOString().slice(0, 10);
  const fileName = `rumah-aksara-full-backup-${dateTag}.json`;
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
  return fileName;
}
