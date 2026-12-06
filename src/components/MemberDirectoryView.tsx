import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  Camera,
  Download,
  Eye,
  LayoutGrid,
  MapPin,
  Search,
  Table2,
  Trash2,
  X,
} from 'lucide-react';
import { usePortal } from '../context/PortalContext';
import { MemberAvatar } from './MemberAvatar';
import { PhotoCropModal } from './PhotoCropModal';
import { exportMembersToCsv } from '../lib/documentExport';
import { deleteMemberPhoto, saveMemberPhoto } from '../lib/firestoreStore';
import { uploadMemberPhotoToDrive } from '../lib/workspaceApi';
import {
  buildSchoolGoogleMapsUrl,
  DIVISION_OPTIONS,
  OFFICIAL_ORG_IDENTITY,
  POSITION_OPTIONS,
} from '../lib/officialSeedData';
import type { MemberPublic } from '../types/portal';

type SortOption = 'source' | 'name-asc' | 'name-desc' | 'school';

function getCompletenessText(m: MemberPublic): string {
  const issues: string[] = [];
  if (m.isEmailAsName) issues.push('Nama masih berupa email');
  if (m.isSchoolMissing) issues.push('Sekolah belum tersedia');
  if (m.potentialDuplicate) issues.push('Potensi duplikat');
  if (m.hasSourceConflict) issues.push('Perbedaan data antar dokumen');
  if (issues.length > 0) return `Perlu verifikasi (${issues.join(', ')})`;
  if (m.verificationStatus === 'Disetujui') return 'Terverifikasi';
  return 'Belum diperbarui (menunggu pemutakhiran)';
}

interface MemberDirectoryViewProps {
  embedded?: boolean;
}

