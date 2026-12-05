import React, { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  ArrowRight,
  ChevronDown,
  LogOut,
  MapPin,
  Menu,
  ShieldCheck,
  X,
} from 'lucide-react';
import { usePortal } from '../context/PortalContext';
import {
  buildSecretariatGoogleMapsUrl,
  OFFICIAL_ORG_IDENTITY,
  resolveSecretariatAddress,
} from '../lib/officialSeedData';
import { FooterLiteraryWatermark } from './LiteraryOrnaments';

const PRIMARY_NAV = [
  { to: '/', label: 'Beranda' },
  { to: '/direktori', label: 'Direktori' },
  { to: '/sekolah', label: 'Sekolah' },
  { to: '/kehadiran', label: 'Kehadiran' },
  { to: '/pemutakhiran', label: 'Pemutakhiran' },
  { to: '/formulir-keaktifan', label: 'Formulir' },
];

const MORE_NAV = [
  { to: '/profil', label: 'Profil Organisasi' },
  { to: '/struktur', label: 'Struktur Organisasi' },
  { to: '/program', label: 'Program Kerja' },
  { to: '/kegiatan', label: 'Kegiatan' },
  { to: '/berita', label: 'Informasi & Berita' },
  { to: '/dokumentasi', label: 'Dokumentasi' },
  { to: '/unduhan', label: 'Unduhan Dokumen' },
  { to: '/kontak', label: 'Kontak' },
];

const FOOTER_NAV_GROUPS = [
  {
    heading: 'JELAJAHI',
    links: [
      { to: '/', label: 'Beranda', showArrow: false },
      { to: '/profil', label: 'Profil Organisasi', showArrow: false },
      { to: '/struktur', label: 'Struktur Organisasi', showArrow: false },
      { to: '/sekolah', label: 'Sekolah', showArrow: false },
      { to: '/direktori', label: 'Direktori Anggota', showArrow: true },
    ],
  },
  {
    heading: 'AKTIVITAS',
    links: [
      { to: '/kegiatan', label: 'Kegiatan', showArrow: false },
      { to: '/kehadiran', label: 'Kehadiran', showArrow: false },
      { to: '/program', label: 'Program Kerja', showArrow: false },
      { to: '/berita', label: 'Informasi & Berita', showArrow: false },
    ],
  },
  {
    heading: 'LAYANAN',
    links: [
      { to: '/pemutakhiran', label: 'Pemutakhiran Data', showArrow: true },
      { to: '/formulir-keaktifan', label: 'Formulir', showArrow: false },
      { to: '/unduhan', label: 'Pusat Dokumen', showArrow: false },
      { to: '/admin', label: 'Masuk Pengurus', showArrow: true },
    ],
  },
] as const;

