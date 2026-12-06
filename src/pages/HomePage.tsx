import { useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  CalendarDays,
  ChevronRight,
  FileText,
  MapPin,
  Newspaper,
  PenLine,
  UserCheck,
  Users,
} from 'lucide-react';
import { usePortal } from '../context/PortalContext';
import {
  HOME_PANELS_META,
  HomeDashboardPanelContent,
  type HomePanelId,
} from '../components/HomeDashboardPanels';
import {
  buildSecretariatGoogleMapsUrl,
  OFFICIAL_ORG_IDENTITY,
  OFFICIAL_SK_2026_2029,
  resolveSecretariatAddress,
} from '../lib/officialSeedData';

const VALID_PANEL_IDS = new Set<HomePanelId>(HOME_PANELS_META.map((p) => p.id));

export function HomePage() {
  const {
    members,
    schools,
    contentItems,
    documents,
    portalSettings,
    isUsingSeedFallback,
    loadingData,
  } = usePortal();
  const [searchParams, setSearchParams] = useSearchParams();

  const rawPanel = searchParams.get('panel') as HomePanelId | null;
  const activePanel: HomePanelId | null =
    rawPanel && VALID_PANEL_IDS.has(rawPanel) ? rawPanel : null;

  const openPanel = (panelId: HomePanelId) => {
    setSearchParams({ panel: panelId });
  };

  const closePanel = () => {
    setSearchParams({});
  };

  const counts = useMemo(() => {
    const verifiedCount = members.filter((m) => m.verificationStatus === 'Disetujui').length;
    const identifiedSchools = schools.filter((s) => !s.isUnidentified).length;
    const activitiesCount = contentItems.filter((c) => c.contentType === 'kegiatan').length;
    const newsCount = contentItems.filter((c) => c.contentType === 'berita').length;
    const galleryCount = contentItems.filter(
      (c) => c.contentType === 'dokumentasi' || (c.contentType === 'kegiatan' && Boolean(c.imageUrl))
    ).length;
    const materialDocsCount = documents.filter((d) => d.category === 'Materi kegiatan').length;

    return {
      totalMembers: members.length,
      verifiedCount,
      identifiedSchools,
      documentsCount: documents.length,
      activitiesCount,
      newsCount,
      galleryCount,
      materialDocsCount,
    };
  }, [members, schools, contentItems, documents]);

  const panelSummaryById: Record<HomePanelId, string> = useMemo(
    () => ({
      direktori: `${counts.totalMembers} anggota · ${counts.identifiedSchools} sekolah`,
      program: `11 program inti · ${counts.activitiesCount} agenda terbit`,
      perangkat: `${counts.materialDocsCount} berkas materi · Referensi EYD V & CP`,
      proposal: `${counts.documentsCount} dokumen resmi · Formulir A4`,
      berita:
        counts.newsCount > 0
          ? `${counts.newsCount} warta & pengumuman terbit`
          : 'Pengumuman resmi & status arsip',
      dokumentasi: `${counts.galleryCount + 1} arsip foto & dokumentasi`,
      profil: `Masa Bakti 2026–2029 · Sekretariat Tangsel`,
    }),
    [counts]
  );

  const latestNewsOrActivity = useMemo(
    () =>
      contentItems.find((c) => c.contentType === 'berita' || c.contentType === 'kegiatan') || null,
    [contentItems]
  );

  const activePanelMeta = useMemo(
    () => HOME_PANELS_META.find((p) => p.id === activePanel) || null,
    [activePanel]
  );

  const secretariatAddress = resolveSecretariatAddress(portalSettings?.secretariatAddress);
  const secretariatMapsUrl = buildSecretariatGoogleMapsUrl(portalSettings?.secretariatAddress);

  return (
    <div className="min-w-0 overflow-x-clip">
      <AnimatePresence mode="wait" initial={false}>
        {activePanel && activePanelMeta ? (
          <motion.section
            key={`panel-${activePanel}`}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            className="mx-auto max-w-[1360px] px-4 py-6 sm:px-5 sm:py-8 lg:px-10 lg:py-10"
          >
            {/* Sticky/Top Navigation Return Bar */}
            <div className="glass-panel-navy mb-5 rounded-[1.25rem] p-4 text-[#F8F5ED] sm:p-5">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={closePanel}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#C6A46A] px-4 text-xs font-bold text-[#0E1C30] transition-colors hover:bg-[#E5C895] active:scale-[0.98]"
                  >
                    <ArrowLeft className="size-4" />
                    Kembali ke Beranda
                  </button>
                  <div className="min-w-0">
                    <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#E5C895]">
                      Panel Beranda Rumah Aksara
                    </p>
                    <h1 className="truncate font-serif text-lg font-semibold text-white sm:text-xl">
                      {activePanelMeta.title}
                    </h1>
                  </div>
                </div>

                {/* Mobile Quick Panel Switcher Select + Desktop Quick Switcher */}
                <div className="sm:hidden">
                  <label htmlFor="mobile-panel-switch" className="sr-only">
                    Pindah ke panel lain
                  </label>
                  <select
                    id="mobile-panel-switch"
                    value={activePanel}
                    onChange={(e) => openPanel(e.target.value as HomePanelId)}
                    className="min-h-[44px] w-full rounded-xl border border-white/25 bg-[#102036]/90 px-3 text-xs font-semibold text-[#F8F5ED] outline-none"
                  >
                    {HOME_PANELS_META.map((p) => (
                      <option key={p.id} value={p.id}>
                        Pindah: {p.shortTitle}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Compact Horizontal Quick Panel Switcher (Desktop/Tablet) */}
              <div className="mt-4 hidden gap-1.5 overflow-x-auto pb-1 sm:flex">
                {HOME_PANELS_META.map((p) => {
                  const Icon = p.icon;
                  const isCurrent = p.id === activePanel;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => openPanel(p.id)}
                      className={`inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold transition-colors ${
                        isCurrent
                          ? 'bg-white text-[#172B46]'
                          : 'border border-white/15 bg-white/8 text-[#E2E8F0] hover:bg-white/15'
                      }`}
                    >
                      <Icon className="size-3.5" />
                      <span>{p.shortTitle}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Dedicated Active Panel Content */}
            <HomeDashboardPanelContent panelId={activePanel} />

            {/* Bottom Return Action for Long Mobile Panels */}
            <div className="mt-8 flex justify-center sm:justify-start">
              <button
                type="button"
                onClick={closePanel}
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full border border-[#E5DEC9] bg-white/90 px-6 text-xs font-bold text-[#172B46] shadow-md hover:border-[#C66B4E] hover:text-[#C66B4E] active:scale-[0.98] sm:w-auto"
              >
                <ArrowLeft className="size-4" /> Kembali ke Beranda Panel Utama
              </button>
            </div>
          </motion.section>
        ) : (
          <motion.div
            key="home-dashboard"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
          >
            {/* 1. HERO BANNER + 2x2 COMPACT KPI STRIP OVER PERMANENT GROUP PHOTO */}
            <section className="relative text-[#F8F5ED]">
              {/* Gradasi gelap terarah: pekat di kiri untuk teks, jernih di tengah/atas agar foto bersama guru terlihat proporsional */}
              <div
                className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#0B1728]/92 via-[#13253F]/72 to-[#0E1C30]/55 lg:via-[#13253F]/52 lg:to-[#0E1C30]/45"
                aria-hidden="true"
              />
              <div
                className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0B1728]/78 via-transparent to-[#0B1728]/25"
                aria-hidden="true"
              />
              <div
                className="pointer-events-none absolute inset-x-0 bottom-0 h-[2px] bg-gradient-to-r from-[#C6A46A] via-[#E5C895]/80 to-transparent"
                aria-hidden="true"
              />

              <div className="relative z-10 mx-auto max-w-[1360px] px-4 py-10 sm:px-5 sm:py-12 lg:px-10 lg:py-14">
                <div className="grid items-center gap-8 lg:grid-cols-12 lg:gap-10">
                  {/* Hero Intro Copy */}
                  <div className="min-w-0 lg:col-span-7">
                    <p className="inline-flex max-w-full items-center gap-2 text-[10px] font-bold uppercase tracking-[0.18em] text-[#E5C895] sm:text-[11px] sm:tracking-[0.22em]">
                      <span className="h-px w-5 shrink-0 bg-[#C6A46A] sm:w-7" aria-hidden="true" />
                      <span className="truncate">
                        PORTAL RESMI · {OFFICIAL_ORG_IDENTITY.organizationShort}
                      </span>
                    </p>

                    <h1 className="fluid-hero-title mt-3 font-serif font-semibold text-white drop-shadow-md">
                      RUMAH AKSARA
                    </h1>

                    <p className="mt-2.5 max-w-xl text-sm font-medium leading-relaxed text-[#F1F5F9] sm:text-lg">
                      Portal MGMP Bahasa Indonesia SMA Kota Tangerang Selatan
                    </p>

                    <p className="mt-1.5 font-serif text-xs italic tracking-wide text-[#E5C895] sm:text-sm">
                      “Menembus Batas Literasi, Menggerakkan Generasi”
                    </p>

                    <div className="mt-6 flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center sm:gap-3">
                      <button
                        type="button"
                        onClick={() => openPanel('direktori')}
                        className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-[#C6A46A] px-5 text-sm font-bold text-[#0E1C30] shadow-lg transition-all hover:bg-[#E5C895] active:scale-[0.98]"
                      >
                        Jelajahi Direktori ({counts.totalMembers})
                        <ArrowRight className="size-4" />
                      </button>
                      <Link
                        to="/kehadiran"
                        className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl border border-white/40 bg-[#0E1C30]/65 px-5 text-sm font-semibold text-white backdrop-blur-md transition-colors hover:border-[#E5C895] hover:bg-[#172B46]/85 active:scale-[0.98]"
                      >
                        <UserCheck className="size-4 text-[#E5C895]" />
                        Kehadiran Digital
                      </Link>
                    </div>
                  </div>

                  {/* 2x2 Compact Statistics Strip (Matches Dashboard Reference Balance) */}
                  <div className="min-w-0 lg:col-span-5">
                    <div className="grid grid-cols-2 gap-2.5 sm:gap-3.5">
                      <button
                        type="button"
                        onClick={() => openPanel('direktori')}
                        className="panel-card-interactive group flex min-w-0 flex-col justify-between rounded-2xl border border-white/20 bg-[#0E1C30]/65 p-4 text-left backdrop-blur-md hover:border-[#E5C895]/60 hover:bg-[#142742]/80"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <Users className="size-4 text-[#E5C895]" aria-hidden="true" />
                          <ChevronRight className="size-4 text-white/50 transition-transform group-hover:translate-x-0.5 group-hover:text-[#E5C895]" />
                        </div>
                        <p className="mt-3 font-serif text-2xl font-semibold text-white tabular-nums sm:text-3xl">
                          {loadingData && counts.totalMembers === 0 ? '—' : counts.totalMembers}
                        </p>
                        <p className="mt-1 text-[11px] font-bold uppercase tracking-[0.08em] text-[#E5C895]">
                          Anggota Tercatat
                        </p>
                        <p className="mt-0.5 truncate text-[11px] text-[#CBD5E1]">
                          {isUsingSeedFallback ? 'Sumber resmi 102 entri' : 'Basis data aktif'}
                        </p>
                      </button>

                      <Link
                        to="/admin?tab=verifikasi"
                        className="panel-card-interactive group flex min-w-0 flex-col justify-between rounded-2xl border border-white/20 bg-[#0E1C30]/65 p-4 text-left backdrop-blur-md hover:border-[#E5C895]/60 hover:bg-[#142742]/80"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <UserCheck className="size-4 text-[#E5C895]" aria-hidden="true" />
                          <ChevronRight className="size-4 text-white/50 transition-transform group-hover:translate-x-0.5 group-hover:text-[#E5C895]" />
                        </div>
                        <p className="mt-3 font-serif text-2xl font-semibold text-white tabular-nums sm:text-3xl">
                          {loadingData && counts.totalMembers === 0 ? '—' : counts.verifiedCount}
                        </p>
                        <p className="mt-1 text-[11px] font-bold uppercase tracking-[0.08em] text-[#E5C895]">
                          Terverifikasi
                        </p>
                        <p className="mt-0.5 truncate text-[11px] text-[#CBD5E1]">
                          Disetujui pengurus
                        </p>
                      </Link>

                      <Link
                        to="/sekolah?category=IDENTIFIED"
                        className="panel-card-interactive group flex min-w-0 flex-col justify-between rounded-2xl border border-white/20 bg-[#0E1C30]/65 p-4 text-left backdrop-blur-md hover:border-[#E5C895]/60 hover:bg-[#142742]/80"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <Building2 className="size-4 text-[#E5C895]" aria-hidden="true" />
                          <ChevronRight className="size-4 text-white/50 transition-transform group-hover:translate-x-0.5 group-hover:text-[#E5C895]" />
                        </div>
                        <p className="mt-3 font-serif text-2xl font-semibold text-white tabular-nums sm:text-3xl">
                          {counts.identifiedSchools}
                        </p>
                        <p className="mt-1 text-[11px] font-bold uppercase tracking-[0.08em] text-[#E5C895]">
                          Sekolah Asal
                        </p>
                        <p className="mt-0.5 truncate text-[11px] text-[#CBD5E1]">
                          SMA Kota Tangsel
                        </p>
                      </Link>

                      <button
                        type="button"
                        onClick={() => openPanel('proposal')}
                        className="panel-card-interactive group flex min-w-0 flex-col justify-between rounded-2xl border border-white/20 bg-[#0E1C30]/65 p-4 text-left backdrop-blur-md hover:border-[#E5C895]/60 hover:bg-[#142742]/80"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <FileText className="size-4 text-[#E5C895]" aria-hidden="true" />
                          <ChevronRight className="size-4 text-white/50 transition-transform group-hover:translate-x-0.5 group-hover:text-[#E5C895]" />
                        </div>
                        <p className="mt-3 font-serif text-2xl font-semibold text-white tabular-nums sm:text-3xl">
                          {counts.documentsCount}
                        </p>
                        <p className="mt-1 text-[11px] font-bold uppercase tracking-[0.08em] text-[#E5C895]">
                          Dokumen Resmi
                        </p>
                        <p className="mt-0.5 truncate text-[11px] text-[#CBD5E1]">
                          PDF, DOCX, XLSX &amp; A4
                        </p>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </section>

            {/* 2. DASHBOARD NAVIGATION PANELS GRID + RINGKASAN INFORMASI */}
            <div className="relative z-10 space-y-8 bg-[#0E1C30]/28 pb-12 pt-7 sm:space-y-10 sm:pb-16 sm:pt-9">
              {/* Navigation Panel Grid (7 Interactive Cards) */}
              <section className="mx-auto max-w-[1360px] px-4 sm:px-5 lg:px-10">
                <div className="glass-panel-cream flex flex-col justify-between gap-3 rounded-[1.5rem] p-5 sm:flex-row sm:items-end sm:p-6">
                  <div className="min-w-0">
                    <p className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.2em] text-[#9A7437]">
                      <span className="h-px w-5 bg-[#C6A46A]" aria-hidden="true" />
                      Pusat Navigasi Beranda
                    </p>
                    <h2 className="mt-1.5 font-serif text-2xl font-semibold leading-snug text-[#172B46] sm:text-3xl">
                      Jelajahi Layanan &amp; Informasi Per Panel
                    </h2>
                  </div>
                  <p className="max-w-md text-xs leading-relaxed text-[#5C6575]">
                    Ketuk salah satu panel di bawah untuk membuka konten secara terpisah tanpa
                    harus menggulir halaman panjang.
                  </p>
                </div>

                <div className="mt-4 grid gap-3.5 sm:mt-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                  {HOME_PANELS_META.map((panel, index) => {
                    const Icon = panel.icon;
                    return (
                      <button
                        key={panel.id}
                        type="button"
                        onClick={() => openPanel(panel.id)}
                        className="glass-panel panel-card-interactive group flex min-h-[164px] w-full min-w-0 flex-col justify-between rounded-[1.25rem] p-5 text-left hover:bg-white/95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#172B46]"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center justify-between gap-3">
                            <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-[#172B46] text-[#E5C895] transition-colors group-hover:bg-[#C66B4E] group-hover:text-white">
                              <Icon className="size-5" aria-hidden="true" />
                            </span>
                            <span className="font-mono text-[11px] font-semibold text-[#8C6D3B] tabular-nums">
                              0{index + 1}
                            </span>
                          </div>

                          <h3 className="mt-4 font-serif text-lg font-semibold leading-snug text-[#172B46] sm:text-xl">
                            {panel.title}
                          </h3>
                          <p className="mt-1.5 line-clamp-3 text-xs leading-relaxed text-[#475569]">
                            {panel.description}
                          </p>
                        </div>

                        <div className="mt-4 flex items-center justify-between gap-2 border-t border-[#172B46]/10 pt-3 text-xs">
                          <span className="min-w-0 truncate font-medium text-[#536B59]">
                            {panelSummaryById[panel.id]}
                          </span>
                          <span className="inline-flex shrink-0 items-center gap-1 font-bold text-[#172B46] group-hover:text-[#C66B4E]">
                            Buka <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" />
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* 3. RINGKASAN INFORMASI PENTING & PENGUMUMAN TERBARU + AKSES CEPAT */}
              <section className="mx-auto max-w-[1360px] px-4 sm:px-5 lg:px-10">
                <div className="grid gap-5 lg:grid-cols-12">
                  {/* Important Info / Latest Announcement Summary */}
                  <div className="glass-panel flex min-w-0 flex-col justify-between rounded-[1.5rem] p-5 sm:p-7 lg:col-span-7">
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#172B46]/10 pb-3.5">
                        <p className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.18em] text-[#9A7437]">
                          <Newspaper className="size-4 text-[#C66B4E]" />
                          Ringkasan Informasi &amp; Pengumuman Terbaru
                        </p>
                        <button
                          type="button"
                          onClick={() => openPanel('berita')}
                          className="text-xs font-bold text-[#172B46] hover:text-[#C66B4E]"
                        >
                          Buka Panel Berita →
                        </button>
                      </div>

                      {portalSettings?.announcementBanner && (
                        <div className="mt-4 rounded-xl border border-[#C6A46A]/45 bg-[#F8F5ED] p-4 text-sm leading-relaxed text-[#172B46]">
                          <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#8C4A32]">
                            Pengumuman Pengurus
                          </p>
                          <p className="mt-1 font-medium">{portalSettings.announcementBanner}</p>
                        </div>
                      )}

                      {latestNewsOrActivity ? (
                        <div className="mt-4">
                          <p className="text-xs text-[#5C6575]">
                            {latestNewsOrActivity.category || latestNewsOrActivity.contentType} ·{' '}
                            {latestNewsOrActivity.eventDate || 'Terbaru'}
                          </p>
                          <h3 className="mt-1 font-serif text-xl font-semibold text-[#172B46]">
                            {latestNewsOrActivity.title}
                          </h3>
                          <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-[#334155]">
                            {latestNewsOrActivity.content}
                          </p>
                        </div>
                      ) : (
                        <div className="mt-4">
                          <p className="text-xs font-semibold text-[#536B59]">
                            SK Kepengurusan Masa Bakti 2026–2029 · {OFFICIAL_SK_2026_2029.date}
                          </p>
                          <h3 className="mt-1 font-serif text-xl font-semibold text-[#172B46]">
                            Pemutakhiran Data Anggota &amp; Implementasi Program Kerja 2026–2029
                          </h3>
                          <p className="mt-2 text-sm leading-relaxed text-[#334155]">
                            Seluruh guru Bahasa Indonesia SMA se-Kota Tangerang Selatan dapat
                            memeriksa data keanggotaan pada Panel Direktori Anggota, mengajukan
                            pemutakhiran data mandiri, serta mengunduh Proposal Program Kerja &amp;
                            Formulir Konfirmasi Keaktifan A4.
                          </p>
                        </div>
                      )}
                    </div>

                    <div className="mt-5 flex flex-wrap gap-2.5 border-t border-[#172B46]/10 pt-4">
                      <Link
                        to="/pemutakhiran"
                        className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#172B46] px-4 text-xs font-bold text-[#F8F5ED] hover:bg-[#C66B4E]"
                      >
                        <PenLine className="size-3.5" /> Pemutakhiran Data Mandiri
                      </Link>
                      <Link
                        to="/formulir-keaktifan"
                        className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#172B46]/20 bg-white px-4 text-xs font-semibold text-[#172B46] hover:border-[#C66B4E]"
                      >
                        <FileText className="size-3.5 text-[#C66B4E]" /> Cetak Formulir A4
                      </Link>
                    </div>
                  </div>

                  {/* Secretariat & Daily Shortcuts */}
                  <div className="glass-panel-navy flex min-w-0 flex-col justify-between rounded-[1.5rem] p-5 text-[#F8F5ED] sm:p-7 lg:col-span-5">
                    <div>
                      <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#E5C895]">
                        Sekretariat &amp; Akses Cepat Layanan
                      </p>
                      <a
                        href={secretariatMapsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="group mt-3 inline-flex items-start gap-2.5 text-xs leading-relaxed text-[#E2E8F0] hover:text-white"
                      >
                        <MapPin className="mt-0.5 size-4 shrink-0 text-[#C6A46A]" />
                        <span className="min-w-0 break-words decoration-[#C6A46A] underline-offset-4 group-hover:underline">
                          {secretariatAddress}
                        </span>
                      </a>

                      <div className="mt-5 divide-y divide-white/15 border-t border-white/15 text-xs">
                        <Link
                          to="/kehadiran"
                          className="flex min-h-[44px] items-center justify-between py-2.5 font-medium text-[#F8F5ED] hover:text-[#E5C895]"
                        >
                          <span className="inline-flex items-center gap-2">
                            <UserCheck className="size-4 text-[#C6A46A]" />
                            Isi Daftar Hadir Digital Kegiatan
                          </span>
                          <ChevronRight className="size-4 text-[#C6A46A]" />
                        </Link>
                        <Link
                          to="/sekolah"
                          className="flex min-h-[44px] items-center justify-between py-2.5 font-medium text-[#F8F5ED] hover:text-[#E5C895]"
                        >
                          <span className="inline-flex items-center gap-2">
                            <Building2 className="size-4 text-[#C6A46A]" />
                            Pemetaan Sekolah Asal ({counts.identifiedSchools})
                          </span>
                          <ChevronRight className="size-4 text-[#C6A46A]" />
                        </Link>
                        <Link
                          to="/kegiatan"
                          className="flex min-h-[44px] items-center justify-between py-2.5 font-medium text-[#F8F5ED] hover:text-[#E5C895]"
                        >
                          <span className="inline-flex items-center gap-2">
                            <CalendarDays className="size-4 text-[#C6A46A]" />
                            Agenda &amp; Kegiatan Resmi MGMP
                          </span>
                          <ChevronRight className="size-4 text-[#C6A46A]" />
                        </Link>
                        <Link
                          to="/kontak"
                          className="flex min-h-[44px] items-center justify-between py-2.5 font-medium text-[#F8F5ED] hover:text-[#E5C895]"
                        >
                          <span className="inline-flex items-center gap-2">
                            <MapPin className="size-4 text-[#C6A46A]" />
                            Kontak &amp; Pesan Sekretariat
                          </span>
                          <ChevronRight className="size-4 text-[#C6A46A]" />
                        </Link>
                      </div>
                    </div>
                  </div>
                </div>
              </section>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