export function MemberDirectoryView({ embedded = false }: MemberDirectoryViewProps) {
  const {
    user,
    members,
    schools,
    isAdmin,
    privateMembers,
    driveAccessToken,
    workspaceConfig,
    notify,
  } = usePortal();
  const [searchParams] = useSearchParams();

  const [searchText, setSearchText] = useState('');
  const [schoolFilter, setSchoolFilter] = useState(searchParams.get('schoolId') || 'ALL');
  const [positionFilter, setPositionFilter] = useState('ALL');
  const [divisionFilter, setDivisionFilter] = useState('ALL');
  const [completenessFilter, setCompletenessFilter] = useState<'ALL' | 'COMPLETE' | 'INCOMPLETE'>(
    'ALL'
  );
  const [sortBy, setSortBy] = useState<SortOption>('source');
  const [pageSize, setPageSize] = useState<10 | 25 | 50 | 100>(10);
  const [page, setPage] = useState(1);
  const [viewMode, setViewMode] = useState<'table' | 'cards'>('table');
  const [detailMember, setDetailMember] = useState<MemberPublic | null>(null);
  const [cropOpen, setCropOpen] = useState(false);
  const [deletingPhoto, setDeletingPhoto] = useState(false);

  const uniquePositions = useMemo(() => {
    const set = new Set<string>(POSITION_OPTIONS);
    members.forEach((m) => {
      if (m.positionName) set.add(m.positionName);
    });
    return Array.from(set);
  }, [members]);

  const summaryCounts = useMemo(() => {
    const verified = members.filter((m) => m.verificationStatus === 'Disetujui').length;
    const needReview = members.filter(
      (m) => m.isEmailAsName || m.isSchoolMissing || m.potentialDuplicate || m.hasSourceConflict
    ).length;
    const missingSchool = members.filter((m) => m.isSchoolMissing).length;
    return { total: members.length, verified, needReview, missingSchool };
  }, [members]);

  const filtered = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return members
      .filter((m) => {
        const displaySchool = m.isSchoolMissing ? 'Belum tersedia' : m.schoolName;
        const matchSearch =
          !q ||
          m.fullName.toLowerCase().includes(q) ||
          displaySchool.toLowerCase().includes(q) ||
          m.positionName.toLowerCase().includes(q) ||
          (m.divisionName || '').toLowerCase().includes(q) ||
          (m.organizationStatus || '').toLowerCase().includes(q) ||
          `#${m.sourceNumber}`.includes(q) ||
          String(m.sourceNumber) === q;
        const matchSchool = schoolFilter === 'ALL' || m.schoolId === schoolFilter;
        const matchPosition = positionFilter === 'ALL' || m.positionName === positionFilter;
        const matchDivision =
          divisionFilter === 'ALL'
            ? true
            : divisionFilter === 'UMUM'
            ? !m.divisionName
            : (m.divisionName || '') === divisionFilter;
        const isIncomplete =
          m.isEmailAsName ||
          m.isSchoolMissing ||
          m.potentialDuplicate ||
          m.hasSourceConflict ||
          m.verificationStatus !== 'Disetujui';
        const matchComplete =
          completenessFilter === 'ALL' ||
          (completenessFilter === 'COMPLETE' ? !isIncomplete : isIncomplete);
        return matchSearch && matchSchool && matchPosition && matchDivision && matchComplete;
      })
      .sort((a, b) => {
        if (sortBy === 'name-asc') return a.fullName.localeCompare(b.fullName, 'id');
        if (sortBy === 'name-desc') return b.fullName.localeCompare(a.fullName, 'id');
        if (sortBy === 'school') {
          const sa = a.isSchoolMissing ? 'zzz' : a.schoolName;
          const sb = b.isSchoolMissing ? 'zzz' : b.schoolName;
          return sa.localeCompare(sb, 'id');
        }
        return a.sourceNumber - b.sourceNumber;
      });
  }, [members, searchText, schoolFilter, positionFilter, divisionFilter, completenessFilter, sortBy]);

  const maxPage = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, maxPage);
  const startIdx = (safePage - 1) * pageSize;
  const visible = filtered.slice(startIdx, startIdx + pageSize);

  const liveDetailMember = useMemo(
    () => (detailMember ? members.find((m) => m.id === detailMember.id) || detailMember : null),
    [detailMember, members]
  );

  const canManageDetailPhoto = Boolean(
    liveDetailMember && user && (isAdmin || liveDetailMember.ownerUid === user.uid)
  );

  const hasActiveFilters =
    searchText.trim().length > 0 ||
    schoolFilter !== 'ALL' ||
    positionFilter !== 'ALL' ||
    divisionFilter !== 'ALL' ||
    completenessFilter !== 'ALL';

  const handleSaveDetailPhoto = async (result: { dataUrl: string; mimeType: string }) => {
    if (!liveDetailMember || !user) return;
    await saveMemberPhoto({
      memberId: liveDetailMember.id,
      dataUrl: result.dataUrl,
      mimeType: result.mimeType,
      ownerUid: liveDetailMember.ownerUid || (isAdmin ? undefined : user.uid),
      updatedByUid: user.uid,
      updatedByLabel: isAdmin ? 'Pengurus MGMP' : liveDetailMember.fullName,
    });

    const isTargetDriveConnected =
      isAdmin &&
      Boolean(driveAccessToken) &&
      Boolean(workspaceConfig?.folderFotoProfilId) &&
      workspaceConfig?.connectedEmail?.toLowerCase() ===
        OFFICIAL_ORG_IDENTITY.driveStorageEmail.toLowerCase();

    if (isTargetDriveConnected && workspaceConfig?.folderFotoProfilId) {
      try {
        const uploaded = await uploadMemberPhotoToDrive({
          folderId: workspaceConfig.folderFotoProfilId,
          memberId: liveDetailMember.id,
          memberName: liveDetailMember.fullName,
          dataUrl: result.dataUrl,
        });
        await saveMemberPhoto({
          memberId: liveDetailMember.id,
          dataUrl: result.dataUrl,
          mimeType: result.mimeType,
          driveFileId: uploaded.file.id,
          driveWebViewLink: uploaded.file.webViewLink || '',
          ownerUid: liveDetailMember.ownerUid || (isAdmin ? undefined : user.uid),
          updatedByUid: user.uid,
          updatedByLabel: 'Pengurus MGMP',
          alsoUpdateMemberDoc: true,
        });
      } catch {
        // Keep Firestore photo active even if optional Drive sync fails
      }
    }
    notify('success', `Foto profil ${liveDetailMember.fullName} berhasil diperbarui.`);
  };

  const handleDeleteDetailPhoto = async () => {
    if (!liveDetailMember || !canManageDetailPhoto) return;
    setDeletingPhoto(true);
    try {
      await deleteMemberPhoto({
        memberId: liveDetailMember.id,
        alsoClearMemberDriveMeta: isAdmin,
      });
      notify(
        'info',
        `Foto profil ${liveDetailMember.fullName} dihapus. Avatar ilustrasi otomatis aktif.`
      );
    } catch (err: unknown) {
      notify('error', err instanceof Error ? err.message : 'Gagal menghapus foto profil.');
    } finally {
      setDeletingPhoto(false);
    }
  };

  const handleExport = () => {
    exportMembersToCsv(filtered);
    notify('success', `Berhasil mengekspor ${filtered.length} entri ke CSV.`);
  };

  const renderMemberCard = (m: MemberPublic) => (
    <article
      key={m.id}
      className="glass-panel flex min-w-0 flex-col justify-between rounded-[1.25rem] p-4 sm:p-5"
    >
      <div className="min-w-0">
        <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1 text-xs text-[#5C6575]">
          <span className="min-w-0 font-semibold text-[#8C4A32]">
            {m.divisionName || 'Keanggotaan Umum'}
          </span>
          <span className="shrink-0 font-medium text-[#172B46]">{m.positionName}</span>
        </div>

        <div className="mt-3 flex items-center gap-3">
          <MemberAvatar
            memberId={m.id}
            fullName={m.fullName}
            photoUrl={m.photoUrl}
            size="md"
            onClick={() => setDetailMember(m)}
          />
          <div className="min-w-0 flex-1">
            <h3 className="break-words font-serif text-lg leading-snug font-semibold text-[#172B46] sm:text-xl">
              {m.fullName}
            </h3>
            {(m.isEmailAsName || m.potentialDuplicate) && (
              <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[11px] text-[#8C4A32]">
                {m.isEmailAsName && (
                  <span className="inline-flex items-center gap-1">
                    <AlertTriangle className="size-3 shrink-0" /> Nama sumber berupa email
                  </span>
                )}
                {m.potentialDuplicate && <span>· Potensi duplikat</span>}
              </p>
            )}
          </div>
        </div>

        <p className="mt-3 flex items-start gap-2 text-xs leading-relaxed text-[#5C6575]">
          <MapPin className="mt-0.5 size-3.5 shrink-0 text-[#C66B4E]" />
          {m.isSchoolMissing ? (
            <span>Sekolah belum tersedia</span>
          ) : (
            <a
              href={buildSchoolGoogleMapsUrl(m.schoolName)}
              target="_blank"
              rel="noopener noreferrer"
              title={`Buka lokasi ${m.schoolName} di Google Maps`}
              className="min-w-0 break-words decoration-[#C6A46A] underline-offset-4 hover:text-[#C66B4E] hover:underline"
            >
              {m.schoolName}
            </a>
          )}
        </p>

        <p className="mt-2 break-words text-[11px] leading-relaxed text-[#5C6575]">
          {m.organizationStatus || 'Anggota MGMP'} · Keaktifan:{' '}
          {m.membershipStatus || 'Belum diperbarui'}
        </p>
      </div>

      <div className="mt-4 flex items-center justify-between gap-2 border-t border-[#E5DEC9] pt-3 text-xs">
        <span className="min-w-0 truncate font-medium text-[#536B59]">
          {getCompletenessText(m)}
        </span>
        <button
          type="button"
          onClick={() => setDetailMember(m)}
          className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-full bg-[#172B46]/8 px-3.5 font-semibold text-[#C66B4E] transition-colors hover:bg-[#172B46] hover:text-[#F8F5ED] active:scale-95"
        >
          <Eye className="size-3.5" /> Rincian
        </button>
      </div>
    </article>
  );

  return (
    <div className={embedded ? 'min-w-0' : 'mx-auto max-w-[1360px] px-4 py-10 sm:px-5 sm:py-14 lg:px-10'}>
      <div className="glass-panel-cream flex flex-col justify-between gap-4 rounded-[1.5rem] p-5 sm:p-6 md:flex-row md:items-end md:p-8">
        <div className="min-w-0">
          <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-[#C66B4E]">
            Direktori Anggota
          </p>
          {embedded ? (
            <h2 className="fluid-page-title mt-2 font-serif font-semibold text-[#172B46]">
              Direktori Guru MGMP Bahasa Indonesia SMA
            </h2>
          ) : (
            <h1 className="fluid-page-title mt-2 font-serif font-semibold text-[#172B46]">
              Direktori Guru MGMP Bahasa Indonesia SMA
            </h1>
          )}
          <p className="mt-2.5 max-w-2xl text-sm leading-relaxed text-[#5C6575]">
            Menampilkan {summaryCounts.total} entri anggota sesuai ejaan nama, gelar akademik,
            satuan pendidikan, serta jabatan struktur organisasi SK Pengurus 2026–2029.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="hidden rounded-full border border-[#E5DEC9] bg-white p-1 md:inline-flex">
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold ${
                viewMode === 'table' ? 'bg-[#172B46] text-[#F8F5ED]' : 'text-[#5C6575]'
              }`}
            >
              <Table2 className="size-3.5" /> Tabel
            </button>
            <button
              type="button"
              onClick={() => setViewMode('cards')}
              className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold ${
                viewMode === 'cards' ? 'bg-[#172B46] text-[#F8F5ED]' : 'text-[#5C6575]'
              }`}
            >
              <LayoutGrid className="size-3.5" /> Kartu
            </button>
          </div>
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-[#E5DEC9] bg-white px-4 text-xs font-semibold text-[#172B46] hover:border-[#C66B4E] active:scale-[0.98]"
          >
            <Download className="size-3.5 text-[#C66B4E]" /> Unduh CSV
          </button>
        </div>
      </div>

      {/* Directory Summary Metrics */}
      <div className="mt-5 grid grid-cols-2 gap-3 sm:mt-6 sm:grid-cols-4">
        <div className="glass-panel min-w-0 rounded-2xl p-4">
          <p className="font-serif text-2xl font-semibold text-[#172B46] tabular-nums">
            {summaryCounts.total}
          </p>
          <p className="mt-1 text-[11px] font-semibold text-[#5C6575]">Total Anggota Tercatat</p>
        </div>
        <div className="glass-panel min-w-0 rounded-2xl p-4">
          <p className="font-serif text-2xl font-semibold text-[#536B59] tabular-nums">
            {summaryCounts.verified}
          </p>
          <p className="mt-1 text-[11px] font-semibold text-[#5C6575]">Data Terverifikasi</p>
        </div>
        <div className="glass-panel min-w-0 rounded-2xl p-4">
          <p className="font-serif text-2xl font-semibold text-[#8C4A32] tabular-nums">
            {summaryCounts.needReview}
          </p>
          <p className="mt-1 text-[11px] font-semibold text-[#5C6575]">Perlu Verifikasi Sumber</p>
        </div>
        <div className="glass-panel min-w-0 rounded-2xl p-4">
          <p className="font-serif text-2xl font-semibold text-[#C66B4E] tabular-nums">
            {summaryCounts.missingSchool}
          </p>
          <p className="mt-1 text-[11px] font-semibold text-[#5C6575]">Sekolah Belum Tersedia</p>
        </div>
      </div>

      {/* Filters Toolbar (min-h-[44px] touch controls + min-w-0 anti-overflow) */}
      <div className="glass-panel mt-5 grid gap-3 rounded-[1.5rem] p-4 sm:p-5 md:grid-cols-2 lg:grid-cols-6">
        <div className="relative min-w-0 md:col-span-2 lg:col-span-2">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-[#8C96A3]" />
          <input
            type="text"
            value={searchText}
            onChange={(e) => {
              setSearchText(e.target.value);
              setPage(1);
            }}
            aria-label="Cari anggota direktori"
            placeholder="Cari nama guru, jabatan, bidang, atau sekolah..."
            className="min-h-[44px] w-full rounded-xl border border-[#E5DEC9] bg-white pl-10 pr-10 text-base text-[#172B46] outline-none focus:border-[#C66B4E] sm:text-sm"
          />
          {searchText && (
            <button
              type="button"
              onClick={() => {
                setSearchText('');
                setPage(1);
              }}
              aria-label="Hapus kata kunci pencarian"
              className="absolute right-1.5 top-1/2 grid size-9 -translate-y-1/2 place-items-center rounded-full text-[#8C96A3] hover:bg-[#EFE9D9] hover:text-[#172B46]"
            >
              <X className="size-4" />
            </button>
          )}
        </div>

        <select
          value={schoolFilter}
          onChange={(e) => {
            setSchoolFilter(e.target.value);
            setPage(1);
          }}
          aria-label="Filter sekolah asal"
          className="min-h-[44px] w-full min-w-0 rounded-xl border border-[#E5DEC9] bg-white px-3 text-sm font-medium text-[#172B46] outline-none sm:text-xs"
        >
          <option value="ALL">Semua Sekolah</option>
          {schools.map((s) => (
            <option key={s.id} value={s.id}>
              {s.isUnidentified ? 'Belum tersedia (data "-")' : s.schoolName}
            </option>
          ))}
        </select>

        <select
          value={divisionFilter}
          onChange={(e) => {
            setDivisionFilter(e.target.value);
            setPage(1);
          }}
          aria-label="Filter bidang kepengurusan"
          className="min-h-[44px] w-full min-w-0 rounded-xl border border-[#E5DEC9] bg-white px-3 text-sm font-medium text-[#172B46] outline-none sm:text-xs"
        >
          <option value="ALL">Semua Bidang</option>
          {DIVISION_OPTIONS.filter(Boolean).map((div) => (
            <option key={div} value={div}>
              {div}
            </option>
          ))}
          <option value="UMUM">Keanggotaan Umum</option>
        </select>

        <select
          value={positionFilter}
          onChange={(e) => {
            setPositionFilter(e.target.value);
            setPage(1);
          }}
          aria-label="Filter jabatan organisasi"
          className="min-h-[44px] w-full min-w-0 rounded-xl border border-[#E5DEC9] bg-white px-3 text-sm font-medium text-[#172B46] outline-none sm:text-xs"
        >
          <option value="ALL">Semua Jabatan</option>
          {uniquePositions.map((pos) => (
            <option key={pos} value={pos}>
              {pos}
            </option>
          ))}
        </select>

        <div className="grid min-w-0 grid-cols-2 gap-2">
          <select
            value={completenessFilter}
            onChange={(e) => {
              setCompletenessFilter(e.target.value as typeof completenessFilter);
              setPage(1);
            }}
            aria-label="Filter kelengkapan data"
            className="min-h-[44px] w-full min-w-0 rounded-xl border border-[#E5DEC9] bg-white px-2.5 text-sm font-medium text-[#172B46] outline-none sm:text-xs"
          >
            <option value="ALL">Semua Data</option>
            <option value="COMPLETE">Terverifikasi</option>
            <option value="INCOMPLETE">Perlu Verifikasi</option>
          </select>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortOption)}
            aria-label="Urutkan anggota"
            className="min-h-[44px] w-full min-w-0 rounded-xl border border-[#E5DEC9] bg-white px-2.5 text-sm font-medium text-[#172B46] outline-none sm:text-xs"
          >
            <option value="source">Urutan Standar</option>
            <option value="name-asc">Nama A–Z</option>
            <option value="name-desc">Nama Z–A</option>
            <option value="school">Asal Sekolah</option>
          </select>
        </div>
      </div>

      {hasActiveFilters && (
        <div className="glass-panel-cream mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl px-4 py-2.5 text-xs text-[#5C6575]">
          <span className="tabular-nums">
            Ditemukan <strong className="text-[#172B46]">{filtered.length}</strong> dari{' '}
            {members.length} anggota tercatat
          </span>
          <button
            type="button"
            onClick={() => {
              setSearchText('');
              setSchoolFilter('ALL');
              setPositionFilter('ALL');
              setDivisionFilter('ALL');
              setCompletenessFilter('ALL');
              setPage(1);
            }}
            className="min-h-[36px] font-semibold text-[#C66B4E] hover:underline"
          >
            Reset semua filter
          </button>
        </div>
      )}

      {/* Directory Content: Mobile ALWAYS Vertical Cards (< md), Desktop respects viewMode */}
      {filtered.length === 0 ? (
        <div className="glass-panel mt-6 rounded-[1.5rem] p-8 text-center sm:p-10">
          <p className="font-serif text-xl text-[#172B46]">Tidak ada data anggota yang cocok</p>
          <p className="mt-2 text-sm text-[#5C6575]">
            Coba ubah kata kunci pencarian atau reset filter yang dipilih.
          </p>
        </div>
      ) : (
        <>
          {/* Smartphone Vertical Cards (< md) */}
          <div className="mt-5 grid gap-3.5 md:hidden">{visible.map(renderMemberCard)}</div>

          {/* Tablet & Desktop Table or Cards (>= md) */}
          <div className="hidden md:block">
            {viewMode === 'table' ? (
              <div className="glass-panel-solid mt-6 overflow-hidden rounded-[1.5rem]">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-[#E5DEC9] bg-[#EFE9D9]/60 text-xs font-bold uppercase tracking-[0.08em] text-[#5C6575]">
                      <tr>
                        <th className="px-5 py-3.5">Nama Anggota</th>
                        <th className="px-5 py-3.5">Asal Sekolah</th>
                        <th className="px-5 py-3.5">Jabatan &amp; Bidang</th>
                        <th className="px-5 py-3.5">Keanggotaan &amp; Keaktifan</th>
                        <th className="px-5 py-3.5">Kelengkapan Data</th>
                        <th className="px-5 py-3.5 text-right">Detail</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E5DEC9]">
                      {visible.map((m) => (
                        <tr key={m.id} className="hover:bg-[#F8F5ED]/60">
                          <td className="px-5 py-3.5 font-semibold text-[#172B46]">
                            <div className="flex items-center gap-3">
                              <MemberAvatar
                                memberId={m.id}
                                fullName={m.fullName}
                                photoUrl={m.photoUrl}
                                size="sm"
                                onClick={() => setDetailMember(m)}
                              />
                              <div className="min-w-0">
                                <div>{m.fullName}</div>
                                {m.isEmailAsName && (
                                  <span className="mt-0.5 inline-flex items-center gap-1 text-[11px] font-normal text-[#8C4A32]">
                                    <AlertTriangle className="size-3" /> Nama sumber berupa alamat
                                    email
                                  </span>
                                )}
                                {m.potentialDuplicate && (
                                  <span className="mt-0.5 ml-2 inline-flex items-center gap-1 text-[11px] font-normal text-[#8C4A32]">
                                    · Potensi duplikat
                                  </span>
                                )}
                              </div>
                            </div>
                          </td>
                          <td className="px-5 py-3.5 text-[#5C6575]">
                            {m.isSchoolMissing ? (
                              'Belum tersedia'
                            ) : (
                              <a
                                href={buildSchoolGoogleMapsUrl(m.schoolName)}
                                target="_blank"
                                rel="noopener noreferrer"
                                title={`Buka lokasi ${m.schoolName} di Google Maps`}
                                className="group inline-flex items-start gap-1.5 text-[#5C6575] transition-colors hover:text-[#C66B4E]"
                              >
                                <MapPin className="mt-0.5 size-3.5 shrink-0 text-[#C66B4E] transition-transform group-hover:scale-110" />
                                <span className="decoration-[#C6A46A] underline-offset-4 group-hover:underline">
                                  {m.schoolName}
                                </span>
                              </a>
                            )}
                          </td>
                          <td className="px-5 py-3.5">
                            <div className="font-medium text-[#30343B]">{m.positionName}</div>
                            {m.divisionName && (
                              <div className="mt-0.5 text-xs text-[#8C4A32]">{m.divisionName}</div>
                            )}
                          </td>
                          <td className="px-5 py-3.5 text-xs">
                            <div className="font-medium text-[#172B46]">
                              {m.organizationStatus || 'Anggota MGMP'}
                            </div>
                            <div className="mt-0.5 text-[#5C6575]">
                              Keaktifan: {m.membershipStatus || 'Belum diperbarui'}
                            </div>
                          </td>
                          <td className="px-5 py-3.5 text-xs text-[#536B59]">
                            {getCompletenessText(m)}
                          </td>
                          <td className="px-5 py-3.5 text-right">
                            <button
                              type="button"
                              onClick={() => setDetailMember(m)}
                              className="inline-flex min-h-[36px] items-center gap-1 text-xs font-semibold text-[#C66B4E] hover:text-[#172B46]"
                            >
                              <Eye className="size-3.5" /> Rincian
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : (
              <div className="mt-6 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {visible.map(renderMemberCard)}
              </div>
            )}
          </div>
        </>
      )}

      {/* Pagination Bar */}
      <div className="glass-panel-cream mt-6 flex flex-col justify-between gap-3 rounded-2xl px-4 py-3.5 text-xs text-[#5C6575] sm:flex-row sm:items-center sm:px-5">
        <div className="flex flex-wrap items-center justify-between gap-3 sm:justify-start">
          <span className="tabular-nums">
            Menampilkan {filtered.length === 0 ? 0 : startIdx + 1}–
            {Math.min(startIdx + visible.length, filtered.length)} dari {filtered.length} anggota
          </span>
          <select
            value={pageSize}
            onChange={(e) => {
              setPageSize(Number(e.target.value) as 10 | 25 | 50 | 100);
              setPage(1);
            }}
            aria-label="Jumlah data per halaman"
            className="min-h-[40px] rounded-lg border border-[#E5DEC9] bg-white px-2.5 text-xs text-[#172B46]"
          >
            <option value={10}>10 / hal</option>
            <option value={25}>25 / hal</option>
            <option value={50}>50 / hal</option>
            <option value={100}>100 / hal</option>
          </select>
        </div>

        <div className="flex items-center justify-between gap-2 sm:justify-end">
          <button
            type="button"
            disabled={safePage <= 1}
            onClick={() => setPage(safePage - 1)}
            className="min-h-[44px] rounded-full border border-[#E5DEC9] bg-white px-4 font-semibold text-[#172B46] disabled:opacity-40 sm:min-h-[38px]"
          >
            Sebelumnya
          </button>
          <span className="px-2 text-center tabular-nums">
            Hal {safePage} / {maxPage}
          </span>
          <button
            type="button"
            disabled={safePage >= maxPage}
            onClick={() => setPage(safePage + 1)}
            className="min-h-[44px] rounded-full border border-[#E5DEC9] bg-white px-4 font-semibold text-[#172B46] disabled:opacity-40 sm:min-h-[38px]"
          >
            Berikutnya
          </button>
        </div>
      </div>

      {/* Member Detail Modal */}
      {liveDetailMember && (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-[#172B46]/70 p-3 backdrop-blur-xs sm:p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="glass-panel-solid w-full max-w-lg overflow-hidden rounded-[1.5rem] shadow-2xl">
            <div className="flex items-center justify-between gap-3 bg-[#172B46] px-5 py-4 text-[#F8F5ED] sm:px-6">
              <div className="min-w-0">
                <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#E5C895]">
                  Rincian Data Anggota
                </p>
                <h2 className="mt-1 truncate font-serif text-lg sm:text-xl">
                  {liveDetailMember.fullName}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setDetailMember(null)}
                aria-label="Tutup detail anggota"
                className="grid size-11 shrink-0 place-items-center rounded-full border border-white/20 hover:bg-white/10"
              >
                <X className="size-4" />
              </button>
            </div>

            <div className="max-h-[78dvh] space-y-4 overflow-y-auto p-4 text-sm sm:p-6">
              <div className="flex flex-col gap-4 rounded-2xl border border-[#E5DEC9] bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-3.5">
                  <MemberAvatar
                    memberId={liveDetailMember.id}
                    fullName={liveDetailMember.fullName}
                    photoUrl={liveDetailMember.photoUrl}
                    size="xl"
                  />
                  <div className="min-w-0 text-xs">
                    <p className="font-mono text-[11px] font-semibold text-[#8C4A32]">
                      Entri #{liveDetailMember.sourceNumber}
                    </p>
                    <p className="mt-0.5 font-serif text-base font-semibold text-[#172B46]">
                      {liveDetailMember.positionName}
                    </p>
                    <p className="mt-1 text-[11px] text-[#5C6575]">
                      {liveDetailMember.photoUrl
                        ? 'Foto profil terunggah'
                        : 'Avatar ilustrasi otomatis'}
                    </p>
                  </div>
                </div>

                {canManageDetailPhoto ? (
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setCropOpen(true)}
                      className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-[#172B46] px-4 text-xs font-bold text-[#F8F5ED] hover:bg-[#C66B4E]"
                    >
                      <Camera className="size-3.5" />
                      {liveDetailMember.photoUrl ? 'Ganti Foto' : 'Upload Foto'}
                    </button>
                    {liveDetailMember.photoUrl && (
                      <button
                        type="button"
                        disabled={deletingPhoto}
                        onClick={handleDeleteDetailPhoto}
                        className="inline-flex min-h-[44px] items-center gap-1 rounded-full border border-[#C66B4E]/40 px-3.5 text-xs font-semibold text-[#8C4A32] hover:bg-[#C66B4E]/10 disabled:opacity-50"
                      >
                        <Trash2 className="size-3.5" />
                        {deletingPhoto ? 'Menghapus...' : 'Hapus'}
                      </button>
                    )}
                  </div>
                ) : (
                  <p className="text-[11px] leading-4 text-[#5C6575] sm:max-w-[190px]">
                    Anggota dapat mengunggah atau mengajukan foto miliknya melalui menu
                    Pemutakhiran.
                  </p>
                )}
              </div>

              <dl className="divide-y divide-[#E5DEC9] rounded-2xl border border-[#E5DEC9] bg-white px-4">
                <div className="flex flex-col justify-between gap-1 py-3 sm:flex-row sm:gap-4">
                  <dt className="shrink-0 text-xs text-[#5C6575]">Asal Sekolah</dt>
                  <dd className="min-w-0 break-words font-semibold text-[#172B46] sm:text-right">
                    {liveDetailMember.isSchoolMissing ? (
                      'Belum tersedia'
                    ) : (
                      <a
                        href={buildSchoolGoogleMapsUrl(liveDetailMember.schoolName)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-start gap-1.5 text-[#172B46] decoration-[#C6A46A] underline-offset-4 hover:text-[#C66B4E] hover:underline sm:justify-end"
                      >
                        <MapPin className="mt-0.5 size-3.5 shrink-0 text-[#C66B4E]" />
                        <span className="min-w-0 break-words">{liveDetailMember.schoolName}</span>
                      </a>
                    )}
                  </dd>
                </div>
                <div className="flex flex-col justify-between gap-1 py-3 sm:flex-row sm:gap-4">
                  <dt className="shrink-0 text-xs text-[#5C6575]">Jabatan Organisasi</dt>
                  <dd className="min-w-0 break-words font-semibold text-[#172B46] sm:text-right">
                    {liveDetailMember.positionName}
                  </dd>
                </div>
                <div className="flex flex-col justify-between gap-1 py-3 sm:flex-row sm:gap-4">
                  <dt className="shrink-0 text-xs text-[#5C6575]">Bidang Kepengurusan</dt>
                  <dd className="min-w-0 break-words text-[#172B46] sm:text-right">
                    {liveDetailMember.divisionName || '-'}
                  </dd>
                </div>
                <div className="flex flex-col justify-between gap-1 py-3 sm:flex-row sm:gap-4">
                  <dt className="shrink-0 text-xs text-[#5C6575]">Status Keanggotaan</dt>
                  <dd className="min-w-0 break-words text-[#172B46] sm:text-right">
                    {liveDetailMember.organizationStatus || 'Anggota MGMP'}
                  </dd>
                </div>
                <div className="flex flex-col justify-between gap-1 py-3 sm:flex-row sm:gap-4">
                  <dt className="shrink-0 text-xs text-[#5C6575]">Status Kepegawaian</dt>
                  <dd className="min-w-0 break-words text-[#172B46] sm:text-right">
                    {liveDetailMember.employmentStatus || 'Belum tersedia'}
                  </dd>
                </div>
                <div className="flex flex-col justify-between gap-1 py-3 sm:flex-row sm:gap-4">
                  <dt className="shrink-0 text-xs text-[#5C6575]">Status Keaktifan</dt>
                  <dd className="min-w-0 break-words text-[#172B46] sm:text-right">
                    {liveDetailMember.membershipStatus || 'Belum diperbarui'}
                  </dd>
                </div>
                <div className="flex flex-col justify-between gap-1 py-3 sm:flex-row sm:gap-4">
                  <dt className="shrink-0 text-xs text-[#5C6575]">Kelengkapan Data</dt>
                  <dd className="min-w-0 break-words font-medium text-[#536B59] sm:text-right">
                    {getCompletenessText(liveDetailMember)}
                  </dd>
                </div>
                <div className="flex flex-col justify-between gap-1 py-3 sm:flex-row sm:gap-4">
                  <dt className="shrink-0 text-xs text-[#5C6575]">Sumber Data</dt>
                  <dd className="min-w-0 break-words text-xs text-[#5C6575] sm:text-right">
                    {liveDetailMember.dataOrigin}
                  </dd>
                </div>
              </dl>

              {isAdmin ? (
                <div className="rounded-2xl border border-[#536B59]/30 bg-white p-4 text-xs">
                  <p className="font-bold uppercase tracking-[0.14em] text-[#536B59]">
                    Informasi Khusus Pengurus
                  </p>
                  <p className="mt-2 break-words text-[#30343B]">
                    Nama Sumber Asli: <strong>{liveDetailMember.sourceName}</strong> | Sekolah Asli:{' '}
                    <strong>{liveDetailMember.sourceSchool}</strong> | Jabatan Daftar Anggota:{' '}
                    <strong>{liveDetailMember.sourcePosition}</strong>
                  </p>
                  {liveDetailMember.hasSourceConflict && (
                    <p className="mt-1 break-words text-[#8C4A32]">
                      Catatan Lintas Dokumen (SK 2026–2029): Jabatan SK{' '}
                      <strong>{liveDetailMember.skPosition || '-'}</strong>
                      {liveDetailMember.skSchool ? ` · Sekolah SK: ${liveDetailMember.skSchool}` : ''}
                    </p>
                  )}
                  <p className="mt-1 break-words text-[#30343B]">
                    Telepon: {privateMembers[liveDetailMember.id]?.phone || 'Kosong'} · Email:{' '}
                    {privateMembers[liveDetailMember.id]?.email || 'Belum tersedia'}
                  </p>
                  {privateMembers[liveDetailMember.id]?.notes && (
                    <p className="mt-1 break-words text-[#8C4A32]">
                      Catatan: {privateMembers[liveDetailMember.id].notes}
                    </p>
                  )}
                </div>
              ) : (
                <p className="rounded-xl bg-[#EFE9D9] px-4 py-3 text-xs text-[#5C6575]">
                  Nomor telepon dan email pribadi tidak ditampilkan pada halaman publik demi
                  perlindungan privasi anggota.
                </p>
              )}

              <div className="flex justify-end">
                <Link
                  to={`/pemutakhiran?memberId=${encodeURIComponent(liveDetailMember.id)}`}
                  onClick={() => setDetailMember(null)}
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full bg-[#C66B4E] px-5 text-xs font-bold text-white hover:bg-[#8A3D24] sm:w-auto"
                >
                  Ajukan Pemutakhiran Data Ini <ArrowRight className="size-3.5" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}

      <PhotoCropModal
        open={cropOpen && Boolean(liveDetailMember)}
        memberName={liveDetailMember?.fullName || ''}
        onClose={() => setCropOpen(false)}
        onSave={handleSaveDetailPhoto}
      />
    </div>
  );
}
