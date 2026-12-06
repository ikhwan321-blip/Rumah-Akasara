# Rumah Aksara — Portal Resmi MGMP Bahasa Indonesia SMA Kota Tangerang Selatan

Portal **Rumah Aksara** mendukung dua mode penyimpanan basis data (dual-mode) agar portal tetap aktif 100% tanpa gangguan sementara migrasi ke **Supabase PostgreSQL + Google Drive Server Permanen (Refresh Token)** disiapkan:

1. **Mode Aktif Bawaan (Firebase Firestore + Vercel Static/Serverless)**: Berjalan langsung tanpa konfigurasi tambahan.
2. **Mode Produksi Relasional Penuh (Supabase PostgreSQL + Vercel Serverless + Google Drive Server Vault)**: Mengaktifkan 10 tabel relasional dengan Row Level Security (RLS), pemisahan dokumen **Publik vs Internal**, serta unduhan Google Drive publik tanpa perlu login pengunjung.

---

## Arsitektur Migrasi ke Supabase & Google Drive Server

### Langkah 1: Ekspor Cadangan Lengkap (Backup JSON)
1. Buka **Dashboard Administrator** (`/admin`) → tab **Ringkasan & Audit PDF**.
2. Klik tombol **Unduh Backup Lengkap JSON** untuk menyimpan seluruh 102 entri anggota, kontak privat, foto profil, 49 sekolah, dokumen, kehadiran, dan pengaturan ke berkas `rumah-aksara-full-backup-YYYY-MM-DD.json`.

### Langkah 2: Buat Proyek & Jalankan Skema SQL Supabase
1. Buat proyek gratis di [Supabase](https://supabase.com).
2. Buka **SQL Editor** di dashboard Supabase, lalu tempel dan jalankan seluruh isi berkas `supabase/migrations/001_initial_schema.sql`.
3. Aktifkan **Google Provider** di **Authentication → Providers → Google**, lalu salin nilai **Project URL**, **anon public key**, dan **service_role secret key**.

### Langkah 3: Konfigurasi OAuth Google Drive Server (Refresh Token Permanen)
1. Buka **Google Cloud Console → APIs & Services → Credentials** dan buat **OAuth 2.0 Client ID (Web application)** (aktifkan **Google Drive API** dan **Google Sheets API**).
2. Daftarkan **Authorized redirect URIs** berikut pada OAuth Client ID Anda:
   - `https://<domain-vercel-anda>/api/drive/oauth-callback`
   - `http://localhost:3000/api/drive/oauth-callback` (untuk pengembangan lokal)
3. Siapkan kunci enkripsi 32-byte (64 karakter hex) untuk mengacak token di database server:
   ```bash
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   ```

### Langkah 4: Atur Environment Variables & Jalankan Skrip Migrasi
Salin `.env.example` ke `.env.local` (dan tambahkan variabel yang sama di **Vercel → Project Settings → Environment Variables**):
- `VITE_SUPABASE_URL` & `SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY` *(khusus server & skrip CLI, jangan pernah gunakan prefiks `VITE_`)*
- `GOOGLE_OAUTH_CLIENT_ID`
- `GOOGLE_OAUTH_CLIENT_SECRET`
- `GOOGLE_OAUTH_REDIRECT_URI`
- `DRIVE_TOKEN_ENCRYPTION_KEY`

Jalankan skrip migrasi idempoten dari komputer Anda:
```bash
npm install
npx tsx scripts/migrate-to-supabase.ts --backup=./rumah-aksara-full-backup-YYYY-MM-DD.json
```
*(Atau jalankan `npx tsx scripts/migrate-to-supabase.ts` untuk mengisi langsung dari sumber resmi 102 anggota & 49 sekolah).*

### Langkah 5: Hubungkan Drive Server Satu Kali & Deploy ke Vercel
1. Deploy proyek ke **Vercel** (`npm run build`, framework Vite; rute `/api/*` otomatis berjalan sebagai Vercel Serverless Functions).
2. Login ke `/admin` menggunakan akun Ketua/Admin, lalu klik **Hubungkan Server Drive Permanen** pada tab **Ringkasan** atau **Pusat Dokumen**.
3. Setelah terhubung, dokumen yang diunggah dengan visibilitas **Publik** otomatis dapat diunduh seluruh pengunjung di `/unduhan` tanpa perlu login Google.

---

## Publikasi Gratis Lainnya (Tanpa Billing Google Cloud)
- **GitHub Pages**: Workflow `.github/workflows/deploy-pages.yml` tersedia pada repositori.
- **Firebase Hosting (Paket Spark)**: Jalankan `npm run deploy:firebase`.
