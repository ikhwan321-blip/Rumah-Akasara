import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  Building2,
  CalendarDays,
  ClipboardCheck,
  Download,
  FileSpreadsheet,
  FileText,
  FolderArchive,
  GraduationCap,
  MapPin,
  PenLine,
  UserCheck,
  Users,
} from 'lucide-react';
import { usePortal } from '../context/PortalContext';
import { MemberAvatar } from '../components/MemberAvatar';
import {
  buildSchoolGoogleMapsUrl,
  buildSecretariatGoogleMapsUrl,
  OFFICIAL_ORG_IDENTITY,
  resolveSecretariatAddress,
} from '../lib/officialSeedData';

const ARCHIVE_IMAGE = '/src/assets/images/aksara_literasi_archive_1795830838765.jpg';

const PROGRAM_HIGHLIGHTS = [
  {
    code: '01',
    category: 'Kurikulum & Asesmen',
    title: 'Bedah Soal TKA & Pengembangan Kurikulum',
    description:
      'Kajian instrumen asesmen literasi membaca, penyelarasan perangkat ajar Kurikulum Merdeka, serta penguatan kompetensi pedagogik guru Bahasa Indonesia SMA.',
    to: '/program',
    cta: 'Lihat Program Kerja',
    icon: GraduationCap,
  },
  {
    code: '02',
    category: 'Basis Data Anggota',
    title: 'Direktori Anggota & Pemetaan Sekolah',
    description:
      'Basis data resmi 102 guru Bahasa Indonesia SMA negeri dan swasta se-Kota Tangerang Selatan lengkap dengan struktur bidang dan tautan lokasi sekolah.',
    to: '/direktori',
    cta: 'Jelajahi Direktori',
    icon: Users,
  },
  {
    code: '03',
    category: 'Presensi Pertemuan',
    title: 'Kehadiran Digital Kegiatan',
    description:
      'Sistem pencatatan kehadiran peserta musyawarah, lokakarya, dan forum ilmiah MGMP secara daring yang terintegrasi langsung dengan rekapitulasi sekretariat.',
    to: '/kehadiran',
    cta: 'Isi Kehadiran Digital',
    icon: UserCheck,
  },
  {
    code: '04',
    category: 'Administrasi & Tata Persuratan',
    title: 'Pusat Arsip & Formulir Resmi A4',
    description:
      'Layanan unduh SK kepengurusan, program kerja, serta generator formulir konfirmasi keaktifan resmi ber-kop Dinas Pendidikan dan Kebudayaan Provinsi Banten.',
    to: '/formulir-keaktifan',
    cta: 'Buka Formulir & Arsip',
    icon: FolderArchive,
  },
] as const;

