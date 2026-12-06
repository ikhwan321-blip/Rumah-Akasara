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

export function Layout({ children }: { children: React.ReactNode }) {
  const { pathname } = useLocation();
  const { user, isAdmin, logout, portalSettings, toasts, dismissToast } = usePortal();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);

  const portalTitle = portalSettings?.portalTitle || OFFICIAL_ORG_IDENTITY.portalName;
  const secretariatAddr = resolveSecretariatAddress(portalSettings?.secretariatAddress);
  const isHome = pathname === '/';

  return (
    <div className="relative flex min-h-svh flex-col bg-transparent text-[#30343B]">
      {/* PERMANENT FIXED GLOBAL GROUP PHOTO BACKGROUND LAYER (SINGLE SHARED SOURCE) */}
      <div className="global-photo-layer no-print" aria-hidden="true">
        <div
          className={`absolute inset-0 transition-colors duration-500 ${
            isHome
              ? 'bg-gradient-to-b from-[#0E1C30]/30 via-[#172B46]/20 to-[#0E1C30]/42'
              : 'bg-gradient-to-b from-[#0E1C30]/38 via-[#172B46]/26 to-[#0E1C30]/42'
          }`}
        />
      </div>

      {/* Top Navigation Bar (Translucent Navy Glassmorphism + Safe Area Inset) */}
      <header className="glass-header no-print fixed inset-x-0 top-0 z-40 pt-[env(safe-area-inset-top)] text-[#F8F5ED]">
        <div className="mx-auto flex max-w-[1360px] items-center justify-between gap-3 px-4 py-2.5 sm:gap-6 sm:px-5 sm:py-3 lg:px-10">
          {/* Brand Zone */}
          <Link to="/" className="flex min-w-0 items-center gap-2.5 sm:gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-full border border-[#C6A46A] bg-[#172B46]/65 text-lg text-[#C6A46A]">
              ❦
            </span>
            <span className="min-w-0">
              <span className="block truncate font-serif text-base font-semibold tracking-wide text-[#F8F5ED] sm:text-lg">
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
              aria-label={mobileOpen ? 'Tutup menu navigasi' : 'Buka menu navigasi'}
              className="grid size-11 place-items-center rounded-full border border-white/25 bg-white/10 text-[#F8F5ED] transition-colors active:scale-95 lg:hidden"
            >
              {mobileOpen ? <X className="size-5" /> : <Menu className="size-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Menu Drawer */}
        {mobileOpen && (
          <div className="max-h-[calc(100dvh-64px-env(safe-area-inset-top))] overflow-y-auto border-t border-white/15 bg-[#13243B]/96 px-4 pb-[calc(1.25rem+env(safe-area-inset-bottom))] pt-4 backdrop-blur-xl lg:hidden">
            <p className="mb-2 text-[10px] font-bold uppercase tracking-[0.18em] text-[#E5C895]">
              Menu Utama
            </p>
            <div className="grid grid-cols-2 gap-2">
              {PRIMARY_NAV.map((item) => (
                <Link
                  key={item.to}
                  to={item.to}
                  onClick={() => setMobileOpen(false)}
                  className={`flex min-h-[44px] items-center rounded-xl px-3.5 py-2 text-xs font-medium transition-colors active:scale-[0.98] ${
                    pathname === item.to
                      ? 'bg-[#C66B4E] font-semibold text-white'
                      : 'bg-white/10 text-[#F8F5ED] hover:bg-white/15'
                  }`}
                >
                  <span className="truncate">{item.label}</span>
                </Link>
              ))}
            </div>

            <p className="mb-2 mt-4 text-[10px] font-bold uppercase tracking-[0.18em] text-[#E5C895]">
              Organisasi &amp; Arsip
            </p>
            <div className="grid grid-cols-2 gap-2">
              {MORE_NAV.map((item) => (
                <Link
                  key={item.to}
                  to={item.to}
                  onClick={() => setMobileOpen(false)}
                  className={`flex min-h-[44px] items-center rounded-xl px-3.5 py-2 text-xs font-medium transition-colors active:scale-[0.98] ${
                    pathname === item.to
                      ? 'bg-[#C66B4E] font-semibold text-white'
                      : 'bg-white/10 text-[#F8F5ED] hover:bg-white/15'
                  }`}
                >
                  <span className="truncate">{item.label}</span>
                </Link>
              ))}
            </div>

            <div className="mt-4 flex flex-col gap-2 border-t border-white/15 pt-4">
              <Link
                to="/admin"
                onClick={() => setMobileOpen(false)}
                className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full bg-[#C66B4E] px-4 text-xs font-semibold text-white active:scale-[0.98]"
              >
                <ShieldCheck className="size-4" />
                {user ? (isAdmin ? 'Dashboard Pengurus' : 'Akun Saya') : 'Masuk Pengurus'}
              </Link>
              {user && (
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    logout();
                  }}
                  className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full border border-white/25 bg-white/5 px-4 text-xs font-semibold text-[#F8F5ED] active:scale-[0.98]"
                >
                  <LogOut className="size-4" />
                  Keluar Akun
                </button>
              )}
            </div>
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="relative z-10 min-w-0 flex-1 overflow-x-clip bg-transparent pt-[calc(64px+env(safe-area-inset-top))] sm:pt-[calc(68px+env(safe-area-inset-top))]">
        {portalSettings?.announcementBanner && (
          <div className="no-print glass-panel-cream border-x-0 border-t-0 px-4 py-2.5 text-center text-xs font-medium leading-relaxed text-[#172B46] sm:px-5">
            {portalSettings.announcementBanner}
          </div>
        )}
        {children}
      </main>

      {/* Toast Stack (mobile-safe full width inset on 360px screens) */}
      <div className="no-print fixed bottom-[calc(1rem+env(safe-area-inset-bottom))] left-4 right-4 z-50 flex flex-col gap-2 sm:left-auto sm:right-5 sm:max-w-sm">
        {toasts.map((t) => (
          <div
            key={t.id}
            role="status"
            className={`glass-panel-solid flex items-center justify-between gap-3 rounded-xl px-4 py-3 text-xs font-medium ${
              t.type === 'error'
                ? 'border-[#C66B4E]/50 text-[#8C4A32]'
                : t.type === 'success'
                ? 'border-[#536B59]/50 text-[#2E4735]'
                : 'text-[#172B46]'
            }`}
          >
            <span className="min-w-0 break-words">{t.text}</span>
            <button
              type="button"
              onClick={() => dismissToast(t.id)}
              aria-label="Tutup pemberitahuan"
              className="grid size-8 shrink-0 place-items-center rounded-lg text-[#8C96A3] hover:bg-[#EFE9D9]/60 hover:text-[#172B46]"
            >
              <X className="size-3.5" />
            </button>
          </div>
        ))}
      </div>

      {/* Footer (Minimalist 2-Row Translucent Deep Navy Glassmorphism) */}
      <footer className="glass-footer no-print relative z-10 overflow-hidden text-[#E2E8F0]">
        <FooterLiteraryWatermark />

        <div className="relative z-10 mx-auto max-w-[1360px] px-4 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-5 sm:px-5 sm:py-5 lg:px-10">
          {/* Baris Pertama: Kiri (Logo & Identitas) · Kanan (Deskripsi & Sekretariat + Google Maps) */}
          <div className="flex flex-col gap-3.5 md:flex-row md:items-center md:justify-between md:gap-8">
            <div className="flex min-w-0 shrink-0 items-center gap-3">
              <span
                className="grid size-10 shrink-0 place-items-center rounded-full border border-[#C6A46A]/80 bg-[#1C3252]/80 text-lg text-[#E5C895]"
                aria-hidden="true"
              >
                ❦
              </span>
              <div className="min-w-0">
                <p className="font-serif text-lg font-semibold tracking-wide text-[#F8F5ED] sm:text-xl">
                  {portalTitle}
                </p>
                <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#E5C895]">
                  MGMP Bahasa Indonesia SMA · Tangsel
                </p>
              </div>
            </div>

            <div className="min-w-0 max-w-2xl md:text-right">
              <p className="text-xs leading-relaxed text-[#E5DEC9]">
                Ruang kolaborasi, literasi, dan pengembangan profesionalisme guru Bahasa Indonesia.
              </p>
              <a
                href={buildSecretariatGoogleMapsUrl(portalSettings?.secretariatAddress)}
                target="_blank"
                rel="noopener noreferrer"
                className="group mt-1.5 inline-flex min-h-[36px] max-w-full items-start gap-2 py-1 text-xs leading-5 text-[#D9E2EC] transition-colors duration-200 hover:text-[#F8F5ED] md:justify-end"
              >
                <MapPin className="mt-0.5 size-3.5 shrink-0 text-[#C6A46A] transition-transform duration-200 group-hover:scale-110 group-hover:text-[#E5C895]" />
                <span className="min-w-0 break-words">
                  <span className="font-semibold text-[#E5C895]">
                    {OFFICIAL_ORG_IDENTITY.secretariatTitle}:{' '}
                  </span>
                  <span className="decoration-[#C6A46A]/80 underline-offset-4 group-hover:underline">
                    {secretariatAddr}
                  </span>
                  <span className="mt-0.5 block text-[11px] font-medium text-[#E5C895] sm:mt-0 sm:ml-2 sm:inline-block">
                    Google Maps →
                  </span>
                </span>
              </a>
            </div>
          </div>

          {/* Baris Kedua: Copyright | IkhwanS (Kiri, Rapat 8px) & Identitas MGMP (Kanan) */}
          <div className="mt-3.5 flex flex-col justify-between gap-1.5 border-t border-[#C6A46A]/25 pt-3 text-xs font-normal text-[#CBD5E1] sm:flex-row sm:items-center sm:gap-4">
            <p className="inline-flex flex-wrap items-center justify-start gap-x-2 gap-y-0.5 text-left text-xs font-normal text-[#CBD5E1]">
              <span>
                © {new Date().getFullYear()} {portalTitle}
              </span>
              <span aria-hidden="true" className="text-[#CBD5E1]/70">
                |
              </span>
              <Link
                to="/ikhwans"
                title="Profil Pengembang Web · Ikhwan Suhardi"
                className="font-normal text-[#CBD5E1] decoration-[#C6A46A]/80 underline-offset-4 transition-colors duration-200 hover:text-[#E5C895] hover:underline"
              >
                IkhwanS
              </Link>
            </p>
            <p className="text-xs font-normal text-[#CBD5E1] sm:text-right">
              MGMP Bahasa Indonesia · Tangsel
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