export function Layout({ children }: { children: React.ReactNode }) {
  const { pathname } = useLocation();
  const { user, isAdmin, logout, portalSettings, toasts, dismissToast } = usePortal();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);

  const portalTitle = portalSettings?.portalTitle || OFFICIAL_ORG_IDENTITY.portalName;
  const orgShort = portalSettings?.organizationName || OFFICIAL_ORG_IDENTITY.organizationShort;
  const secretariatAddr = resolveSecretariatAddress(portalSettings?.secretariatAddress);
  const isHome = pathname === '/';

  return (
    <div className="relative flex min-h-svh flex-col bg-transparent text-[#30343B]">
      {/* PERMANENT FIXED GLOBAL GROUP PHOTO BACKGROUND LAYER (SINGLE SHARED SOURCE) */}
      <div className="global-photo-layer no-print" aria-hidden="true">
        <div
          className={`absolute inset-0 transition-colors duration-500 ${
            isHome
              ? 'bg-gradient-to-b from-[#0E1C30]/34 via-[#172B46]/24 to-[#0E1C30]/48'
              : 'bg-gradient-to-b from-[#0E1C30]/62 via-[#172B46]/54 to-[#0E1C30]/68'
          }`}
        />
      </div>

      {/* Top Navigation Bar (Translucent Navy Glassmorphism) */}
      <header className="glass-header no-print fixed inset-x-0 top-0 z-40 text-[#F8F5ED]">
        <div className="mx-auto flex max-w-[1360px] items-center justify-between gap-6 px-5 py-3.5 lg:px-10">
          {/* Brand Zone */}
          <Link to="/" className="flex min-w-0 shrink-0 items-center gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-full border border-[#C6A46A] bg-[#172B46]/65 text-lg text-[#C6A46A]">
              ❦
            </span>
            <span className="min-w-0">
              <span className="block truncate font-serif text-lg font-semibold tracking-wide text-[#F8F5ED]">
                {portalTitle}
              </span>
              <span className="hidden text-[9px] uppercase tracking-[0.16em] text-[#D9E2EC] sm:block">
                MGMP Bahasa Indonesia SMA · Tangsel
              </span>
            </span>
          </Link>

          {/* Desktop Navigation */}
          <nav className="hidden items-center gap-5 lg:flex" aria-label="Navigasi utama">
            {PRIMARY_NAV.map((item) => {
              const active = pathname === item.to;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className={`editorial-link whitespace-nowrap shrink-0 text-xs font-medium ${
                    active
                      ? 'editorial-link-active text-[#E5C895]'
                      : 'text-[#F8F5ED]/90 hover:text-[#F8F5ED]'
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}

            {/* Organisasi & Pusat Informasi Dropdown */}
            <div
              className="relative"
              onMouseEnter={() => setDropdownOpen(true)}
              onMouseLeave={() => setDropdownOpen(false)}
            >
              <button
                type="button"
                aria-expanded={dropdownOpen}
                onClick={() => setDropdownOpen((v) => !v)}
                className="inline-flex cursor-pointer items-center gap-1 whitespace-nowrap shrink-0 text-xs font-medium text-[#F8F5ED]/90 hover:text-[#F8F5ED]"
              >
                Organisasi &amp; Arsip
                <ChevronDown className="size-3.5 text-[#C6A46A]" />
              </button>
              {dropdownOpen && (
                <div className="absolute right-0 top-full pt-2">
                  <div className="glass-panel-solid w-60 rounded-2xl p-2 text-[#172B46]">
                    {MORE_NAV.map((item) => (
                      <Link
                        key={item.to}
                        to={item.to}
                        onClick={() => setDropdownOpen(false)}
                        className={`block rounded-xl px-3.5 py-2 text-xs font-medium transition-colors ${
                          pathname === item.to
                            ? 'bg-[#EFE9D9] font-semibold text-[#8C4A32]'
                            : 'text-[#30343B] hover:bg-[#F8F5ED]/90'
                        }`}
                      >
                        {item.label}
                      </Link>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </nav>

          {/* Primary Action */}
          <div className="flex shrink-0 items-center gap-3">
            {user ? (
              <div className="hidden items-center gap-2 sm:flex">
                <Link
                  to="/admin"
                  className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-full bg-[#C66B4E] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#8A3D24]"
                >
                  <ShieldCheck className="size-3.5" />
                  {isAdmin ? 'Dashboard Pengurus' : 'Akun Saya'}
                </Link>
                <button
                  type="button"
                  onClick={logout}
                  aria-label="Keluar"
                  title="Keluar"
                  className="grid size-9 place-items-center rounded-full border border-white/25 text-[#F8F5ED] hover:bg-white/10"
                >
                  <LogOut className="size-3.5" />
                </button>
              </div>
            ) : (
              <Link
                to="/admin"
                className="hidden h-9 items-center gap-1.5 whitespace-nowrap rounded-full border border-[#C6A46A]/65 bg-[#C6A46A]/20 px-4 text-xs font-semibold text-[#E5C895] transition-colors hover:bg-[#C6A46A]/30 sm:inline-flex"
              >
                Masuk Pengurus
                <ArrowRight className="size-3.5" />
              </Link>
            )}

            <button
              type="button"
              aria-expanded={mobileOpen}
              onClick={() => setMobileOpen((v) => !v)}
              aria-label="Buka menu navigasi"
              className="grid size-10 place-items-center rounded-full border border-white/20 bg-white/5 text-[#F8F5ED] lg:hidden"
            >
              {mobileOpen ? <X className="size-5" /> : <Menu className="size-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Menu Drawer */}
        {mobileOpen && (
          <div className="border-t border-white/15 bg-[#13243B]/95 px-5 py-4 backdrop-blur-xl lg:hidden">
            <div className="grid grid-cols-2 gap-2">
              {[...PRIMARY_NAV, ...MORE_NAV].map((item) => (
                <Link
                  key={item.to}
                  to={item.to}
                  onClick={() => setMobileOpen(false)}
                  className={`rounded-xl px-3 py-2 text-xs font-medium ${
                    pathname === item.to
                      ? 'bg-[#C66B4E] text-white'
                      : 'bg-white/10 text-[#F8F5ED]'
                  }`}
                >
                  {item.label}
                </Link>
              ))}
            </div>
            <div className="mt-3 border-t border-white/10 pt-3">
              <Link
                to="/admin"
                onClick={() => setMobileOpen(false)}
                className="flex h-10 w-full items-center justify-center gap-2 rounded-full bg-[#C66B4E] text-xs font-semibold text-white"
              >
                <ShieldCheck className="size-4" />
                {user ? 'Dashboard Pengurus' : 'Masuk Pengurus'}
              </Link>
            </div>
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="relative z-10 flex-1 bg-transparent pt-[68px]">
        {portalSettings?.announcementBanner && (
          <div className="no-print glass-panel-cream border-x-0 border-t-0 px-5 py-2.5 text-center text-xs font-medium text-[#172B46]">
            {portalSettings.announcementBanner}
          </div>
        )}
        {children}
      </main>

      {/* Toast Stack */}
      <div className="no-print fixed bottom-5 right-5 z-50 flex max-w-sm flex-col gap-2">
        {toasts.map((t) => (
          <div
            key={t.id}
            role="status"
            className={`glass-panel-solid flex items-start justify-between gap-3 rounded-xl px-4 py-3 text-xs font-medium ${
              t.type === 'error'
                ? 'border-[#C66B4E]/50 text-[#8C4A32]'
                : t.type === 'success'
                ? 'border-[#536B59]/50 text-[#2E4735]'
                : 'text-[#172B46]'
            }`}
          >
            <span>{t.text}</span>
            <button
              type="button"
              onClick={() => dismissToast(t.id)}
              aria-label="Tutup pemberitahuan"
              className="text-[#8C96A3] hover:text-[#172B46]"
            >
              <X className="size-3.5" />
            </button>
          </div>
        ))}
      </div>

      {/* Footer (Translucent Deep Navy Glassmorphism) */}
      <footer className="glass-footer no-print relative z-10 overflow-hidden text-[#E2E8F0]">
        <FooterLiteraryWatermark />

        <div className="relative z-10 mx-auto max-w-[1360px] px-5 pb-9 pt-14 lg:px-10 lg:pb-11 lg:pt-16">
          <div className="grid gap-12 lg:grid-cols-12 lg:gap-12">
            {/* AREA PERTAMA: Identitas Organisasi */}
            <div className="lg:col-span-5">
              <div className="flex items-center gap-3.5">
                <span
                  className="grid size-11 shrink-0 place-items-center rounded-full border border-[#C6A46A]/80 bg-[#1C3252]/80 text-xl text-[#E5C895] shadow-inner"
                  aria-hidden="true"
                >
                  ❦
                </span>
                <div>
                  <p className="font-serif text-2xl font-semibold tracking-wide text-[#F8F5ED]">
                    {portalTitle}
                  </p>
                  <p className="mt-0.5 text-[10px] font-bold uppercase tracking-[0.2em] text-[#E5C895]">
                    {OFFICIAL_ORG_IDENTITY.provinceGov} · {OFFICIAL_ORG_IDENTITY.department}
                  </p>
                </div>
              </div>

              <p className="mt-5 text-xs font-semibold uppercase leading-5 tracking-[0.14em] text-[#F8F5ED]/95">
                MUSYAWARAH GURU MATA PELAJARAN (MGMP)
                <br />
                BAHASA INDONESIA SMA KOTA TANGERANG SELATAN
              </p>

              <p className="mt-4 max-w-md border-y border-[#C6A46A]/25 py-3 font-serif text-sm italic leading-relaxed text-[#E5DEC9]">
                “Ruang kolaborasi, literasi, dan pengembangan profesionalisme guru Bahasa
                Indonesia.”
              </p>

              <div className="mt-6">
                <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#C6A46A]">
                  {OFFICIAL_ORG_IDENTITY.secretariatTitle}
                </p>
                <a
                  href={buildSecretariatGoogleMapsUrl(portalSettings?.secretariatAddress)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group mt-1.5 inline-flex max-w-md items-start gap-2.5 text-xs leading-6 text-[#D9E2EC] transition-colors duration-200 hover:text-[#F8F5ED]"
                >
                  <MapPin className="mt-1 size-4 shrink-0 text-[#C6A46A] transition-transform duration-200 group-hover:scale-110 group-hover:text-[#E5C895]" />
                  <span>
                    <span className="decoration-[#C6A46A]/80 underline-offset-4 group-hover:underline">
                      {secretariatAddr}
                    </span>
                    <span className="mt-0.5 block text-[11px] font-medium text-[#E5C895]/85 transition-colors duration-200 group-hover:text-[#E5C895]">
                      Buka lokasi Sekretariat di Google Maps →
                    </span>
                  </span>
                </a>
              </div>
            </div>

            {/* AREA KEDUA: Navigasi Website Terkelompok */}
            <nav
              aria-label="Navigasi footer"
              className="grid grid-cols-2 gap-x-8 gap-y-9 sm:grid-cols-3 sm:gap-x-8 lg:col-span-7 lg:pl-6"
            >
              {FOOTER_NAV_GROUPS.map((group) => (
                <div key={group.heading} className="min-w-0">
                  <h2 className="text-[11px] font-bold uppercase tracking-[0.22em] text-[#E5C895]">
                    {group.heading}
                  </h2>
                  <div
                    className="mt-2.5 h-px w-10 bg-gradient-to-r from-[#C6A46A] to-transparent"
                    aria-hidden="true"
                  />
                  <ul className="mt-4 space-y-2.5">
                    {group.links.map((item) => {
                      const isActive = pathname === item.to;
                      const isOfficerEntry = item.to === '/admin';
                      return (
                        <li key={item.to}>
                          <Link
                            to={item.to}
                            className={`editorial-link group inline-flex items-center gap-1.5 text-xs leading-5 transition-colors duration-200 ${
                              isActive
                                ? 'editorial-link-active font-semibold text-[#E5C895]'
                                : isOfficerEntry
                                ? 'font-semibold text-[#F3B292] hover:text-[#E5C895]'
                                : 'text-[#CBD5E1] hover:text-[#F8F5ED]'
                            }`}
                          >
                            <span>{item.label}</span>
                            {item.showArrow && (
                              <ArrowRight className="size-3 shrink-0 text-[#C6A46A] transition-transform duration-200 group-hover:translate-x-0.5 group-hover:text-[#E5C895]" />
                            )}
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ))}
            </nav>
          </div>

          {/* AREA KETIGA: Identitas Bawah & Garis Pemisah Elegan */}
          <div className="relative mt-12 pt-6">
            <div
              className="absolute inset-x-0 top-0 flex items-center"
              aria-hidden="true"
            >
              <span className="h-px flex-1 bg-gradient-to-r from-transparent via-[#C6A46A]/45 to-[#C6A46A]/65" />
              <span className="px-3 font-serif text-xs text-[#C6A46A]/75">❦</span>
              <span className="h-px flex-1 bg-gradient-to-l from-transparent via-[#C6A46A]/45 to-[#C6A46A]/65" />
            </div>

            <div className="flex flex-col justify-between gap-2.5 text-xs sm:flex-row sm:items-center sm:gap-6">
              <p className="text-[#CBD5E1]">
                © {new Date().getFullYear()} {portalTitle} · {orgShort}.
              </p>
              <p className="text-[#AAB8C7] sm:text-right">
                Dokumentasi Kebersamaan Guru Bahasa Indonesia SMA Kota Tangerang Selatan.
              </p>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
