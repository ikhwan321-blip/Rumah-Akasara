-- ============================================================================
-- RUMAH AKSARA - PORTAL MGMP BAHASA INDONESIA SMA KOTA TANGERANG SELATAN
-- Skema Database Relasional Supabase (PostgreSQL) & Row Level Security (RLS)
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ----------------------------------------------------------------------------
-- 0. FUNGSI PEMBANTU KEAMANAN & AUDIT
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.diperbarui_pada = NOW();
  RETURN NEW;
END;
$$;

-- ----------------------------------------------------------------------------
-- 1. TABEL PENGGUNA & HAK AKSES
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.pengguna_dan_hak_akses (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL UNIQUE,
  nama_lengkap TEXT NOT NULL DEFAULT '',
  peran TEXT NOT NULL DEFAULT 'anggota'
    CHECK (peran IN ('ketua', 'admin', 'pengurus', 'anggota')),
  aktif BOOLEAN NOT NULL DEFAULT TRUE,
  anggota_id TEXT NULL,
  dibuat_pada TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  diperbarui_pada TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE OR REPLACE FUNCTION public.current_user_email()
RETURNS TEXT
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT LOWER(COALESCE(auth.jwt() ->> 'email', ''));
$$;

CREATE OR REPLACE FUNCTION public.is_portal_pengurus()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT (
    auth.uid() IS NOT NULL AND (
      public.current_user_email() IN ('ikhwaaaans@gmail.com', 'ikhwan321@guru.sma.belajar.id')
      OR EXISTS (
        SELECT 1
        FROM public.pengguna_dan_hak_akses p
        WHERE p.id = auth.uid()
          AND p.aktif = TRUE
          AND p.peran IN ('ketua', 'admin', 'pengurus')
      )
    )
  );
$$;

CREATE OR REPLACE FUNCTION public.is_portal_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT (
    auth.uid() IS NOT NULL AND (
      public.current_user_email() IN ('ikhwaaaans@gmail.com', 'ikhwan321@guru.sma.belajar.id')
      OR EXISTS (
        SELECT 1
        FROM public.pengguna_dan_hak_akses p
        WHERE p.id = auth.uid()
          AND p.aktif = TRUE
          AND p.peran IN ('ketua', 'admin')
      )
    )
  );
$$;

CREATE TRIGGER trg_pengguna_updated_at
  BEFORE UPDATE ON public.pengguna_dan_hak_akses
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 2. TABEL SEKOLAH (49 Satuan Pendidikan + Belum Tersedia)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.sekolah (
  id TEXT PRIMARY KEY,
  nama_sekolah TEXT NOT NULL,
  jenjang TEXT NOT NULL DEFAULT 'SMA'
    CHECK (jenjang IN ('SMA', 'SMK', 'TK', 'LAINNYA')),
  status_negeri_swasta TEXT NOT NULL DEFAULT 'Tidak Diketahui'
    CHECK (status_negeri_swasta IN ('Negeri', 'Swasta', 'Tidak Diketahui')),
  provinsi TEXT NOT NULL DEFAULT 'Banten',
  kota TEXT NOT NULL DEFAULT 'Kota Tangerang Selatan',
  kecamatan_kelurahan TEXT NOT NULL DEFAULT '',
  status_verifikasi TEXT NOT NULL DEFAULT 'Belum diperbarui',
  is_unidentified BOOLEAN NOT NULL DEFAULT FALSE,
  tautan_maps TEXT NOT NULL DEFAULT '',
  dibuat_pada TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  diperbarui_pada TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_sekolah_kota ON public.sekolah (kota);
CREATE INDEX IF NOT EXISTS idx_sekolah_unidentified ON public.sekolah (is_unidentified);

CREATE TRIGGER trg_sekolah_updated_at
  BEFORE UPDATE ON public.sekolah
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 3. TABEL BIDANG KEPENGURUSAN (SK 2026-2029)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.bidang (
  id TEXT PRIMARY KEY,
  kode_bidang TEXT NOT NULL UNIQUE,
  nama_bidang TEXT NOT NULL UNIQUE,
  deskripsi TEXT NOT NULL DEFAULT '',
  urutan INTEGER NOT NULL DEFAULT 1,
  periode TEXT NOT NULL DEFAULT '2026–2029',
  aktif BOOLEAN NOT NULL DEFAULT TRUE,
  dibuat_pada TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  diperbarui_pada TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER trg_bidang_updated_at
  BEFORE UPDATE ON public.bidang
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 4. TABEL JABATAN ORGANISASI
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.jabatan (
  id TEXT PRIMARY KEY,
  nama_jabatan TEXT NOT NULL UNIQUE,
  tingkat TEXT NOT NULL DEFAULT 'anggota'
    CHECK (tingkat IN ('inti', 'koordinator', 'anggota_bidang', 'anggota')),
  bidang_default_id TEXT NULL REFERENCES public.bidang(id) ON DELETE SET NULL,
  urutan INTEGER NOT NULL DEFAULT 10,
  dibuat_pada TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  diperbarui_pada TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER trg_jabatan_updated_at
  BEFORE UPDATE ON public.jabatan
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 5. TABEL ANGGOTA (Data Publik Non-PII + Preservasi Sumber Asli)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.anggota (
  id TEXT PRIMARY KEY,
  nomor_sumber INTEGER NOT NULL UNIQUE CHECK (nomor_sumber >= 0),
  nama_sumber_asli TEXT NOT NULL,
  sekolah_sumber_asli TEXT NOT NULL,
  jabatan_sumber_asli TEXT NOT NULL,
  nama_lengkap TEXT NOT NULL,
  sekolah_id TEXT NOT NULL REFERENCES public.sekolah(id) ON UPDATE CASCADE,
  nama_sekolah_tampil TEXT NOT NULL,
  jabatan_id TEXT NULL REFERENCES public.jabatan(id) ON DELETE SET NULL,
  nama_jabatan TEXT NOT NULL DEFAULT 'Anggota MGMP',
  bidang_id TEXT NULL REFERENCES public.bidang(id) ON DELETE SET NULL,
  nama_bidang TEXT NOT NULL DEFAULT '',
  status_keorganisasian TEXT NOT NULL DEFAULT 'Anggota MGMP',
  jabatan_sk TEXT NOT NULL DEFAULT '',
  sekolah_sk TEXT NOT NULL DEFAULT '',
  has_source_conflict BOOLEAN NOT NULL DEFAULT FALSE,
  status_kepegawaian TEXT NOT NULL DEFAULT 'Belum tersedia',
  status_keaktifan TEXT NOT NULL DEFAULT 'Belum diperbarui',
  status_verifikasi TEXT NOT NULL DEFAULT 'Belum diperbarui'
    CHECK (status_verifikasi IN ('Belum diperbarui', 'Menunggu verifikasi', 'Disetujui', 'Ditolak', 'Perlu perbaikan')),
  asal_data TEXT NOT NULL DEFAULT 'PDF Daftar Anggota Resmi',
  is_email_as_name BOOLEAN NOT NULL DEFAULT FALSE,
  is_school_missing BOOLEAN NOT NULL DEFAULT FALSE,
  potential_duplicate BOOLEAN NOT NULL DEFAULT FALSE,
  foto_url TEXT NOT NULL DEFAULT '',
  foto_drive_file_id TEXT NOT NULL DEFAULT '',
  pemilik_auth_id UUID NULL REFERENCES auth.users(id) ON DELETE SET NULL,
  dibuat_pada TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  diperbarui_pada TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_anggota_sekolah ON public.anggota (sekolah_id);
CREATE INDEX IF NOT EXISTS idx_anggota_verifikasi ON public.anggota (status_verifikasi);
CREATE INDEX IF NOT EXISTS idx_anggota_bidang ON public.anggota (bidang_id);

CREATE TRIGGER trg_anggota_updated_at
  BEFORE UPDATE ON public.anggota
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 5b. TABEL KONTAK PRIVAT ANGGOTA (Isolasi PII Ketat - Khusus Pengurus/Pemilik)
CREATE TABLE IF NOT EXISTS public.anggota_kontak_privat (
  anggota_id TEXT PRIMARY KEY REFERENCES public.anggota(id) ON DELETE CASCADE,
  telepon TEXT NOT NULL DEFAULT '',
  email_pribadi TEXT NOT NULL DEFAULT '',
  catatan_admin TEXT NOT NULL DEFAULT '',
  diperbarui_oleh TEXT NOT NULL DEFAULT '',
  diperbarui_pada TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER trg_anggota_kontak_updated_at
  BEFORE UPDATE ON public.anggota_kontak_privat
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 5c. TABEL PENGAJUAN PEMUTAKHIRAN DATA MANDIRI
CREATE TABLE IF NOT EXISTS public.pemutakhiran_anggota (
  id TEXT PRIMARY KEY,
  pengaju_uid UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  anggota_id TEXT NOT NULL REFERENCES public.anggota(id) ON DELETE CASCADE,
  nama_anggota_awal TEXT NOT NULL,
  usulan_nama_lengkap TEXT NOT NULL,
  usulan_sekolah_id TEXT NULL REFERENCES public.sekolah(id) ON DELETE SET NULL,
  usulan_nama_sekolah TEXT NOT NULL,
  usulan_jabatan TEXT NOT NULL DEFAULT '',
  usulan_bidang TEXT NOT NULL DEFAULT '',
  usulan_status_organisasi TEXT NOT NULL DEFAULT '',
  usulan_status_kepegawaian TEXT NOT NULL DEFAULT '',
  usulan_status_keaktifan TEXT NOT NULL DEFAULT '',
  usulan_telepon TEXT NOT NULL DEFAULT '',
  usulan_email TEXT NOT NULL DEFAULT '',
  usulan_foto_data_url TEXT NOT NULL DEFAULT '',
  status_verifikasi TEXT NOT NULL DEFAULT 'Menunggu verifikasi'
    CHECK (status_verifikasi IN ('Menunggu verifikasi', 'Disetujui', 'Ditolak', 'Perlu perbaikan')),
  diverifikasi_oleh TEXT NOT NULL DEFAULT '',
  catatan_pengurus TEXT NOT NULL DEFAULT '',
  dibuat_pada TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  diperbarui_pada TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_pemutakhiran_pengaju ON public.pemutakhiran_anggota (pengaju_uid);
CREATE INDEX IF NOT EXISTS idx_pemutakhiran_status ON public.pemutakhiran_anggota (status_verifikasi);

CREATE TRIGGER trg_pemutakhiran_updated_at
  BEFORE UPDATE ON public.pemutakhiran_anggota
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 6. TABEL PROGRAM KERJA & KEGIATAN RESMI
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.program_kerja (
  id TEXT PRIMARY KEY,
  jenis_item TEXT NOT NULL DEFAULT 'program'
    CHECK (jenis_item IN ('program', 'kegiatan')),
  bidang_id TEXT NULL REFERENCES public.bidang(id) ON DELETE SET NULL,
  nama_program TEXT NOT NULL,
  tujuan_dan_bentuk TEXT NOT NULL DEFAULT '',
  target_sasaran TEXT NOT NULL DEFAULT '',
  waktu_pelaksanaan TEXT NOT NULL DEFAULT '',
  tahun_peta_jalan TEXT NOT NULL DEFAULT '',
  status_pelaksanaan TEXT NOT NULL DEFAULT 'Terjadwal',
  tanggal_kegiatan TEXT NOT NULL DEFAULT '',
  waktu_mulai TEXT NOT NULL DEFAULT '',
  lokasi TEXT NOT NULL DEFAULT '',
  penanggung_jawab TEXT NOT NULL DEFAULT '',
  gambar_url TEXT NOT NULL DEFAULT '',
  lampiran_url TEXT NOT NULL DEFAULT '',
  status_publikasi TEXT NOT NULL DEFAULT 'published'
    CHECK (status_publikasi IN ('draft', 'published')),
  dibuat_pada TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  diperbarui_pada TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_program_jenis_pub ON public.program_kerja (jenis_item, status_publikasi);

CREATE TRIGGER trg_program_kerja_updated_at
  BEFORE UPDATE ON public.program_kerja
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 7. TABEL KEHADIRAN DIGITAL (+ TANDA TANGAN TERISOLASI)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.kehadiran (
  id TEXT PRIMARY KEY,
  kegiatan_id TEXT NOT NULL REFERENCES public.program_kerja(id) ON DELETE CASCADE,
  judul_kegiatan TEXT NOT NULL,
  tanggal_kegiatan TEXT NOT NULL DEFAULT '',
  anggota_id TEXT NOT NULL REFERENCES public.anggota(id) ON DELETE CASCADE,
  nama_anggota TEXT NOT NULL,
  sekolah_id TEXT NOT NULL REFERENCES public.sekolah(id) ON UPDATE CASCADE,
  nama_sekolah TEXT NOT NULL,
  status_hadir TEXT NOT NULL
    CHECK (status_hadir IN ('Hadir Luring', 'Hadir Daring', 'Izin', 'Sakit', 'Tidak Hadir')),
  catatan TEXT NOT NULL DEFAULT '',
  tanda_tangan_path TEXT NOT NULL DEFAULT '',
  pengirim_uid UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  waktu_hadir TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_kehadiran_kegiatan_anggota UNIQUE (kegiatan_id, anggota_id)
);

CREATE INDEX IF NOT EXISTS idx_kehadiran_kegiatan ON public.kehadiran (kegiatan_id);
CREATE INDEX IF NOT EXISTS idx_kehadiran_pengirim ON public.kehadiran (pengirim_uid);

CREATE TABLE IF NOT EXISTS public.kehadiran_tanda_tangan (
  kehadiran_id TEXT PRIMARY KEY REFERENCES public.kehadiran(id) ON DELETE CASCADE,
  kegiatan_id TEXT NOT NULL,
  anggota_id TEXT NOT NULL,
  data_url TEXT NOT NULL,
  pengirim_uid UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  dibuat_pada TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 8. TABEL DOKUMEN & PUSAT UNDUHAN (Pemisahan Ketat Publik vs Internal)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.dokumen (
  id TEXT PRIMARY KEY,
  judul_dokumen TEXT NOT NULL,
  kategori TEXT NOT NULL DEFAULT 'Administrasi organisasi'
    CHECK (kategori IN (
      'Formulir',
      'Administrasi organisasi',
      'Keanggotaan',
      'Surat',
      'Laporan',
      'Materi kegiatan',
      'SK & Regulasi'
    )),
  deskripsi TEXT NOT NULL DEFAULT '',
  visibilitas TEXT NOT NULL DEFAULT 'publik'
    CHECK (visibilitas IN ('publik', 'internal')),
  sumber_penyimpanan TEXT NOT NULL DEFAULT 'repo_statis'
    CHECK (sumber_penyimpanan IN ('google_drive', 'repo_statis', 'generator')),
  drive_file_id TEXT NOT NULL DEFAULT '',
  drive_folder_id TEXT NOT NULL DEFAULT '',
  storage_url TEXT NOT NULL,
  mime_type TEXT NOT NULL DEFAULT 'application/pdf',
  ekstensi_file TEXT NOT NULL DEFAULT 'PDF',
  ukuran_teks TEXT NOT NULL DEFAULT '',
  ukuran_bytes BIGINT NOT NULL DEFAULT 0,
  jumlah_unduhan INTEGER NOT NULL DEFAULT 0,
  diunggah_oleh_uid UUID NULL REFERENCES auth.users(id) ON DELETE SET NULL,
  diunggah_oleh_label TEXT NOT NULL DEFAULT 'Sekretariat MGMP',
  dibuat_pada TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  diperbarui_pada TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_dokumen_visibilitas ON public.dokumen (visibilitas, kategori);
CREATE INDEX IF NOT EXISTS idx_dokumen_drive_file ON public.dokumen (drive_file_id);

CREATE TRIGGER trg_dokumen_updated_at
  BEFORE UPDATE ON public.dokumen
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 9. TABEL PENGUMUMAN, BERITA, PROFIL & DOKUMENTASI
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.pengumuman (
  id TEXT PRIMARY KEY,
  jenis_konten TEXT NOT NULL DEFAULT 'berita'
    CHECK (jenis_konten IN ('berita', 'pengumuman', 'dokumentasi', 'profil')),
  judul TEXT NOT NULL,
  isi_konten TEXT NOT NULL DEFAULT '',
  kategori TEXT NOT NULL DEFAULT '',
  tanggal_terbit TEXT NOT NULL DEFAULT '',
  lokasi TEXT NOT NULL DEFAULT '',
  penulis TEXT NOT NULL DEFAULT 'Sekretariat MGMP',
  gambar_url TEXT NOT NULL DEFAULT '',
  lampiran_dokumen_id TEXT NULL REFERENCES public.dokumen(id) ON DELETE SET NULL,
  lampiran_url TEXT NOT NULL DEFAULT '',
  status_label TEXT NOT NULL DEFAULT '',
  status_publikasi TEXT NOT NULL DEFAULT 'published'
    CHECK (status_publikasi IN ('draft', 'published')),
  disematkan BOOLEAN NOT NULL DEFAULT FALSE,
  dibuat_pada TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  diperbarui_pada TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_pengumuman_pub ON public.pengumuman (jenis_konten, status_publikasi);

CREATE TRIGGER trg_pengumuman_updated_at
  BEFORE UPDATE ON public.pengumuman
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 10. TABEL RIWAYAT PERUBAHAN (Immutable Append-Only Audit Trail)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.riwayat_perubahan (
  id TEXT PRIMARY KEY DEFAULT 'log_' || REPLACE(gen_random_uuid()::TEXT, '-', ''),
  pelaku_uid TEXT NOT NULL,
  pelaku_email TEXT NOT NULL,
  jenis_aktivitas TEXT NOT NULL,
  tabel_terdampak TEXT NOT NULL,
  id_rekaman_terdampak TEXT NOT NULL,
  ringkasan TEXT NOT NULL,
  data_sebelum JSONB NULL,
  data_sesudah JSONB NULL,
  waktu_kejadian TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_riwayat_waktu ON public.riwayat_perubahan (waktu_kejadian DESC);
CREATE INDEX IF NOT EXISTS idx_riwayat_tabel ON public.riwayat_perubahan (tabel_terdampak);

-- ----------------------------------------------------------------------------
-- TABEL PENDUKUNG PORTAL & PENYIMPANAN TOKEN GOOGLE DRIVE (SERVER-ONLY)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.pengaturan_portal (
  id TEXT PRIMARY KEY DEFAULT 'main',
  judul_portal TEXT NOT NULL DEFAULT 'Rumah Aksara',
  nama_organisasi TEXT NOT NULL DEFAULT 'MGMP Bahasa Indonesia SMA Kota Tangerang Selatan',
  alamat_sekretariat TEXT NOT NULL DEFAULT '',
  nama_ketua TEXT NOT NULL DEFAULT 'Arie Yunitarie, M.Pd.',
  nama_sekretaris TEXT NOT NULL DEFAULT 'Nurhadi Muhammad, M.Pd.',
  nama_bendahara TEXT NOT NULL DEFAULT 'Nurul Assokhowati, M.Pd.',
  banner_pengumuman TEXT NOT NULL DEFAULT '',
  diperbarui_oleh TEXT NOT NULL DEFAULT '',
  diperbarui_pada TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.pengaturan_drive_server (
  id TEXT PRIMARY KEY DEFAULT 'main',
  drive_owner_email TEXT NOT NULL DEFAULT '',
  refresh_token_encrypted TEXT NOT NULL DEFAULT '',
  root_folder_id TEXT NOT NULL DEFAULT '',
  folder_publik_id TEXT NOT NULL DEFAULT '',
  folder_internal_id TEXT NOT NULL DEFAULT '',
  folder_arsip_id TEXT NOT NULL DEFAULT '',
  folder_backup_id TEXT NOT NULL DEFAULT '',
  folder_foto_id TEXT NOT NULL DEFAULT '',
  master_spreadsheet_id TEXT NOT NULL DEFAULT '',
  terakhir_terhubung_pada TIMESTAMPTZ NULL,
  diperbarui_oleh TEXT NOT NULL DEFAULT '',
  diperbarui_pada TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.arsip_formulir (
  id TEXT PRIMARY KEY,
  sekolah_id TEXT NOT NULL REFERENCES public.sekolah(id) ON UPDATE CASCADE,
  nama_sekolah TEXT NOT NULL,
  nomor_formulir TEXT NOT NULL,
  tanggal_dokumen TEXT NOT NULL,
  penanda_tangan_nama TEXT NOT NULL,
  penanda_tangan_nip TEXT NOT NULL DEFAULT '',
  sekretaris_nama TEXT NOT NULL DEFAULT '',
  sekretaris_nip TEXT NOT NULL DEFAULT '',
  jumlah_baris INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'Diarsipkan',
  drive_file_id TEXT NOT NULL DEFAULT '',
  drive_web_view_link TEXT NOT NULL DEFAULT '',
  dibuat_oleh UUID NULL REFERENCES auth.users(id) ON DELETE SET NULL,
  dibuat_pada TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.pesan_sekretariat (
  id TEXT PRIMARY KEY,
  pengirim_uid UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  nama TEXT NOT NULL,
  email TEXT NOT NULL,
  pesan TEXT NOT NULL,
  dibuat_pada TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- AKTIVASI ROW LEVEL SECURITY (RLS) UNTUK SELURUH TABEL
-- ============================================================================
ALTER TABLE public.pengguna_dan_hak_akses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sekolah ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bidang ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.jabatan ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.anggota ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.anggota_kontak_privat ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pemutakhiran_anggota ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.program_kerja ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.kehadiran ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.kehadiran_tanda_tangan ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.dokumen ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pengumuman ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.riwayat_perubahan ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pengaturan_portal ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pengaturan_drive_server ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.arsip_formulir ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pesan_sekretariat ENABLE ROW LEVEL SECURITY;

-- 1. pengguna_dan_hak_akses
CREATE POLICY "pengguna_baca_sendiri_atau_admin" ON public.pengguna_dan_hak_akses
  FOR SELECT USING (auth.uid() = id OR public.is_portal_pengurus());
CREATE POLICY "pengguna_daftar_mandiri_hanya_anggota" ON public.pengguna_dan_hak_akses
  FOR INSERT WITH CHECK (auth.uid() = id AND peran = 'anggota');
CREATE POLICY "admin_kelola_pengguna" ON public.pengguna_dan_hak_akses
  FOR ALL USING (public.is_portal_admin()) WITH CHECK (public.is_portal_admin());

-- 2. sekolah, 3. bidang, 4. jabatan, 5. anggota (Data Publik + Pengurus CRUD)
CREATE POLICY "publik_baca_sekolah" ON public.sekolah FOR SELECT USING (TRUE);
CREATE POLICY "pengurus_kelola_sekolah" ON public.sekolah
  FOR ALL USING (public.is_portal_pengurus()) WITH CHECK (public.is_portal_pengurus());

CREATE POLICY "publik_baca_bidang" ON public.bidang FOR SELECT USING (TRUE);
CREATE POLICY "admin_kelola_bidang" ON public.bidang
  FOR ALL USING (public.is_portal_admin()) WITH CHECK (public.is_portal_admin());

CREATE POLICY "publik_baca_jabatan" ON public.jabatan FOR SELECT USING (TRUE);
CREATE POLICY "admin_kelola_jabatan" ON public.jabatan
  FOR ALL USING (public.is_portal_admin()) WITH CHECK (public.is_portal_admin());

CREATE POLICY "publik_baca_anggota" ON public.anggota FOR SELECT USING (TRUE);
CREATE POLICY "pengurus_kelola_anggota" ON public.anggota
  FOR ALL USING (public.is_portal_pengurus()) WITH CHECK (public.is_portal_pengurus());

-- 5b. anggota_kontak_privat (PII: Pengunjung TIDAK BISA akses)
CREATE POLICY "pengurus_baca_kontak_privat" ON public.anggota_kontak_privat
  FOR SELECT USING (
    public.is_portal_pengurus() OR EXISTS (
      SELECT 1 FROM public.anggota a WHERE a.id = anggota_id AND a.pemilik_auth_id = auth.uid()
    )
  );
CREATE POLICY "pengurus_kelola_kontak_privat" ON public.anggota_kontak_privat
  FOR ALL USING (public.is_portal_pengurus()) WITH CHECK (public.is_portal_pengurus());

-- 5c. pemutakhiran_anggota
CREATE POLICY "pengaju_atau_pengurus_baca_pemutakhiran" ON public.pemutakhiran_anggota
  FOR SELECT USING (pengaju_uid = auth.uid() OR public.is_portal_pengurus());
CREATE POLICY "pengguna_kirim_pemutakhiran" ON public.pemutakhiran_anggota
  FOR INSERT WITH CHECK (pengaju_uid = auth.uid() AND status_verifikasi = 'Menunggu verifikasi');
CREATE POLICY "pengaju_perbaiki_atau_pengurus_verifikasi" ON public.pemutakhiran_anggota
  FOR UPDATE USING (
    public.is_portal_pengurus() OR (pengaju_uid = auth.uid() AND status_verifikasi = 'Perlu perbaikan')
  );

-- 6. program_kerja
CREATE POLICY "publik_baca_program_terbit" ON public.program_kerja
  FOR SELECT USING (status_publikasi = 'published' OR public.is_portal_pengurus());
CREATE POLICY "pengurus_kelola_program" ON public.program_kerja
  FOR ALL USING (public.is_portal_pengurus()) WITH CHECK (public.is_portal_pengurus());

-- 7. kehadiran & tanda_tangan
CREATE POLICY "baca_kehadiran_sendiri_atau_pengurus" ON public.kehadiran
  FOR SELECT USING (pengirim_uid = auth.uid() OR public.is_portal_pengurus());
CREATE POLICY "pengguna_isi_kehadiran" ON public.kehadiran
  FOR INSERT WITH CHECK (auth.uid() IS NOT NULL AND pengirim_uid = auth.uid());
CREATE POLICY "pengurus_kelola_kehadiran" ON public.kehadiran
  FOR DELETE USING (public.is_portal_pengurus());

CREATE POLICY "pengurus_baca_tanda_tangan" ON public.kehadiran_tanda_tangan
  FOR SELECT USING (public.is_portal_pengurus());
CREATE POLICY "pengguna_simpan_tanda_tangan" ON public.kehadiran_tanda_tangan
  FOR INSERT WITH CHECK (auth.uid() IS NOT NULL AND pengirim_uid = auth.uid());
CREATE POLICY "pengurus_hapus_tanda_tangan" ON public.kehadiran_tanda_tangan
  FOR DELETE USING (public.is_portal_pengurus());

-- 8. dokumen (Publik vs Internal dipisah keras di level database)
CREATE POLICY "publik_baca_dokumen_publik_saja" ON public.dokumen
  FOR SELECT USING (visibilitas = 'publik' OR public.is_portal_pengurus());
CREATE POLICY "pengurus_kelola_dokumen" ON public.dokumen
  FOR ALL USING (public.is_portal_pengurus()) WITH CHECK (public.is_portal_pengurus());

-- 9. pengumuman
CREATE POLICY "publik_baca_pengumuman_terbit" ON public.pengumuman
  FOR SELECT USING (status_publikasi = 'published' OR public.is_portal_pengurus());
CREATE POLICY "pengurus_kelola_pengumuman" ON public.pengumuman
  FOR ALL USING (public.is_portal_pengurus()) WITH CHECK (public.is_portal_pengurus());

-- 10. riwayat_perubahan (Append-Only)
CREATE POLICY "pengurus_baca_riwayat" ON public.riwayat_perubahan
  FOR SELECT USING (public.is_portal_pengurus());
CREATE POLICY "pengurus_catat_riwayat" ON public.riwayat_perubahan
  FOR INSERT WITH CHECK (public.is_portal_pengurus());

-- Pendukung: pengaturan_portal, arsip_formulir, pesan_sekretariat
CREATE POLICY "publik_baca_pengaturan_portal" ON public.pengaturan_portal FOR SELECT USING (TRUE);
CREATE POLICY "pengurus_ubah_pengaturan_portal" ON public.pengaturan_portal
  FOR ALL USING (public.is_portal_pengurus()) WITH CHECK (public.is_portal_pengurus());

-- PENTING: pengaturan_drive_server sengaja TIDAK diberi policy client apapun!
-- Hanya Vercel Serverless API (SUPABASE_SERVICE_ROLE_KEY) yang dapat membaca/menulis tabel ini.

CREATE POLICY "pengurus_kelola_arsip_formulir" ON public.arsip_formulir
  FOR ALL USING (public.is_portal_pengurus()) WITH CHECK (public.is_portal_pengurus());

CREATE POLICY "pengirim_baca_atau_pengurus_pesan" ON public.pesan_sekretariat
  FOR SELECT USING (pengirim_uid = auth.uid() OR public.is_portal_pengurus());
CREATE POLICY "pengguna_kirim_pesan" ON public.pesan_sekretariat
  FOR INSERT WITH CHECK (auth.uid() IS NOT NULL AND pengirim_uid = auth.uid());

-- ============================================================================
-- DATA MASTER AWAL (BIDANG & JABATAN RESMI SK 2026-2029)
-- ============================================================================
INSERT INTO public.bidang (id, kode_bidang, nama_bidang, deskripsi, urutan, periode) VALUES
  ('bid_inti', 'INTI', 'Pengurus Inti', 'Ketua, Sekretaris, dan Bendahara MGMP Bahasa Indonesia SMA Tangsel.', 0, '2026–2029'),
  ('bid_1', 'BIDANG_1', 'Bidang Kurikulum dan Pengembangan Pembelajaran', 'Bank Soal HOTS/TKA, Modul Ajar Kearifan Lokal, Peer Coaching.', 1, '2026–2029'),
  ('bid_2', 'BIDANG_2', 'Bidang Pengembangan Profesionalisme Guru', 'Workshop AI Pembelajaran, Satu Guru Satu Karya (SGSK), Sanggar Sastra Guru.', 2, '2026–2029'),
  ('bid_3', 'BIDANG_3', 'Bidang Pengembangan Media dan Teknologi Pembelajaran', 'Media Podcast & Konten Kreatif, LDBI & Festival Literasi Digital (FLDT).', 3, '2026–2029'),
  ('bid_4', 'BIDANG_4', 'Bidang Hubungan Masyarakat', 'Digitalisasi Sekretariat MGMP, Kemitraan Strategis, Rembuk Bahasa.', 4, '2026–2029')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.jabatan (id, nama_jabatan, tingkat, bidang_default_id, urutan) VALUES
  ('jab_ketua', 'Ketua', 'inti', 'bid_inti', 1),
  ('jab_sekretaris', 'Sekretaris', 'inti', 'bid_inti', 2),
  ('jab_bendahara', 'Bendahara', 'inti', 'bid_inti', 3),
  ('jab_koord_1', 'Koordinator Bidang Kurikulum dan Pengembangan Pembelajaran', 'koordinator', 'bid_1', 4),
  ('jab_ang_1', 'Anggota Bidang Kurikulum dan Pengembangan Pembelajaran', 'anggota_bidang', 'bid_1', 5),
  ('jab_koord_2', 'Koordinator Bidang Pengembangan Profesionalisme Guru', 'koordinator', 'bid_2', 6),
  ('jab_ang_2', 'Anggota Bidang Pengembangan Profesionalisme Guru', 'anggota_bidang', 'bid_2', 7),
  ('jab_koord_3', 'Koordinator Bidang Pengembangan Media dan Teknologi Pembelajaran', 'koordinator', 'bid_3', 8),
  ('jab_ang_3', 'Anggota Bidang Pengembangan Media dan Teknologi Pembelajaran', 'anggota_bidang', 'bid_3', 9),
  ('jab_koord_4', 'Koordinator Bidang Hubungan Masyarakat', 'koordinator', 'bid_4', 10),
  ('jab_ang_4', 'Anggota Bidang Hubungan Masyarakat', 'anggota_bidang', 'bid_4', 11),
  ('jab_anggota', 'Anggota MGMP', 'anggota', NULL, 12)
ON CONFLICT (id) DO NOTHING;