export function HomePage() {
  const { members, schools, contentItems, documents, portalSettings, isUsingSeedFallback } =
    usePortal();

  const stats = useMemo(() => {
    const verifiedCount = members.filter((m) => m.verificationStatus === 'Disetujui').length;
    const identifiedSchools = schools.filter((s) => !s.isUnidentified).length;
    return [
      {
        label: 'Entri anggota tercatat',
        value: members.length,
        note: isUsingSeedFallback
          ? 'Sumber PDF Daftar Anggota (102 entri)'
          : 'Tersinkron dengan basis data',
        to: '/direktori',
        ariaLabel: `Buka Direktori Anggota (${members.length} entri anggota tercatat)`,
      },
      {
        label: 'Nama terverifikasi',
        value: verifiedCount,
        note: 'Terverifikasi pengurus',
        to: '/admin?tab=verifikasi',
        ariaLabel: `Buka Panel Verifikasi Anggota (${verifiedCount} nama terverifikasi)`,
      },
      {
        label: 'Sekolah teridentifikasi',
        value: identifiedSchools,
        note: 'Satuan pendidikan sumber PDF',
        to: '/sekolah?category=IDENTIFIED',
        ariaLabel: `Buka Data Sekolah (${identifiedSchools} sekolah teridentifikasi)`,
      },
      {
        label: 'Dokumen & formulir resmi',
        value: documents.length,
        note: 'Siap unduh dan cetak A4',
        to: '/unduhan',
        ariaLabel: `Buka Dokumen & Formulir Resmi (${documents.length} dokumen tersedia)`,
      },
    ];
  }, [members, schools, documents, isUsingSeedFallback]);

  const publishedActivitiesAndNews = useMemo(
    () =>
      contentItems.filter(
        (c) => c.contentType === 'kegiatan' || c.contentType === 'berita'
      ),
    [contentItems]
  );

  const previewMembers = useMemo(() => members.slice(0, 4), [members]);

  const chairDisplay =
    portalSettings?.chairpersonName || OFFICIAL_ORG_IDENTITY.defaultChairName;
  const secretaryDisplay =
    portalSettings?.secretaryName || OFFICIAL_ORG_IDENTITY.defaultSecretaryName;

  const chairMember = useMemo(
    () => members.find((m) => m.positionName === 'Ketua') || null,
    [members]
  );
  const secretaryMember = useMemo(
    () => members.find((m) => m.positionName === 'Sekretaris') || null,
    [members]
  );

  const secretariatAddress = resolveSecretariatAddress(portalSettings?.secretariatAddress);
  const secretariatMapsUrl = buildSecretariatGoogleMapsUrl(portalSettings?.secretariatAddress);

  return (
    <div className="overflow-x-hidden">
      {/* HERO TRANSPARAN OVER PERMANENT FIXED PHOTO BACKGROUND */}
      <section className="relative min-h-[540px] text-[#F8F5ED] sm:min-h-[600px] lg:min-h-[650px]">
        {/* Gradasi gelap terarah: pekat di sisi kiri untuk teks, jernih di tengah-kanan agar wajah guru terlihat jelas */}
        <div
          className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#0B1728]/92 via-[#13253F]/62 to-transparent sm:via-[#13253F]/44 lg:via-[#13253F]/36"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0B1728]/55 via-transparent to-[#0B1728]/20"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute inset-x-0 bottom-0 h-[2px] bg-gradient-to-r from-[#C6A46A] via-[#E5C895]/80 to-transparent"
          aria-hidden="true"
        />

        <div className="relative z-10 mx-auto flex min-h-[540px] max-w-[1360px] items-center px-5 py-14 sm:min-h-[600px] lg:min-h-[650px] lg:px-10 lg:py-20">
          <div className="max-w-xl">
            <p className="inline-flex items-center gap-2.5 text-[11px] font-bold uppercase tracking-[0.22em] text-[#E5C895] drop-shadow-xs">
              <span className="h-px w-7 bg-[#C6A46A]" aria-hidden="true" />
              PORTAL RESMI · {OFFICIAL_ORG_IDENTITY.organizationShort}
            </p>

            <h1 className="mt-4 font-serif text-4xl font-semibold leading-[1.06] tracking-[-0.02em] text-white drop-shadow-md sm:text-5xl lg:text-6xl [text-wrap:balance]">
              RUMAH AKSARA
            </h1>

            <p className="mt-3.5 text-base font-medium leading-relaxed text-[#F1F5F9] drop-shadow-xs sm:text-xl">
              Portal MGMP Bahasa Indonesia SMA Kota Tangerang Selatan
            </p>

            <p className="mt-2 font-serif text-sm italic tracking-wide text-[#E5C895] sm:text-base">
              “Menembus Batas Literasi, Menggerakkan Generasi”
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3.5">
              <Link
                to="/direktori"
                className="inline-flex h-12 items-center gap-2.5 rounded-xl bg-[#C6A46A] px-6 text-sm font-bold text-[#0E1C30] shadow-lg transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#E5C895]"
              >
                Jelajahi Direktori Anggota
                <ArrowRight className="size-4" />
              </Link>
              <Link
                to="/kehadiran"
                className="inline-flex h-12 items-center gap-2.5 rounded-xl border border-white/40 bg-[#0E1C30]/60 px-6 text-sm font-semibold text-white backdrop-blur-md transition-colors duration-200 hover:border-[#E5C895] hover:bg-[#172B46]/85"
              >
                <UserCheck className="size-4 text-[#E5C895]" />
                Kehadiran Digital
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* KONTEN GLASSMORPHISM DI ATAS BACKGROUND FOTO PERMANEN */}
      <div className="relative z-10 space-y-12 bg-[#0E1C30]/28 pb-16 pt-8 lg:space-y-16 lg:pb-20">
        {/* PANEL STATISTIK INSTITUSI */}
        <section className="mx-auto max-w-[1360px] px-5 lg:px-10">
          <nav
            aria-label="Pintasan statistik portal"
            className="glass-panel-cream grid grid-cols-2 divide-x divide-y divide-[#172B46]/10 overflow-hidden rounded-2xl sm:grid-cols-4 sm:divide-y-0"
          >
            {stats.map((stat) => (
              <Link
                key={stat.label}
                to={stat.to}
                aria-label={stat.ariaLabel}
                className="group relative block p-5 transition-all duration-200 hover:bg-white/55 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#172B46] md:p-7"
              >
                <span
                  className="pointer-events-none absolute inset-x-0 top-0 h-[3px] origin-left scale-x-0 bg-[#C6A46A] transition-transform duration-300 ease-out group-hover:scale-x-100"
                  aria-hidden="true"
                />
                <div className="flex items-start justify-between gap-2">
                  <p className="font-serif text-3xl font-semibold tracking-tight text-[#172B46] tabular-nums md:text-4xl">
                    {stat.value}
                  </p>
                  <ArrowRight
                    className="mt-1 size-4 text-[#8C6D3B] transition-transform duration-200 group-hover:translate-x-0.5 group-hover:text-[#172B46]"
                    aria-hidden="true"
                  />
                </div>
                <p className="mt-2.5 text-xs font-bold uppercase tracking-[0.12em] text-[#172B46]">
                  {stat.label}
                </p>
                <p className="mt-1 text-xs text-[#475569]">{stat.note}</p>
              </Link>
            ))}
          </nav>
        </section>

        {/* 01. PROFIL & SAMBUTAN SINGKAT ORGANISASI */}
        <section className="mx-auto max-w-[1360px] px-5 lg:px-10">
          <div className="grid gap-6 lg:grid-cols-12 lg:items-stretch">
            <div className="glass-panel flex flex-col justify-between rounded-[1.5rem] p-7 md:p-9 lg:col-span-7">
              <div>
                <p className="inline-flex items-center gap-2.5 text-[11px] font-bold uppercase tracking-[0.2em] text-[#9A7437]">
                  <span className="h-px w-6 bg-[#C6A46A]" aria-hidden="true" />
                  01 · Profil &amp; Sambutan Organisasi
                </p>
                <h2 className="mt-3 font-serif text-3xl font-semibold leading-[1.15] tracking-[-0.02em] text-[#172B46] sm:text-4xl [text-wrap:balance]">
                  Wadah resmi kolaborasi, mutu pembelajaran, dan tata kelola guru Bahasa Indonesia SMA.
                </h2>
                <p className="mt-4 max-w-2xl text-sm leading-relaxed text-[#334155] sm:text-base">
                  Rumah Aksara menghimpun 102 pendidik Bahasa Indonesia SMA se-Kota Tangerang Selatan
                  di bawah naungan {OFFICIAL_ORG_IDENTITY.department}{' '}
                  {OFFICIAL_ORG_IDENTITY.provinceGov}. Portal ini memusatkan direktori anggota,
                  pemetaan satuan pendidikan, presensi kegiatan, pemutakhiran data mandiri, hingga
                  layanan persuratan dan arsip resmi MGMP.
                </p>

                <div className="mt-7 grid gap-4 sm:grid-cols-2">
                  <div className="flex items-center gap-4 rounded-xl border border-[#172B46]/10 bg-white/75 p-4">
                    <MemberAvatar
                      memberId={chairMember?.id || 'chair'}
                      fullName={chairDisplay}
                      photoUrl={chairMember?.photoUrl}
                      size="md"
                    />
                    <div className="min-w-0">
                      <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#9A7437]">
                        Ketua MGMP
                      </p>
                      <p className="mt-0.5 truncate font-serif text-base font-semibold text-[#172B46]">
                        {chairDisplay}
                      </p>
                      <p className="text-xs text-[#475569]">
                        Periode 2026–2029 · SMAN 6 Tangerang Selatan
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-4 rounded-xl border border-[#172B46]/10 bg-white/75 p-4">
                    <MemberAvatar
                      memberId={secretaryMember?.id || 'secretary'}
                      fullName={secretaryDisplay}
                      photoUrl={secretaryMember?.photoUrl}
                      size="md"
                    />
                    <div className="min-w-0">
                      <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#9A7437]">
                        Sekretaris MGMP
                      </p>
                      <p className="mt-0.5 truncate font-serif text-base font-semibold text-[#172B46]">
                        {secretaryDisplay}
                      </p>
                      <p className="text-xs text-[#475569]">
                        Periode 2026–2029 · SMAN 10 Tangerang Selatan
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              <div className="mt-7 flex flex-wrap items-center gap-6 border-t border-[#172B46]/10 pt-5 text-sm font-semibold">
                <Link
                  to="/profil"
                  className="inline-flex items-center gap-2 text-[#172B46] transition-colors hover:text-[#9A7437]"
                >
                  Baca Visi, Misi &amp; Profil Lengkap
                  <ArrowRight className="size-4" />
                </Link>
                <Link
                  to="/struktur"
                  className="inline-flex items-center gap-2 text-[#475569] transition-colors hover:text-[#172B46]"
                >
                  Struktur Kepengurusan 2026–2029
                  <ArrowRight className="size-4" />
                </Link>
              </div>
            </div>

            <div className="flex flex-col gap-5 lg:col-span-5">
              <div className="glass-panel-navy rounded-[1.5rem] p-7 text-white">
                <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#E5C895]">
                  {OFFICIAL_ORG_IDENTITY.secretariatTitle}
                </p>
                <h3 className="mt-2.5 font-serif text-2xl font-semibold leading-snug text-white">
                  {OFFICIAL_ORG_IDENTITY.secretariatSchool}
                </h3>
                <p className="mt-1 text-xs text-[#CBD5E1]">
                  {OFFICIAL_ORG_IDENTITY.provinceGov} · {OFFICIAL_ORG_IDENTITY.department}
                </p>
                <a
                  href={secretariatMapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group mt-4 inline-flex items-start gap-2.5 text-xs leading-relaxed text-[#E2E8F0] transition-colors hover:text-white"
                >
                  <MapPin className="mt-0.5 size-4 shrink-0 text-[#C6A46A]" />
                  <span className="decoration-[#C6A46A] underline-offset-4 group-hover:underline">
                    {secretariatAddress}
                  </span>
                </a>
                <div className="mt-6 flex flex-wrap gap-4 border-t border-white/15 pt-4 text-xs font-semibold">
                  <Link
                    to="/kontak"
                    className="inline-flex items-center gap-1.5 text-[#E5C895] hover:text-white"
                  >
                    Hubungi Sekretariat <ArrowRight className="size-3.5" />
                  </Link>
                </div>
              </div>

              <div className="glass-panel-cream flex-1 rounded-[1.5rem] p-6">
                <div className="flex items-center justify-between border-b border-[#172B46]/10 pb-3.5">
                  <span className="text-xs font-bold uppercase tracking-[0.16em] text-[#172B46]">
                    Tautan Kelembagaan
                  </span>
                  <BookOpen className="size-4 text-[#9A7437]" />
                </div>
                <div className="mt-3 divide-y divide-[#172B46]/10 text-sm font-medium">
                  <Link
                    to="/profil"
                    className="flex items-center justify-between py-3 text-[#172B46] transition-colors hover:text-[#9A7437]"
                  >
                    <span>Profil &amp; Visi Misi Organisasi</span>
                    <ArrowRight className="size-4 text-[#64748B]" />
                  </Link>
                  <Link
                    to="/struktur"
                    className="flex items-center justify-between py-3 text-[#172B46] transition-colors hover:text-[#9A7437]"
                  >
                    <span>Struktur Kepengurusan</span>
                    <ArrowRight className="size-4 text-[#64748B]" />
                  </Link>
                  <Link
                    to="/program"
                    className="flex items-center justify-between py-3 text-[#172B46] transition-colors hover:text-[#9A7437]"
                  >
                    <span>Program Kerja MGMP</span>
                    <ArrowRight className="size-4 text-[#64748B]" />
                  </Link>
                  <Link
                    to="/sekolah"
                    className="flex items-center justify-between pt-3 text-[#172B46] transition-colors hover:text-[#9A7437]"
                  >
                    <span>Direktori Satuan Pendidikan SMA</span>
                    <ArrowRight className="size-4 text-[#64748B]" />
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 02. SOROTAN PROGRAM & LAYANAN UTAMA */}
        <section className="mx-auto max-w-[1360px] px-5 lg:px-10">
          <div className="glass-panel-cream flex flex-col justify-between gap-4 rounded-[1.5rem] p-6 md:flex-row md:items-end md:p-8">
            <div className="max-w-2xl">
              <p className="inline-flex items-center gap-2.5 text-[11px] font-bold uppercase tracking-[0.2em] text-[#9A7437]">
                <span className="h-px w-6 bg-[#C6A46A]" aria-hidden="true" />
                02 · Program &amp; Layanan Utama
              </p>
              <h2 className="mt-2 font-serif text-3xl font-semibold leading-[1.15] tracking-[-0.02em] text-[#172B46] sm:text-4xl [text-wrap:balance]">
                Pilar kerja peningkatan mutu literasi dan layanan administrasi digital.
              </h2>
            </div>
            <Link
              to="/program"
              className="inline-flex shrink-0 items-center gap-2 text-sm font-semibold text-[#172B46] transition-colors hover:text-[#9A7437]"
            >
              Seluruh Program Kerja <ArrowRight className="size-4" />
            </Link>
          </div>

          <div className="mt-6 grid gap-5 md:grid-cols-2 lg:grid-cols-4">
            {PROGRAM_HIGHLIGHTS.map((item) => {
              const Icon = item.icon;
              return (
                <article
                  key={item.code}
                  className="glass-panel group flex flex-col justify-between rounded-2xl p-6 transition-all duration-200 hover:-translate-y-0.5 hover:bg-white/92"
                >
                  <div>
                    <div className="flex items-center justify-between border-b border-[#172B46]/10 pb-4">
                      <span className="font-mono text-xs font-semibold text-[#9A7437] tabular-nums">
                        {item.code} · {item.category}
                      </span>
                      <Icon className="size-5 text-[#172B46]" aria-hidden="true" />
                    </div>
                    <h3 className="mt-5 font-serif text-xl font-semibold leading-snug text-[#172B46]">
                      {item.title}
                    </h3>
                    <p className="mt-3 text-sm leading-relaxed text-[#334155]">
                      {item.description}
                    </p>
                  </div>
                  <div className="mt-6 border-t border-[#172B46]/10 pt-4">
                    <Link
                      to={item.to}
                      className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.1em] text-[#172B46] transition-colors group-hover:text-[#9A7437]"
                    >
                      {item.cta}
                      <ArrowRight className="size-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        {/* 03. WARTA, AGENDA & PUBLIKASI KEGIATAN */}
        <section className="mx-auto max-w-[1360px] px-5 lg:px-10">
          <div className="glass-panel-cream flex flex-col justify-between gap-4 rounded-[1.5rem] p-6 md:flex-row md:items-end md:p-8">
            <div>
              <p className="inline-flex items-center gap-2.5 text-[11px] font-bold uppercase tracking-[0.2em] text-[#9A7437]">
                <span className="h-px w-6 bg-[#C6A46A]" aria-hidden="true" />
                03 · Warta &amp; Agenda Kegiatan
              </p>
              <h2 className="mt-2 font-serif text-3xl font-semibold leading-[1.15] tracking-[-0.02em] text-[#172B46] sm:text-4xl">
                Informasi resmi, lokakarya, dan publikasi MGMP.
              </h2>
            </div>
            <div className="flex flex-wrap gap-5 text-sm font-semibold">
              <Link
                to="/kegiatan"
                className="inline-flex items-center gap-2 text-[#172B46] transition-colors hover:text-[#9A7437]"
              >
                <CalendarDays className="size-4 text-[#C6A46A]" />
                Agenda Kegiatan
              </Link>
              <Link
                to="/berita"
                className="inline-flex items-center gap-2 text-[#172B46] transition-colors hover:text-[#9A7437]"
              >
                Informasi &amp; Berita <ArrowRight className="size-4" />
              </Link>
            </div>
          </div>

          {publishedActivitiesAndNews.length === 0 ? (
            <div className="glass-panel mt-6 grid overflow-hidden rounded-[1.5rem] md:grid-cols-[1.25fr_.75fr]">
              <div className="flex flex-col justify-center p-8 lg:p-10">
                <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#9A7437]">
                  Status Publikasi Resmi · Arsip Terbuka
                </p>
                <h3 className="mt-3 font-serif text-2xl font-semibold leading-snug text-[#172B46] sm:text-3xl">
                  Dokumentasi kegiatan dan berita resmi terverifikasi pengurus.
                </h3>
                <p className="mt-3 max-w-xl text-sm leading-relaxed text-[#334155]">
                  Sesuai standar keterbukaan informasi Rumah Aksara, halaman ini menampilkan
                  agenda musyawarah, bedah soal TKA, dan berita resmi yang telah diterbitkan
                  melalui panel pengurus.
                </p>
                <div className="mt-7 flex flex-wrap gap-3">
                  <Link
                    to="/program"
                    className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#172B46] px-5 text-xs font-semibold text-white transition-colors hover:bg-[#0E1C30]"
                  >
                    Buka Program Kerja &amp; Referensi
                    <ArrowRight className="size-3.5" />
                  </Link>
                  <Link
                    to="/dokumentasi"
                    className="inline-flex h-10 items-center gap-2 rounded-xl border border-[#172B46]/20 bg-white/80 px-5 text-xs font-semibold text-[#172B46] transition-colors hover:border-[#172B46]"
                  >
                    Galeri Dokumentasi
                  </Link>
                </div>
              </div>
              <div className="min-h-[240px] border-t border-white/50 md:border-l md:border-t-0">
                <img
                  src={ARCHIVE_IMAGE}
                  alt="Ilustrasi arsip literasi dan kegiatan Rumah Aksara"
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
              </div>
            </div>
          ) : (
            <div className="mt-6 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
              {publishedActivitiesAndNews.slice(0, 3).map((item) => (
                <article
                  key={item.id}
                  className="glass-panel flex flex-col justify-between rounded-2xl p-6 transition-all duration-200 hover:-translate-y-0.5 hover:bg-white/92"
                >
                  <div>
                    <div className="flex items-center gap-2 text-xs text-[#475569]">
                      <span className="font-bold uppercase tracking-wider text-[#9A7437]">
                        {item.category || item.contentType}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{item.eventDate || 'Tanggal menyusul'}</span>
                    </div>
                    <h3 className="mt-3 font-serif text-xl font-semibold leading-snug text-[#172B46]">
                      {item.title}
                    </h3>
                    <p className="mt-3 line-clamp-3 text-sm leading-relaxed text-[#334155]">
                      {item.content}
                    </p>
                  </div>
                  <Link
                    to={item.contentType === 'berita' ? '/berita' : '/kegiatan'}
                    className="mt-6 inline-flex items-center gap-2 text-xs font-bold text-[#172B46] hover:text-[#9A7437]"
                  >
                    Baca selengkapnya <ArrowRight className="size-3.5" />
                  </Link>
                </article>
              ))}
            </div>
          )}
        </section>

        {/* 04. PRATINJAU DIREKTORI ANGGOTA & LAYANAN MANDIRI */}
        <section className="mx-auto max-w-[1360px] px-5 lg:px-10">
          <div className="glass-panel-cream flex flex-col justify-between gap-6 rounded-[1.5rem] p-6 md:flex-row md:items-end md:p-8">
            <div>
              <p className="inline-flex items-center gap-2.5 text-[11px] font-bold uppercase tracking-[0.2em] text-[#9A7437]">
                <span className="h-px w-6 bg-[#C6A46A]" aria-hidden="true" />
                04 · Direktori Anggota &amp; Data Sekolah
              </p>
              <h2 className="mt-2 font-serif text-3xl font-semibold leading-[1.15] tracking-[-0.02em] text-[#172B46] sm:text-4xl">
                Data keanggotaan terverifikasi bersumber dokumen resmi.
              </h2>
              <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#334155]">
                Seluruh {members.length} entri nama, gelar akademik, satuan pendidikan asal, dan
                jabatan kepengurusan disajikan akurat tanpa penambahan data fiktif.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link
                to="/direktori"
                className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#172B46] px-5 text-xs font-semibold text-white transition-colors hover:bg-[#0E1C30]"
              >
                <Users className="size-4" /> Buka Direktori ({members.length})
              </Link>
              <Link
                to="/sekolah"
                className="inline-flex h-11 items-center gap-2 rounded-xl border border-[#172B46]/20 bg-white/80 px-5 text-xs font-semibold text-[#172B46] transition-colors hover:border-[#172B46]"
              >
                <Building2 className="size-4" /> Data Sekolah
              </Link>
            </div>
          </div>

          <div className="mt-6 grid gap-5 md:grid-cols-2 lg:grid-cols-4">
            {previewMembers.map((member) => (
              <div
                key={member.id}
                className="glass-panel flex flex-col justify-between rounded-2xl p-5 transition-colors hover:bg-white/92"
              >
                <div>
                  <div className="flex items-start justify-between gap-2 text-[11px] text-[#475569]">
                    <span className="font-bold uppercase tracking-wider text-[#9A7437]">
                      {member.divisionName || 'Keanggotaan Umum'}
                    </span>
                    <span className="text-right font-semibold text-[#172B46]">
                      {member.positionName}
                    </span>
                  </div>
                  <div className="mt-4 flex items-center gap-3">
                    <MemberAvatar
                      memberId={member.id}
                      fullName={member.fullName}
                      photoUrl={member.photoUrl}
                      size="sm"
                    />
                    <h3 className="min-w-0 font-serif text-lg font-semibold leading-snug text-[#172B46]">
                      {member.fullName}
                    </h3>
                  </div>
                  <p className="mt-3 flex items-start gap-2 text-xs text-[#334155]">
                    <MapPin className="mt-0.5 size-3.5 shrink-0 text-[#C6A46A]" />
                    {member.isSchoolMissing ? (
                      <span>Belum tersedia</span>
                    ) : (
                      <a
                        href={buildSchoolGoogleMapsUrl(member.schoolName)}
                        target="_blank"
                        rel="noopener noreferrer"
                        title={`Buka lokasi ${member.schoolName} di Google Maps`}
                        className="decoration-[#C6A46A] underline-offset-4 hover:text-[#172B46] hover:underline"
                      >
                        {member.schoolName}
                      </a>
                    )}
                  </p>
                </div>
                <p className="mt-4 border-t border-[#172B46]/10 pt-3 text-[11px] font-medium text-[#475569]">
                  {member.organizationStatus || 'Anggota MGMP'} · {member.verificationStatus}
                </p>
              </div>
            ))}
          </div>

          {/* Layanan Mandiri Anggota */}
          <div className="mt-6 grid gap-6 lg:grid-cols-2">
            <div className="glass-panel-navy rounded-[1.5rem] p-8 text-white">
              <div className="flex items-center justify-between border-b border-white/15 pb-4">
                <span className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#E5C895]">
                  Layanan Mandiri · Pemutakhiran
                </span>
                <PenLine className="size-5 text-[#C6A46A]" />
              </div>
              <h3 className="mt-5 font-serif text-2xl font-semibold leading-snug sm:text-3xl">
                Pemutakhiran Data Anggota
              </h3>
              <p className="mt-3 text-sm leading-relaxed text-[#CBD5E1]">
                Anggota dapat memilih data dirinya dari basis data, memeriksa informasi yang
                tercatat, lalu mengajukan pembaruan nama, asal sekolah, status kepegawaian, dan
                kontak untuk diverifikasi pengurus.
              </p>
              <div className="mt-7 flex flex-wrap gap-3">
                <Link
                  to="/pemutakhiran"
                  className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#C6A46A] px-5 text-xs font-bold text-[#0E1C30] transition-colors hover:bg-[#E5C895]"
                >
                  Ajukan Pemutakhiran Data <ArrowRight className="size-4" />
                </Link>
                <Link
                  to="/kehadiran"
                  className="inline-flex h-11 items-center gap-2 rounded-xl border border-white/25 px-5 text-xs font-semibold text-white transition-colors hover:bg-white/10"
                >
                  Isi Kehadiran Digital
                </Link>
              </div>
            </div>

            <div className="glass-panel rounded-[1.5rem] p-8">
              <div className="flex items-center justify-between border-b border-[#172B46]/10 pb-4">
                <span className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#9A7437]">
                  Administrasi Resmi · Formulir A4
                </span>
                <ClipboardCheck className="size-5 text-[#172B46]" />
              </div>
              <h3 className="mt-5 font-serif text-2xl font-semibold leading-snug text-[#172B46] sm:text-3xl">
                Formulir Konfirmasi Keaktifan (A4)
              </h3>
              <p className="mt-3 text-sm leading-relaxed text-[#334155]">
                Cetak, unduh PDF atau DOCX resmi ber-kop Dinas Pendidikan dan Kebudayaan Provinsi
                Banten — MGMP Bahasa Indonesia SMA Kota Tangerang Selatan berdasarkan sekolah asal.
              </p>
              <div className="mt-7 flex flex-wrap gap-3">
                <Link
                  to="/formulir-keaktifan"
                  className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#172B46] px-5 text-xs font-semibold text-white transition-colors hover:bg-[#0E1C30]"
                >
                  Buka Generator Formulir <ArrowRight className="size-4" />
                </Link>
                <Link
                  to="/unduhan"
                  className="inline-flex h-11 items-center gap-2 rounded-xl border border-[#172B46]/20 bg-white/75 px-5 text-xs font-semibold text-[#172B46] transition-colors hover:border-[#172B46]"
                >
                  <Download className="size-4" /> Pusat Unduhan
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* 05. DOKUMEN RESMI ORGANISASI SIAP UNDUH */}
        <section className="mx-auto max-w-[1360px] px-5 lg:px-10">
          <div className="glass-panel-cream flex flex-col justify-between gap-4 rounded-[1.5rem] p-6 md:flex-row md:items-end md:p-8">
            <div>
              <p className="inline-flex items-center gap-2.5 text-[11px] font-bold uppercase tracking-[0.2em] text-[#9A7437]">
                <span className="h-px w-6 bg-[#C6A46A]" aria-hidden="true" />
                05 · Pusat Dokumen &amp; Arsip
              </p>
              <h2 className="mt-2 font-serif text-3xl font-semibold text-[#172B46] sm:text-4xl">
                Dokumen resmi organisasi siap unduh.
              </h2>
            </div>
            <Link
              to="/unduhan"
              className="inline-flex items-center gap-2 text-sm font-semibold text-[#172B46] transition-colors hover:text-[#9A7437]"
            >
              Lihat seluruh dokumen <ArrowRight className="size-4" />
            </Link>
          </div>

          <div className="mt-6 grid gap-5 md:grid-cols-2">
            {documents.slice(0, 4).map((docItem) => (
              <div
                key={docItem.id}
                className="glass-panel flex flex-col justify-between rounded-2xl p-6 transition-colors hover:bg-white/92"
              >
                <div>
                  <div className="flex items-center justify-between text-xs text-[#475569]">
                    <span className="font-bold uppercase tracking-wider text-[#9A7437]">
                      {docItem.category}
                    </span>
                    <span className="font-mono font-semibold text-[#172B46]">
                      {docItem.fileType}
                    </span>
                  </div>
                  <h3 className="mt-3 font-serif text-xl font-semibold text-[#172B46]">
                    {docItem.documentName}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#334155]">
                    {docItem.description}
                  </p>
                </div>
                <div className="mt-5 border-t border-[#172B46]/10 pt-4">
                  <a
                    href={docItem.storageUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-2 text-xs font-bold text-[#172B46] transition-colors hover:text-[#9A7437]"
                  >
                    {docItem.fileType === 'XLSX' ? (
                      <FileSpreadsheet className="size-4 text-[#1E6B47]" />
                    ) : (
                      <FileText className="size-4 text-[#9A7437]" />
                    )}
                    Unduh Berkas ({docItem.fileType})
                  </a>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* 06. INFORMASI SEKRETARIAT & DOKUMENTASI KEGIATAN */}
        <section className="mx-auto max-w-[1360px] px-5 lg:px-10">
          <div className="glass-panel-navy flex flex-col justify-between gap-8 rounded-[1.5rem] p-7 text-[#F8F5ED] md:p-10 lg:flex-row lg:items-center">
            <div className="max-w-3xl">
              <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#E5C895]">
                06 · Sekretariat &amp; Koordinasi Resmi
              </p>
              <h2 className="mt-2 font-serif text-2xl font-semibold text-white sm:text-3xl">
                Perlu bantuan verifikasi data atau koordinasi satuan pendidikan?
              </h2>
              <a
                href={secretariatMapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="group mt-3 inline-flex items-start gap-2.5 text-sm leading-relaxed text-[#E2E8F0] hover:text-white"
              >
                <MapPin className="mt-0.5 size-4 shrink-0 text-[#C6A46A]" />
                <span className="decoration-[#C6A46A] underline-offset-4 group-hover:underline">
                  Sekretariat: {secretariatAddress}
                </span>
              </a>
              <p className="mt-2.5 text-xs tracking-wide text-[#CBD5E1]">
                Dokumentasi Kebersamaan Guru Bahasa Indonesia SMA Kota Tangerang Selatan.
              </p>
            </div>
            <Link
              to="/kontak"
              className="inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-xl bg-[#C6A46A] px-6 text-xs font-bold uppercase tracking-[0.08em] text-[#0E1C30] transition-colors hover:bg-[#E5C895]"
            >
              Hubungi Sekretariat <ArrowRight className="size-4" />
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}
