# Rumah Aksara — Portal Resmi MGMP Bahasa Indonesia SMA Kota Tangerang Selatan

Portal **Rumah Aksara** sudah dikonfigurasi sebagai aplikasi web statis (*Static SPA*) yang dapat dipublikasikan **100% gratis tanpa Google Cloud Run maupun kartu kredit**.

---

## Opsi 1 (Paling Mudah & Tanpa Google Cloud): GitHub Pages / Vercel / Netlify / Cloudflare Pages

Anda tidak perlu mengaktifkan billing Google Cloud sama sekali. Gunakan tombol **GitHub** pada bilah atas AI Studio untuk menyimpan proyek ke repositori GitHub, lalu pilih salah satu layanan gratis di bawah ini:

### A. Publikasi Otomatis via GitHub Pages (Gratis Permanen)
Repositori ini sudah dilengkapi *workflow* `.github/workflows/deploy-pages.yml` serta dukungan *subpath routing* otomatis.
1. Klik tab **GitHub** di AI Studio untuk push kode ke repositori GitHub Anda.
2. Buka repositori Anda di GitHub → **Settings** → **Pages**.
3. Pada **Build and deployment → Source**, pilih **GitHub Actions**.
4. Setiap push ke `main`/`master` (atau klik **Run workflow** di tab **Actions**) otomatis mempublikasikan portal ke `https://<username>.github.io/<nama-repo>/`.

### B. Publikasi via Vercel / Netlify / Cloudflare Pages (Gratis Permanen)
Berkas konfigurasi `vercel.json`, `netlify.toml`, dan `public/_redirects` sudah tersedia.
1. Login gratis ke [Vercel](https://vercel.com), [Netlify](https://app.netlify.com), atau [Cloudflare Pages](https://pages.cloudflare.com) menggunakan akun GitHub.
2. Pilih repositori portal **Rumah Aksara** (Framework: **Vite**, Build command: `npm run build`, Output directory: `dist`).
3. Klik **Deploy** — situs langsung aktif dengan HTTPS gratis (misalnya `https://rumah-aksara.vercel.app`).

### C. Tautan Gratis Langsung di AI Studio
Klik tab **Share** di bilah atas AI Studio (di sebelah tombol *Publish*) untuk membagikan/memperbarui tautan aplikasi langsung tanpa perlu mengatur billing Google Cloud.

> **Penting untuk Login Pengurus:** Jika Anda menggunakan domain baru (`.github.io`, `.vercel.app`, `.netlify.app`, atau `.pages.dev`), tambahkan domain tersebut di **Firebase Console → Authentication → Settings → Authorized domains** (serta pada *Authorized JavaScript origins* OAuth jika memakai integrasi Google Drive/Sheets).

---

## Opsi 2: Publikasi Gratis via Firebase Hosting (Paket Spark — Tanpa Billing)

- **ID Proyek Firebase**: `oval-bricolage-472200-g2` (`.firebaserc` & `firebase-applet-config.json`)
- **ID Database Firestore**: `ai-studio-38e036e7-4ae8-45d3-8ca0-18f1eca10e18`
- **Output Build**: `dist/` (`firebase.json`)
- **Alamat Publik**: `https://oval-bricolage-472200-g2.web.app`

### Langkah-langkah CLI

1. **Instal Firebase CLI & Dependensi**
   ```bash
   npm install -g firebase-tools
   npm install
   ```
2. **Verifikasi Kode & Bangun Produksi**
   ```bash
   npm run lint
   npm run build
   ```
3. **Login & Pilih Proyek**
   ```bash
   firebase login
   firebase use oval-bricolage-472200-g2
   ```
4. **Deploy Hosting & Aturan Firestore**
   ```bash
   npm run deploy:firebase
   ```
   *(Menjalankan `npm run build && firebase deploy --only hosting,firestore:rules`)*.

---

## Catatan Keamanan

Sebelum membagikan portal secara luas, tinjau kembali berkas `firestore.rules` dan `firebase-blueprint.json` agar kebijakan akses data sesuai dengan kebutuhan organisasi MGMP.
