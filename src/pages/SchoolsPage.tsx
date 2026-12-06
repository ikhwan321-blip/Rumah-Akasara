import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowRight, Building2, Eye, FileText, MapPin, Search, Users, X } from 'lucide-react';
import { usePortal } from '../context/PortalContext';
import { buildSchoolGoogleMapsUrl } from '../lib/officialSeedData';
import type { MemberPublic, SchoolRecord } from '../types/portal';

type SchoolGroup = SchoolRecord & { members: MemberPublic[] };
type SchoolCategoryFilter =
  | 'ALL'
  | 'IDENTIFIED'
  | 'NEGERI'
  | 'SWASTA'
  | 'OTHER'
  | 'UNIDENTIFIED';

const VALID_FILTERS: SchoolCategoryFilter[] = [
  'ALL',
  'IDENTIFIED',
  'NEGERI',
  'SWASTA',
  'OTHER',
  'UNIDENTIFIED',
];

export function SchoolsPage() {
  const { members, schools } = usePortal();
  const [searchParams, setSearchParams] = useSearchParams();
  const paramCategory = searchParams.get('category') as SchoolCategoryFilter | null;
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<SchoolCategoryFilter>(
    paramCategory && VALID_FILTERS.includes(paramCategory) ? paramCategory : 'ALL'
  );
  const [selectedSchool, setSelectedSchool] = useState<SchoolGroup | null>(null);
  const [modalTeacherSearch, setModalTeacherSearch] = useState('');

  useEffect(() => {
    const nextParam = searchParams.get('category') as SchoolCategoryFilter | null;
    if (nextParam && VALID_FILTERS.includes(nextParam)) {
      setCategoryFilter(nextParam);
    } else if (!nextParam) {
      setCategoryFilter('ALL');
    }
  }, [searchParams]);

  const groupedSchools = useMemo(() => {
    const q = search.trim().toLowerCase();
    return schools
      .map((school) => {
        const schoolMembers = members.filter((m) => m.schoolId === school.id);
        return {
          ...school,
          members: schoolMembers,
        };
      })
      .filter((g) => g.members.length > 0 || !g.isUnidentified)
      .filter((g) => {
        if (categoryFilter === 'IDENTIFIED') return !g.isUnidentified;
        if (categoryFilter === 'NEGERI') return !g.isUnidentified && /^SMAN\s/i.test(g.schoolName);
        if (categoryFilter === 'SWASTA') {
          return (
            !g.isUnidentified &&
            (/^(SMA|SMAS)\s/i.test(g.schoolName) && !/^SMAN\s/i.test(g.schoolName))
          );
        }
        if (categoryFilter === 'OTHER') {
          return !g.isUnidentified && /^(SMKS|TK)\s/i.test(g.schoolName);
        }
        if (categoryFilter === 'UNIDENTIFIED') return g.isUnidentified;
        return true;
      })
      .filter((g) => {
        if (!q) return true;
        const label = g.isUnidentified ? 'data sekolah belum tersedia' : g.schoolName.toLowerCase();
        return (
          label.includes(q) ||
          g.district.toLowerCase().includes(q) ||
          g.members.some((m) => m.fullName.toLowerCase().includes(q))
        );
      })
      .sort((a, b) => {
        if (a.isUnidentified !== b.isUnidentified) return a.isUnidentified ? 1 : -1;
        return b.members.length - a.members.length;
      });
  }, [schools, members, search, categoryFilter]);

  const modalFilteredMembers = useMemo(() => {
    if (!selectedSchool) return [];
    const q = modalTeacherSearch.trim().toLowerCase();
    if (!q) return selectedSchool.members;
    return selectedSchool.members.filter(
      (m) =>
        m.fullName.toLowerCase().includes(q) ||
        m.positionName.toLowerCase().includes(q) ||
        (m.divisionName || '').toLowerCase().includes(q) ||
        (m.organizationStatus || '').toLowerCase().includes(q)
    );
  }, [selectedSchool, modalTeacherSearch]);

  const openSchoolModal = (group: SchoolGroup) => {
    setModalTeacherSearch('');
    setSelectedSchool(group);
  };

  return (
    <div className="mx-auto max-w-[1360px] px-4 py-10 sm:px-5 sm:py-14 lg:px-10">
      <div className="glass-panel-cream flex flex-col justify-between gap-5 rounded-[1.5rem] p-5 sm:p-6 md:flex-row md:items-end md:p-8">
        <div className="min-w-0">
          <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-[#C66B4E]">
            Data Sekolah
          </p>
          <h1 className="fluid-page-title mt-2 font-serif font-semibold text-[#172B46]">
            Sebaran Sekolah Asal Anggota
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-7 text-[#5C6575]">
            Pengelompokan {groupedSchools.length} satuan pendidikan sesuai persis dengan kolom Asal
            Sekolah pada PDF Daftar Anggota resmi. Entri bernilai tanda hubung (-) dipisahkan
            sebagai data yang belum tersedia.
          </p>
        </div>

        <div className="flex min-w-0 flex-col gap-2 sm:flex-row">
          <select
            value={categoryFilter}
            onChange={(e) => {
              const next = e.target.value as SchoolCategoryFilter;
              setCategoryFilter(next);
              if (next === 'ALL') {
                setSearchParams({}, { replace: true });
              } else {
                setSearchParams({ category: next }, { replace: true });
              }
            }}
            aria-label="Filter jenis sekolah"
            className="min-h-[44px] w-full min-w-0 rounded-xl border border-[#E5DEC9] bg-white px-3 text-sm font-semibold text-[#172B46] outline-none sm:w-auto sm:text-xs"
          >
            <option value="ALL">Semua Satuan Pendidikan</option>
            <option value="IDENTIFIED">Sekolah Teridentifikasi</option>
            <option value="NEGERI">SMA Negeri (SMAN)</option>
            <option value="SWASTA">SMA Swasta (SMA / SMAS)</option>
            <option value="OTHER">Non-SMA Tercatat (SMK/TK)</option>
            <option value="UNIDENTIFIED">Sekolah Belum Tersedia (-)</option>
          </select>

          <div className="relative w-full min-w-0 sm:w-72">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-[#8C96A3]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari sekolah, kelurahan, atau guru..."
              className="min-h-[44px] w-full rounded-xl border border-[#E5DEC9] bg-white pl-10 pr-4 text-base text-[#172B46] outline-none focus:border-[#C66B4E] sm:text-sm"
            />
          </div>
        </div>
      </div>

      <div className="mt-8 grid gap-5 sm:mt-10 sm:gap-6 md:grid-cols-2">
        {groupedSchools.map((group) => (
          <section
            key={group.id}
            className={`flex min-w-0 flex-col justify-between rounded-[1.5rem] p-5 sm:p-6 ${
              group.isUnidentified
                ? 'glass-panel-cream border-[#C66B4E]/40'
                : 'glass-panel'
            }`}
          >
            <div className="min-w-0">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#E5DEC9] pb-4">
                <div className="min-w-0 flex-1">
                  <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#C66B4E]">
                    {group.isUnidentified
                      ? 'Verifikasi Internal (Sumber "-")'
                      : `${group.city}, ${group.province}`}
                  </p>
                  <h2 className="mt-1 break-words font-serif text-lg text-[#172B46] sm:text-xl">
                    {group.isUnidentified ? (
                      'Data Sekolah Belum Tersedia'
                    ) : (
                      <a
                        href={buildSchoolGoogleMapsUrl(group.schoolName)}
                        target="_blank"
                        rel="noopener noreferrer"
                        title={`Buka lokasi ${group.schoolName} di Google Maps`}
                        className="group inline-flex items-start gap-1.5 transition-colors hover:text-[#C66B4E]"
                      >
                        <MapPin className="mt-1 size-4 shrink-0 text-[#C66B4E] transition-transform group-hover:scale-110" />
                        <span className="min-w-0 break-words decoration-[#C6A46A] underline-offset-4 group-hover:underline">
                          {group.schoolName}
                        </span>
                      </a>
                    )}
                  </h2>
                  {group.district && (
                    <p className="mt-1 text-xs text-[#5C6575]">Wilayah: {group.district}</p>
                  )}
                </div>
                <div className="flex shrink-0 items-center gap-2 rounded-xl bg-[#F8F5ED] px-3 py-2 text-xs font-semibold text-[#172B46]">
                  {group.isUnidentified ? (
                    <Building2 className="size-4 text-[#C66B4E]" />
                  ) : (
                    <Users className="size-4 text-[#536B59]" />
                  )}
                  <span className="tabular-nums">{group.members.length} anggota</span>
                </div>
              </div>

              <div className="mt-4 divide-y divide-[#E5DEC9] text-sm">
                {group.members.map((m) => (
                  <div
                    key={m.id}
                    className="flex flex-col justify-between gap-1 py-3 sm:flex-row sm:items-baseline sm:gap-4"
                  >
                    <div className="min-w-0">
                      <p className="break-words font-semibold leading-snug text-[#172B46]">
                        {m.fullName}
                      </p>
                      {m.divisionName && (
                        <p className="mt-0.5 text-xs text-[#8C4A32]">{m.divisionName}</p>
                      )}
                    </div>
                    <span className="shrink-0 text-xs font-medium text-[#5C6575] sm:text-right">
                      {m.positionName}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#E5DEC9] pt-4 text-xs">
              <button
                type="button"
                onClick={() => openSchoolModal(group)}
                className="inline-flex min-h-[40px] items-center gap-1.5 font-semibold text-[#C66B4E] hover:text-[#172B46]"
              >
                <Eye className="size-3.5" /> Detail Sekolah &amp; Daftar Guru
              </button>
              {!group.isUnidentified && (
                <Link
                  to={`/formulir-keaktifan?schoolId=${encodeURIComponent(group.id)}`}
                  className="inline-flex min-h-[40px] items-center gap-1 font-semibold text-[#172B46] hover:text-[#C66B4E]"
                >
                  <FileText className="size-3.5" /> Buat Formulir
                </Link>
              )}
            </div>
          </section>
        ))}
      </div>

      {/* School Detail Modal */}
      {selectedSchool && (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-[#172B46]/70 p-3 backdrop-blur-xs sm:p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="glass-panel-solid max-h-[90dvh] w-full max-w-4xl overflow-y-auto rounded-[1.5rem] shadow-2xl">
            <div className="flex items-start justify-between gap-3 bg-[#172B46] px-5 py-4 text-[#F8F5ED] sm:px-6 sm:py-5">
              <div className="min-w-0">
                <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#E5C895]">
                  Detail Satuan Pendidikan · {selectedSchool.members.length} Anggota
                </p>
                <h2 className="mt-1 break-words font-serif text-lg sm:text-xl">
                  {selectedSchool.isUnidentified ? (
                    'Data Sekolah Belum Tersedia (Sumber "-")'
                  ) : (
                    <a
                      href={buildSchoolGoogleMapsUrl(selectedSchool.schoolName)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-start gap-1.5 decoration-[#C6A46A] underline-offset-4 hover:text-[#E5C895] hover:underline"
                    >
                      <MapPin className="mt-1 size-4 shrink-0 text-[#C6A46A]" />
                      <span className="min-w-0 break-words">{selectedSchool.schoolName}</span>
                    </a>
                  )}
                </h2>
                <p className="mt-1 text-xs text-[#D9E2EC]">
                  {selectedSchool.city}, Provinsi {selectedSchool.province}
                  {selectedSchool.district ? ` · ${selectedSchool.district}` : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedSchool(null)}
                aria-label="Tutup detail sekolah"
                className="grid size-11 shrink-0 place-items-center rounded-full border border-white/20 hover:bg-white/10"
              >
                <X className="size-4" />
              </button>
            </div>

            <div className="space-y-4 p-4 sm:space-y-5 sm:p-6">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-[#8C96A3]" />
                <input
                  type="text"
                  value={modalTeacherSearch}
                  onChange={(e) => setModalTeacherSearch(e.target.value)}
                  placeholder="Cari nama guru, jabatan, atau bidang..."
                  className="min-h-[44px] w-full rounded-xl border border-[#E5DEC9] bg-white pl-10 pr-4 text-sm text-[#172B46] outline-none focus:border-[#C66B4E] sm:text-xs"
                />
              </div>

              {/* Mobile Vertical Cards inside School Modal (< md) */}
              <div className="space-y-2.5 md:hidden">
                {modalFilteredMembers.length === 0 ? (
                  <p className="rounded-2xl border border-[#E5DEC9] bg-white p-5 text-center text-xs text-[#5C6575]">
                    Tidak ada guru yang cocok dengan pencarian di sekolah ini.
                  </p>
                ) : (
                  modalFilteredMembers.map((m) => (
                    <div
                      key={m.id}
                      className="rounded-2xl border border-[#E5DEC9] bg-white p-4 text-xs"
                    >
                      <p className="font-serif text-base font-semibold text-[#172B46]">
                        {m.fullName}
                      </p>
                      <p className="mt-1 font-medium text-[#30343B]">
                        {m.positionName}
                        {m.divisionName ? ` · ${m.divisionName}` : ''}
                      </p>
                      <p className="mt-1.5 text-[#5C6575]">
                        {m.organizationStatus || 'Anggota MGMP'} · Keaktifan:{' '}
                        {m.membershipStatus || 'Belum diperbarui'}
                      </p>
                      <p className="mt-1 font-semibold text-[#536B59]">{m.verificationStatus}</p>
                    </div>
                  ))
                )}
              </div>

              {/* Desktop Table inside School Modal (>= md) */}
              <div className="hidden overflow-x-auto rounded-2xl border border-[#E5DEC9] bg-white md:block">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#E5DEC9] bg-[#EFE9D9]/60 text-[#5C6575]">
                    <tr>
                      <th className="px-4 py-3">Nama Guru</th>
                      <th className="px-4 py-3">Jabatan Organisasi</th>
                      <th className="px-4 py-3">Bidang Kepengurusan</th>
                      <th className="px-4 py-3">Status Keanggotaan</th>
                      <th className="px-4 py-3">Keaktifan</th>
                      <th className="px-4 py-3">Status Data</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5DEC9]">
                    {modalFilteredMembers.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="px-4 py-6 text-center text-[#5C6575]">
                          Tidak ada guru yang cocok dengan pencarian di sekolah ini.
                        </td>
                      </tr>
                    ) : (
                      modalFilteredMembers.map((m) => (
                        <tr key={m.id}>
                          <td className="px-4 py-3 font-semibold text-[#172B46]">{m.fullName}</td>
                          <td className="px-4 py-3 text-[#30343B]">{m.positionName}</td>
                          <td className="px-4 py-3 text-[#5C6575]">
                            {m.divisionName || '-'}
                          </td>
                          <td className="px-4 py-3 text-[#5C6575]">
                            {m.organizationStatus || 'Anggota MGMP'}
                          </td>
                          <td className="px-4 py-3 text-[#5C6575]">
                            {m.membershipStatus || 'Belum diperbarui'}
                          </td>
                          <td className="px-4 py-3 text-[#536B59]">{m.verificationStatus}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              <div className="flex flex-col justify-end gap-2.5 sm:flex-row sm:flex-wrap sm:gap-3">
                <Link
                  to={`/direktori?schoolId=${encodeURIComponent(selectedSchool.id)}`}
                  onClick={() => setSelectedSchool(null)}
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full border border-[#E5DEC9] bg-white px-4 text-xs font-semibold text-[#172B46]"
                >
                  Lihat di Direktori <ArrowRight className="size-3.5" />
                </Link>
                {!selectedSchool.isUnidentified && (
                  <Link
                    to={`/formulir-keaktifan?schoolId=${encodeURIComponent(selectedSchool.id)}`}
                    onClick={() => setSelectedSchool(null)}
                    className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full bg-[#C66B4E] px-5 text-xs font-bold text-white"
                  >
                    Buat Formulir Konfirmasi Sekolah
                  </Link>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
