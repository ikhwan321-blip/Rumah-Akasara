import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  Building2,
  CalendarDays,
  Camera,
  CheckCircle2,
  Clock,
  Compass,
  Download,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  GraduationCap,
  Image as ImageIcon,
  Layers,
  MapPin,
  Newspaper,
  PenLine,
  PenTool,
  ShieldCheck,
  Target,
  UserCheck,
  Users,
} from 'lucide-react';
import { usePortal } from '../context/PortalContext';
import { MemberDirectoryView } from './MemberDirectoryView';
import { MemberAvatar } from './MemberAvatar';
import { SearchGroundingPanel } from './SearchGroundingPanel';
import { handlePortalDocumentDownload } from '../lib/documentActions';
import {
  buildSchoolGoogleMapsUrl,
  buildSecretariatGoogleMapsUrl,
  OFFICIAL_ORG_IDENTITY,
  OFFICIAL_PROPOSAL_2026_2029,
  OFFICIAL_SK_2026_2029,
  resolveSecretariatAddress,
} from '../lib/officialSeedData';

export type HomePanelId =
  | 'direktori'
  | 'program'
  | 'perangkat'
  | 'proposal'
  | 'berita'
  | 'dokumentasi'
  | 'profil';

export const HOME_PANELS_META: Array<{
  id: HomePanelId;
  title: string;
  shortTitle: string;
  description: string;
  icon: typeof Users;
}> = [
  {
    id: 'direktori',
    title: 'Panel Direktori Anggota',
    shortTitle: 'Direktori Anggota',
    description:
      'Cari 102 guru Bahasa Indonesia SMA se-Kota Tangsel berdasarkan nama, asal sekolah, jabatan, dan bidang.',
    icon: Users,
  },
  {
    id: 'program',
    title: 'Panel Program Kerja',
    shortTitle: 'Program Kerja',
    description:
      '11 program strategis Bidang I–IV Periode 2026–2029, peta jalan pelaksanaan, dan agenda kegiatan aktif.',
    icon: Target,
  },
  {
    id: 'perangkat',
    title: 'Panel Perangkat Pembelajaran',
    shortTitle: 'Perangkat Ajar',
    description:
      'Program Bank Soal HOTS/TKA, Modul Ajar Kearifan Lokal, berkas materi, dan rujukan resmi EYD V & CP.',
    icon: BookOpen,
  },
  {
    id: 'proposal',
    title: 'Panel Proposal dan Administrasi',
    shortTitle: 'Proposal & Admin',
    description:
      'Pratinjau Proposal 2026–2029, SK Pengurus, generator Formulir Konfirmasi A4, dan pusat unduhan berkas.',
    icon: FileText,
  },
  {
    id: 'berita',
    title: 'Panel Berita dan Pengumuman',
    shortTitle: 'Berita & Info',
    description:
      'Pengumuman resmi sekretariat, warta organisasi, serta informasi publikasi kegiatan MGMP.',
    icon: Newspaper,
  },
  {
    id: 'dokumentasi',
    title: 'Panel Dokumentasi',
    shortTitle: 'Dokumentasi',
    description:
      'Arsip foto kebersamaan pengurus & anggota MGMP Bahasa Indonesia SMA serta dokumentasi kegiatan resmi.',
    icon: Camera,
  },
  {
    id: 'profil',
    title: 'Panel Profil Organisasi',
    shortTitle: 'Profil Organisasi',
    description:
      'Visi, Misi, Tujuan 2026–2029, jajaran Ketua–Sekretaris–Bendahara, dan alamat Sekretariat resmi.',
    icon: Building2,
  },
];

const GROUP_PHOTO_URL = '/assets/aistudio/WhatsApp_Image_2026-11-28_at_13.27.25_c249c434.jpeg';
const ARCHIVE_PHOTO_URL = '/src/assets/images/aksara_literasi_archive_1795830838765.jpg';

const BIDANG_FILTERS = [
  'Semua Bidang',
  'Bidang I: Kurikulum dan Pengembangan Pembelajaran',
  'Bidang II: Pengembangan Profesionalisme Guru',
  'Bidang III: Pengembangan Media dan Teknologi',
  'Bidang IV: Hubungan Masyarakat',
] as const;

export function HomeDashboardPanelContent({ panelId }: { panelId: HomePanelId }) {
  const { members, schools, contentItems, documents, portalSettings, notify } = usePortal();
  const [selectedBidang, setSelectedBidang] = useState<string>('Semua Bidang');
  const [showPdfPreview, setShowPdfPreview] = useState(false);

  const activities = useMemo(
    () => contentItems.filter((c) => c.contentType === 'kegiatan'),
    [contentItems]
  );
  const programsExtra = useMemo(
    () => contentItems.filter((c) => c.contentType === 'program'),
    [contentItems]
  );
  const news = useMemo(
    () => contentItems.filter((c) => c.contentType === 'berita'),
    [contentItems]
  );
  const gallery = useMemo(
    () =>
      contentItems.filter(
        (c) =>
          c.contentType === 'dokumentasi' ||
          (c.contentType === 'kegiatan' && Boolean(c.imageUrl))
      ),
    [contentItems]
  );
  const profileItems = useMemo(
    () => contentItems.filter((c) => c.contentType === 'profil'),
    [contentItems]
  );

  const visiblePrograms = useMemo(() => {
    if (selectedBidang === 'Semua Bidang') {
      return OFFICIAL_PROPOSAL_2026_2029.programKerjaTahunan;
    }
    return OFFICIAL_PROPOSAL_2026_2029.programKerjaTahunan.filter(
      (p) => p.bidang === selectedBidang
    );
  }, [selectedBidang]);

  const curriculumPrograms = useMemo(
    () =>
      OFFICIAL_PROPOSAL_2026_2029.programKerjaTahunan.filter(
        (p) =>
          p.bidang.startsWith('Bidang I:') ||
          p.bidang.startsWith('Bidang III:') ||
          p.namaProgram.includes('SGSK')
      ),
    []
  );

  const materialDocs = useMemo(
    () => documents.filter((d) => d.category === 'Materi kegiatan'),
    [documents]
  );

  const adminDocs = useMemo(
    () =>
      documents.filter((d) =>
        ['Administrasi organisasi', 'Formulir', 'Keanggotaan', 'Surat', 'Laporan'].includes(
          d.category
        )
      ),
    [documents]
  );

  const chairDisplay =
    portalSettings?.chairpersonName || OFFICIAL_ORG_IDENTITY.defaultChairName;
  const secretaryDisplay =
    portalSettings?.secretaryName || OFFICIAL_ORG_IDENTITY.defaultSecretaryName;
  const treasurerDisplay =
    portalSettings?.treasurerName || OFFICIAL_ORG_IDENTITY.defaultTreasurerName;

  const chairMember = useMemo(
    () => members.find((m) => m.positionName === 'Ketua') || null,
    [members]
  );
  const secretaryMember = useMemo(
    () => members.find((m) => m.positionName === 'Sekretaris') || null,
    [members]
  );
  const treasurerMember = useMemo(
    () => members.find((m) => m.positionName === 'Bendahara') || null,
    [members]
  );

  const secretariatAddress = resolveSecretariatAddress(portalSettings?.secretariatAddress);
  const secretariatMapsUrl = buildSecretariatGoogleMapsUrl(portalSettings?.secretariatAddress);

  if (panelId === 'direktori') {
    return <MemberDirectoryView embedded />;
  }

  if (panelId === 'program') {
    return (
      <div className="space-y-6">
        <div className="glass-panel-cream flex flex-col justify-between gap-4 rounded-[1.5rem] p-5 sm:p-7 md:flex-row md:items-end">
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#C66B4E]">
              Program Kerja · Periode 2026–2029
            </p>
            <h2 className="fluid-page-title mt-2 font-serif font-semibold text-[#172B46]">
              Program Kerja Bidang I – IV
            </h2>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#5C6575]">
              {OFFICIAL_PROPOSAL_2026_2029.programKerjaTahunan.length} program kerja strategis resmi
              MGMP Bahasa Indonesia SMA Kota Tangerang Selatan beserta peta jalan 3 tahun dan agenda
              kegiatan terkini.
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <Link
              to="/program"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#172B46] px-5 text-xs font-semibold text-[#F8F5ED] hover:bg-[#C66B4E]"
            >
              Halaman Proposal Lengkap <ArrowRight className="size-3.5" />
            </Link>
            <Link
              to="/kehadiran"
              className="glass-control inline-flex min-h-[44px] items-center gap-2 rounded-full px-5 text-xs font-semibold text-[#172B46] hover:border-[#C66B4E]"
            >
              <PenTool className="size-3.5 text-[#C66B4E]" /> Kehadiran Digital
            </Link>
          </div>
        </div>

        {/* Bidang Filter Buttons */}
        <div className="glass-panel rounded-2xl p-4">
          <p className="mb-2.5 text-[11px] font-bold uppercase tracking-[0.16em] text-[#5C6575]">
            Saring Berdasarkan Bidang Kepengurusan
          </p>
          <div className="flex flex-wrap gap-2">
            {BIDANG_FILTERS.map((bidang) => (
              <button
                key={bidang}
                type="button"
                onClick={() => setSelectedBidang(bidang)}
                className={`min-h-[40px] rounded-full px-4 py-2 text-xs font-semibold transition-colors active:scale-[0.98] ${
                  selectedBidang === bidang
                    ? 'bg-[#172B46] text-[#F8F5ED]'
                    : 'glass-control text-[#5C6575] hover:border-[#C66B4E] hover:text-[#172B46]'
                }`}
              >
                {bidang === 'Semua Bidang' ? 'Semua Bidang (11)' : bidang.split(':')[0]}
              </button>
            ))}
          </div>
        </div>

        {/* 11 Official Program Cards */}
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {visiblePrograms.map((item) => (
            <article
              key={`${item.bidang}-${item.namaProgram}`}
              className="glass-panel flex min-w-0 flex-col justify-between rounded-2xl p-5"
            >
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-bold text-[#8C4A32]">{item.bidang.split(':')[0]}</span>
                  <span className="inline-flex items-center gap-1 font-semibold text-[#172B46]">
                    <CalendarDays className="size-3.5 text-[#C66B4E]" />
                    {item.waktu}
                  </span>
                </div>
                <p className="mt-1 text-[11px] text-[#5C6575]">
                  {item.bidang.split(':')[1]?.trim()}
                </p>
                <h3 className="mt-2 font-serif text-xl font-semibold text-[#172B46]">
                  {item.namaProgram}
                </h3>
                <p className="mt-2 text-xs leading-6 text-[#5C6575]">{item.tujuanDanBentuk}</p>
              </div>
              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#E5DEC9] pt-3 text-xs">
                <span className="text-[#5C6575]">Target / Sasaran:</span>
                <span className="font-semibold text-[#536B59]">{item.targetSasaran}</span>
              </div>
            </article>
          ))}
        </div>

        {/* Roadmap 2026-2029 */}
        <div className="glass-panel rounded-[1.5rem] p-5 sm:p-7">
          <p className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.18em] text-[#C66B4E]">
            <Layers className="size-4" /> Peta Jalan Pelaksanaan 2026–2029
          </p>
          <div className="mt-4 grid gap-3 md:grid-cols-3">
            {OFFICIAL_PROPOSAL_2026_2029.petaJalan.map((road) => (
              <div
                key={road.tahun}
                className="glass-subcard rounded-xl p-4"
              >
                <p className="text-xs font-bold uppercase tracking-[0.12em] text-[#8C4A32]">
                  {road.tahun}
                </p>
                <p className="mt-1.5 text-sm leading-6 text-[#172B46]">{road.fokus}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Dynamic Published Program & Activities from Firestore */}
        {(programsExtra.length > 0 || activities.length > 0) && (
          <div className="space-y-4">
            <div className="glass-panel-cream rounded-2xl px-5 py-4">
              <h3 className="font-serif text-xl font-semibold text-[#172B46]">
                Agenda &amp; Program Tambahan Diterbitkan Pengurus
              </h3>
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              {[...programsExtra, ...activities].map((item) => (
                <article
                  key={item.id}
                  className="glass-panel flex flex-col justify-between rounded-2xl p-5"
                >
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#5C6575]">
                      <span className="font-semibold text-[#C66B4E]">
                        {item.statusLabel || item.category || item.contentType}
                      </span>
                      <span>{item.eventDate || 'Jadwal menyusul'}</span>
                    </div>
                    <h4 className="mt-2 font-serif text-xl font-semibold text-[#172B46]">
                      {item.title}
                    </h4>
                    {item.location && (
                      <p className="mt-1.5 flex items-center gap-1.5 text-xs text-[#5C6575]">
                        <MapPin className="size-3.5 text-[#C66B4E]" />
                        {item.location}
                      </p>
                    )}
                    <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-[#5C6575]">
                      {item.content}
                    </p>
                  </div>
                  {item.contentType === 'kegiatan' && (
                    <div className="mt-4 border-t border-[#E5DEC9] pt-3">
                      <Link
                        to={`/kehadiran?activityId=${encodeURIComponent(item.id)}`}
                        className="inline-flex min-h-[40px] items-center gap-1.5 text-xs font-bold text-[#172B46] hover:text-[#C66B4E]"
                      >
                        <PenTool className="size-3.5 text-[#C66B4E]" /> Isi Daftar Hadir
                      </Link>
                    </div>
                  )}
                </article>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  }

  if (panelId === 'perangkat') {
    return (
      <div className="space-y-6">
        <div className="glass-panel-cream flex flex-col justify-between gap-4 rounded-[1.5rem] p-5 sm:p-7 md:flex-row md:items-end">
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#C66B4E]">
              Perangkat Pembelajaran &amp; Kurikulum
            </p>
            <h2 className="fluid-page-title mt-2 font-serif font-semibold text-[#172B46]">
              Perangkat Ajar, Bank Soal TKA &amp; Rujukan Kebahasaan
            </h2>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#5C6575]">
              Fokus pengembangan perangkat pembelajaran Bidang Kurikulum &amp; Media MGMP Bahasa
              Indonesia SMA Tangsel, dilengkapi berkas materi terunggah dan penelusuran regulasi
              resmi Kemendikbudristek.
            </p>
          </div>
          <Link
            to="/unduhan"
            className="inline-flex min-h-[44px] shrink-0 items-center gap-2 rounded-full bg-[#172B46] px-5 text-xs font-semibold text-[#F8F5ED] hover:bg-[#C66B4E]"
          >
            Buka Pusat Unduhan <ArrowRight className="size-3.5" />
          </Link>
        </div>

        {/* Uploaded Learning Material Documents */}
        <div className="glass-panel rounded-[1.5rem] p-5 sm:p-7">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5DEC9] pb-4">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#8C4A32]">
                Berkas Materi Kegiatan &amp; Modul Terunggah
              </p>
              <h3 className="mt-1 font-serif text-2xl font-semibold text-[#172B46]">
                Dokumen Perangkat Pembelajaran ({materialDocs.length})
              </h3>
            </div>
            <GraduationCap className="size-5 text-[#C66B4E]" />
          </div>

          {materialDocs.length === 0 ? (
            <div className="glass-subcard mt-4 rounded-2xl p-5">
              <p className="font-serif text-lg font-semibold text-[#172B46]">
                Belum ada file modul ajar khusus yang diunggah pengurus pada kategori Materi
                Kegiatan.
              </p>
              <p className="mt-2 text-sm leading-relaxed text-[#5C6575]">
                Sesuai kebijakan keaslian arsip Rumah Aksara, hanya berkas perangkat pembelajaran
                asli yang telah diunggah oleh pengurus melalui Dashboard Administrator (atau
                ditautkan dari Google Drive MGMP) yang akan tampil di sini.
              </p>
            </div>
          ) : (
            <div className="mt-4 grid gap-4 md:grid-cols-2">
              {materialDocs.map((docItem) => (
                <div
                  key={docItem.id}
                  className="glass-subcard flex flex-col justify-between rounded-2xl p-5"
                >
                  <div>
                    <div className="flex items-center justify-between text-xs text-[#5C6575]">
                      <span className="font-semibold text-[#C66B4E]">{docItem.category}</span>
                      <span className="font-mono font-bold text-[#172B46]">{docItem.fileType}</span>
                    </div>
                    <h4 className="mt-2 font-serif text-lg font-semibold text-[#172B46]">
                      {docItem.documentName}
                    </h4>
                    <p className="mt-1.5 text-xs leading-6 text-[#5C6575]">{docItem.description}</p>
                  </div>
                  <div className="mt-4 border-t border-[#172B46]/10 pt-3">
                    <button
                      type="button"
                      onClick={async () => {
                        const res = await handlePortalDocumentDownload(
                          docItem,
                          portalSettings?.secretariatAddress
                        );
                        if (!res.ok) notify('error', res.error || 'Gagal mengunduh dokumen.');
                      }}
                      className="inline-flex min-h-[40px] items-center gap-2 text-xs font-bold text-[#172B46] hover:text-[#C66B4E]"
                    >
                      <Download className="size-4 text-[#C66B4E]" /> Unduh / Buka Dokumen
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Official Curriculum & Assessment Programs */}
        <div className="glass-panel rounded-[1.5rem] p-5 sm:p-7">
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#536B59]">
            Agenda Penyusunan Perangkat Resmi (Proposal 2026–2029)
          </p>
          <div className="mt-4 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {curriculumPrograms.map((prog) => (
              <div
                key={prog.namaProgram}
                className="glass-subcard rounded-2xl p-5"
              >
                <p className="text-[11px] font-bold text-[#8C4A32]">{prog.bidang.split(':')[0]}</p>
                <h4 className="mt-1.5 font-serif text-lg font-semibold text-[#172B46]">
                  {prog.namaProgram}
                </h4>
                <p className="mt-2 text-xs leading-6 text-[#5C6575]">{prog.tujuanDanBentuk}</p>
                <p className="mt-3 border-t border-[#172B46]/10 pt-2.5 text-xs font-semibold text-[#536B59]">
                  Target: {prog.targetSasaran} · {prog.waktu}
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* Google Search Grounding for CP / EYD V / Banten Disdik */}
        <SearchGroundingPanel />
      </div>
    );
  }

  if (panelId === 'proposal') {
    return (
      <div className="space-y-6">
        {/* Official Proposal Banner */}
        <div className="glass-panel-navy rounded-[1.5rem] p-5 text-[#F8F5ED] sm:p-7">
          <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
            <div className="max-w-3xl min-w-0">
              <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#E5C895]">
                Proposal &amp; Administrasi Resmi · 2026–2029
              </p>
              <h2 className="fluid-page-title mt-2 font-serif font-semibold text-white">
                {OFFICIAL_PROPOSAL_2026_2029.documentTitle}
              </h2>
              <p className="mt-2 text-xs leading-relaxed text-[#D9E2EC]">
                {OFFICIAL_PROPOSAL_2026_2029.wilayahHeader}
              </p>
            </div>
            <div className="flex flex-wrap gap-2.5">
              <a
                href={OFFICIAL_PROPOSAL_2026_2029.pdfUrl}
                download={OFFICIAL_PROPOSAL_2026_2029.pdfFilename}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#C66B4E] px-5 text-xs font-bold text-white hover:bg-[#8A3D24]"
              >
                <Download className="size-4" /> Unduh Proposal PDF
              </a>
              <button
                type="button"
                onClick={() => setShowPdfPreview((v) => !v)}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-[#C6A46A]/65 bg-white/10 px-5 text-xs font-semibold text-[#F8F5ED] hover:bg-white/20"
              >
                {showPdfPreview ? 'Tutup Pratinjau PDF' : 'Pratinjau Proposal (5 Hal)'}
              </button>
            </div>
          </div>

          {showPdfPreview && (
            <div className="mt-5 overflow-hidden rounded-2xl border border-white/20 bg-white">
              <iframe
                src={OFFICIAL_PROPOSAL_2026_2029.pdfUrl}
                title="Pratinjau PDF Proposal Program Kerja MGMP Bahasa Indonesia SMA Tangsel 2026-2029"
                className="h-[460px] w-full sm:h-[540px]"
              />
              <div className="flex flex-wrap items-center justify-between gap-2 bg-[#F8F5ED] px-4 py-2.5 text-xs text-[#5C6575]">
                <span>Jika PDF tidak tampil di peramban seluler, buka berkas secara langsung.</span>
                <a
                  href={OFFICIAL_PROPOSAL_2026_2029.pdfUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-bold text-[#8C4A32] hover:underline"
                >
                  Buka PDF Penuh <ExternalLink className="size-3.5" />
                </a>
              </div>
            </div>
          )}
        </div>

        {/* Fast Admin Tools: Formulir A4 & Pemutakhiran Data */}
        <div className="grid gap-5 lg:grid-cols-2">
          <div className="glass-panel flex flex-col justify-between rounded-[1.5rem] p-6">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#9A7437]">
                Generator Dokumen · Format Resmi A4
              </p>
              <h3 className="mt-2 font-serif text-2xl font-semibold text-[#172B46]">
                Formulir Konfirmasi Keaktifan Anggota
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#5C6575]">
                Susun, lengkapi status kepegawaian/keaktifan per sekolah, cetak A4, atau ekspor
                langsung ke PDF &amp; DOCX ber-kop Dinas Pendidikan dan Kebudayaan Provinsi Banten.
              </p>
            </div>
            <div className="mt-5">
              <Link
                to="/formulir-keaktifan"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#172B46] px-5 text-xs font-bold text-[#F8F5ED] hover:bg-[#C66B4E]"
              >
                Buka Generator Formulir A4 <ArrowRight className="size-4" />
              </Link>
            </div>
          </div>

          <div className="glass-panel-cream flex flex-col justify-between rounded-[1.5rem] p-6">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#C66B4E]">
                Layanan Keanggotaan Mandiri
              </p>
              <h3 className="mt-2 font-serif text-2xl font-semibold text-[#172B46]">
                Pemutakhiran Data &amp; Foto Profil
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#5C6575]">
                Ajukan pembaruan gelar akademik, asal sekolah, status kepegawaian, atau unggah foto
                profil untuk diverifikasi pengurus MGMP.
              </p>
            </div>
            <div className="mt-5">
              <Link
                to="/pemutakhiran"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#C66B4E] px-5 text-xs font-bold text-white hover:bg-[#8A3D24]"
              >
                <PenLine className="size-4" /> Ajukan Pemutakhiran Data
              </Link>
            </div>
          </div>
        </div>

        {/* Official Documents List */}
        <div className="glass-panel rounded-[1.5rem] p-5 sm:p-7">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5DEC9] pb-4">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#C66B4E]">
                Arsip Dokumen Administrasi ({adminDocs.length})
              </p>
              <h3 className="mt-1 font-serif text-2xl font-semibold text-[#172B46]">
                Dokumen Resmi &amp; Template Siap Unduh
              </h3>
            </div>
            <Link
              to="/unduhan"
              className="inline-flex min-h-[40px] items-center gap-1.5 text-xs font-bold text-[#172B46] hover:text-[#C66B4E]"
            >
              Semua Dokumen &amp; Google Drive <ArrowRight className="size-3.5" />
            </Link>
          </div>

          <div className="mt-5 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {adminDocs.map((docItem) => (
              <div
                key={docItem.id}
                className="glass-subcard flex flex-col justify-between rounded-2xl p-5"
              >
                <div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-[#C66B4E]">{docItem.category}</span>
                    <span className="font-mono font-bold text-[#172B46]">{docItem.fileType}</span>
                  </div>
                  <h4 className="mt-2 font-serif text-lg font-semibold text-[#172B46]">
                    {docItem.documentName}
                  </h4>
                  <p className="mt-1.5 text-xs leading-6 text-[#5C6575]">{docItem.description}</p>
                  <p className="mt-2 text-[11px] text-[#8C96A3]">
                    {docItem.uploadedBy || 'Sekretariat'} · {docItem.fileSize || 'Resmi'}
                  </p>
                </div>
                <div className="mt-4 border-t border-[#172B46]/10 pt-3">
                  <button
                    type="button"
                    onClick={async () => {
                      const res = await handlePortalDocumentDownload(
                        docItem,
                        portalSettings?.secretariatAddress
                      );
                      if (!res.ok) notify('error', res.error || 'Gagal mengunduh dokumen.');
                    }}
                    className="inline-flex min-h-[40px] items-center gap-2 text-xs font-bold text-[#172B46] hover:text-[#C66B4E]"
                  >
                    {docItem.fileType === 'XLSX' ? (
                      <FileSpreadsheet className="size-4 text-[#536B59]" />
                    ) : (
                      <FileText className="size-4 text-[#C66B4E]" />
                    )}
                    Unduh / Buka ({docItem.fileType})
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (panelId === 'berita') {
    return (
      <div className="space-y-6">
        <div className="glass-panel-cream flex flex-col justify-between gap-4 rounded-[1.5rem] p-5 sm:p-7 md:flex-row md:items-end">
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#C66B4E]">
              Informasi &amp; Pengumuman Resmi
            </p>
            <h2 className="fluid-page-title mt-2 font-serif font-semibold text-[#172B46]">
              Warta &amp; Pengumuman MGMP
            </h2>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#5C6575]">
              Pengumuman sekretariat dan artikel berita resmi yang diterbitkan oleh pengurus MGMP
              Bahasa Indonesia SMA Kota Tangerang Selatan.
            </p>
          </div>
          <Link
            to="/berita"
            className="inline-flex min-h-[44px] shrink-0 items-center gap-2 rounded-full bg-[#172B46] px-5 text-xs font-semibold text-[#F8F5ED] hover:bg-[#C66B4E]"
          >
            Halaman Warta Lengkap <ArrowRight className="size-3.5" />
          </Link>
        </div>

        {portalSettings?.announcementBanner && (
          <div className="glass-panel-navy rounded-2xl p-5 text-[#F8F5ED]">
            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#E5C895]">
              Pengumuman Utama Sekretariat
            </p>
            <p className="mt-2 text-sm leading-relaxed text-white">
              {portalSettings.announcementBanner}
            </p>
          </div>
        )}

        {news.length === 0 ? (
          <div className="glass-panel rounded-[1.5rem] p-6 sm:p-8">
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#C66B4E]">
              Publikasi Berita Terverifikasi
            </p>
            <h3 className="mt-2 font-serif text-2xl font-semibold text-[#172B46]">
              Belum ada artikel berita terpisah yang diterbitkan pengurus saat ini.
            </h3>
            <p className="mt-2 max-w-2xl text-sm leading-7 text-[#5C6575]">
              Portal menjaga keaslian informasi dengan hanya menampilkan berita resmi yang telah
              diunggah pengurus. Ketetapan terbaru yang sudah aktif adalah SK Pengurus Masa Bakti
              2026–2029 ({OFFICIAL_SK_2026_2029.date}) dan Proposal Program Kerja 2026–2029.
            </p>
            <div className="mt-5 flex flex-wrap gap-3">
              <Link
                to="/kegiatan"
                className="glass-control inline-flex min-h-[44px] items-center gap-2 rounded-full px-5 text-xs font-semibold text-[#172B46] hover:border-[#C66B4E]"
              >
                <CalendarDays className="size-4 text-[#C66B4E]" /> Cek Agenda Kegiatan
              </Link>
              <Link
                to="/pemutakhiran"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#172B46] px-5 text-xs font-semibold text-white hover:bg-[#C66B4E]"
              >
                Layanan Pemutakhiran Data
              </Link>
            </div>
          </div>
        ) : (
          <div className="grid gap-5 md:grid-cols-2">
            {news.map((article) => (
              <article key={article.id} className="glass-panel rounded-[1.5rem] p-6">
                <div className="flex flex-wrap items-center gap-2 text-xs text-[#5C6575]">
                  <Newspaper className="size-3.5 text-[#C66B4E]" />
                  <span>{article.category || 'Pengumuman'}</span>
                  <span aria-hidden="true">·</span>
                  <span>{article.eventDate || 'Terbit'}</span>
                  {article.author && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>{article.author}</span>
                    </>
                  )}
                </div>
                <h3 className="mt-3 font-serif text-2xl font-semibold text-[#172B46]">
                  {article.title}
                </h3>
                <p className="mt-3 whitespace-pre-wrap text-sm leading-7 text-[#30343B]">
                  {article.content}
                </p>
              </article>
            ))}
          </div>
        )}
      </div>
    );
  }

  if (panelId === 'dokumentasi') {
    return (
      <div className="space-y-6">
        <div className="glass-panel-cream flex flex-col justify-between gap-4 rounded-[1.5rem] p-5 sm:p-7 md:flex-row md:items-end">
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#C66B4E]">
              Arsip Visual &amp; Galeri Resmi
            </p>
            <h2 className="fluid-page-title mt-2 font-serif font-semibold text-[#172B46]">
              Dokumentasi Kegiatan MGMP Bahasa Indonesia
            </h2>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#5C6575]">
              Dokumentasi kebersamaan guru Bahasa Indonesia SMA Kota Tangerang Selatan serta arsip
              foto kegiatan resmi yang diunggah pengurus.
            </p>
          </div>
          <Link
            to="/dokumentasi"
            className="inline-flex min-h-[44px] shrink-0 items-center gap-2 rounded-full bg-[#172B46] px-5 text-xs font-semibold text-[#F8F5ED] hover:bg-[#C66B4E]"
          >
            Buka Galeri Penuh <ArrowRight className="size-3.5" />
          </Link>
        </div>

        {/* Official Project Group Photo Showcase */}
        <div className="glass-panel overflow-hidden rounded-[1.5rem]">
          <div className="grid md:grid-cols-[1.2fr_.8fr]">
            <div className="relative min-h-[240px] bg-[#102036] sm:min-h-[320px]">
              <img
                src={GROUP_PHOTO_URL}
                alt="Dokumentasi foto bersama pengurus dan anggota MGMP Bahasa Indonesia SMA Kota Tangerang Selatan"
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover object-[center_18%]"
              />
            </div>
            <div className="flex flex-col justify-between p-6 sm:p-7">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#C66B4E]">
                  Dokumentasi Utama Organisasi
                </p>
                <h3 className="mt-2 font-serif text-2xl font-semibold text-[#172B46]">
                  Kebersamaan Guru Bahasa Indonesia SMA Kota Tangerang Selatan
                </h3>
                <p className="mt-3 text-sm leading-relaxed text-[#5C6575]">
                  Foto dokumentasi resmi pertemuan MGMP Bahasa Indonesia SMA Kota Tangerang Selatan
                  yang menjadi latar utama Portal Rumah Aksara.
                </p>
              </div>
              <div className="mt-5 flex flex-wrap gap-2.5 border-t border-[#E5DEC9] pt-4 text-xs text-[#5C6575]">
                <span className="inline-flex items-center gap-1.5 font-semibold text-[#172B46]">
                  <ImageIcon className="size-4 text-[#C66B4E]" /> Arsip Asli Proyek
                </span>
              </div>
            </div>
          </div>
        </div>

        {gallery.length > 0 ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {gallery.map((item) => (
              <figure key={item.id} className="glass-panel overflow-hidden rounded-[1.5rem]">
                {item.imageUrl ? (
                  <img
                    src={item.imageUrl}
                    alt={item.title}
                    referrerPolicy="no-referrer"
                    className="h-52 w-full object-cover"
                  />
                ) : (
                  <div className="flex h-48 items-center justify-center bg-[#EFE9D9] text-xs text-[#5C6575]">
                    Arsip dokumentasi
                  </div>
                )}
                <figcaption className="p-5">
                  <p className="text-xs font-semibold text-[#C66B4E]">
                    {item.category || 'Dokumentasi'} · {item.eventDate || '-'}
                  </p>
                  <h4 className="mt-1 font-serif text-xl font-semibold text-[#172B46]">
                    {item.title}
                  </h4>
                  <p className="mt-2 text-xs leading-6 text-[#5C6575]">{item.content}</p>
                </figcaption>
              </figure>
            ))}
          </div>
        ) : (
          <div className="glass-panel grid overflow-hidden rounded-[1.5rem] md:grid-cols-[1.2fr_.8fr]">
            <div className="p-6 sm:p-7">
              <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#8C4A32]">
                Galeri Kegiatan Tambahan
              </p>
              <h3 className="mt-2 font-serif text-xl font-semibold text-[#172B46]">
                Album kegiatan berkala siap ditambahkan pengurus melalui Dashboard Administrator.
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#5C6575]">
                Setiap foto kegiatan resmi (lokakarya, bedah soal TKA, rembuk bahasa, maupun
                FLDT) yang diunggah pengurus akan otomatis muncul pada galeri ini.
              </p>
              <div className="mt-4">
                <Link
                  to="/kegiatan"
                  className="glass-control inline-flex min-h-[44px] items-center gap-2 rounded-full px-5 text-xs font-semibold text-[#172B46] hover:border-[#C66B4E]"
                >
                  <Clock className="size-4 text-[#C66B4E]" /> Cek Agenda Kegiatan
                </Link>
              </div>
            </div>
            <div className="min-h-[200px] border-t border-white/40 md:border-l md:border-t-0">
              <img
                src={ARCHIVE_PHOTO_URL}
                alt="Ilustrasi kepustakaan dan literasi Rumah Aksara"
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
            </div>
          </div>
        )}
      </div>
    );
  }

  // panelId === 'profil'
  return (
    <div className="space-y-6">
      <div className="glass-panel-cream flex flex-col justify-between gap-4 rounded-[1.5rem] p-5 sm:p-7 md:flex-row md:items-end">
        <div className="min-w-0">
          <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#C66B4E]">
            Identitas &amp; Kelembagaan
          </p>
          <h2 className="fluid-page-title mt-2 font-serif font-semibold text-[#172B46]">
            {OFFICIAL_ORG_IDENTITY.organizationShort}
          </h2>
          <p className="mt-2 text-sm text-[#5C6575]">
            {OFFICIAL_ORG_IDENTITY.provinceGov} · {OFFICIAL_ORG_IDENTITY.department}
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <Link
            to="/profil"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#172B46] px-5 text-xs font-semibold text-[#F8F5ED] hover:bg-[#C66B4E]"
          >
            Profil Lengkap <ArrowRight className="size-3.5" />
          </Link>
          <Link
            to="/struktur"
            className="glass-control inline-flex min-h-[44px] items-center gap-2 rounded-full px-5 text-xs font-semibold text-[#172B46] hover:border-[#C66B4E]"
          >
            Struktur Kepengurusan
          </Link>
        </div>
      </div>

      {/* Visi & Misi Resmi */}
      <div className="grid gap-6 lg:grid-cols-[.95fr_1.05fr]">
        <div className="glass-panel-navy flex flex-col justify-between rounded-[1.5rem] p-6 text-[#F8F5ED]">
          <div>
            <p className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.18em] text-[#E5C895]">
              <Compass className="size-4 text-[#C6A46A]" /> Visi Organisasi (2026–2029)
            </p>
            <p className="mt-4 font-serif text-xl leading-relaxed text-white">
              {OFFICIAL_PROPOSAL_2026_2029.visi}
            </p>
          </div>
          <p className="mt-5 border-t border-white/15 pt-4 font-serif text-xs italic text-[#E5C895]">
            {OFFICIAL_PROPOSAL_2026_2029.coverMotto}
          </p>
        </div>

        <div className="glass-panel rounded-[1.5rem] p-6">
          <p className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.18em] text-[#C66B4E]">
            <BookOpen className="size-4" /> Misi Strategis
          </p>
          <ol className="mt-4 space-y-2.5 text-sm leading-6 text-[#30343B]">
            {OFFICIAL_PROPOSAL_2026_2029.misi.map((item, idx) => (
              <li key={idx} className="flex items-start gap-3">
                <span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full bg-[#172B46] text-[11px] font-bold text-[#E5C895]">
                  {idx + 1}
                </span>
                <span>{item}</span>
              </li>
            ))}
          </ol>
        </div>
      </div>

      {/* Active Leadership Trio */}
      <div className="glass-panel rounded-[1.5rem] p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5DEC9] pb-4">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#8C4A32]">
              Pengurus Inti Masa Bakti 2026–2029
            </p>
            <h3 className="mt-1 font-serif text-2xl font-semibold text-[#172B46]">
              Ketua, Sekretaris &amp; Bendahara
            </h3>
          </div>
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#536B59]">
            <ShieldCheck className="size-4" /> SK KCD {OFFICIAL_SK_2026_2029.date}
          </span>
        </div>

        <div className="mt-5 grid gap-4 md:grid-cols-3">
          {[
            {
              role: 'Ketua MGMP',
              name: chairDisplay,
              school: 'SMAN 6 Tangerang Selatan',
              member: chairMember,
            },
            {
              role: 'Sekretaris MGMP',
              name: secretaryDisplay,
              school: 'SMAN 10 Tangerang Selatan',
              member: secretaryMember,
            },
            {
              role: 'Bendahara MGMP',
              name: treasurerDisplay,
              school: 'SMAN 1 Tangerang Selatan',
              member: treasurerMember,
            },
          ].map((officer) => (
            <div
              key={officer.role}
              className="glass-subcard flex items-center gap-3.5 rounded-2xl p-4"
            >
              <MemberAvatar
                memberId={officer.member?.id || officer.role}
                fullName={officer.name}
                photoUrl={officer.member?.photoUrl}
                size="md"
              />
              <div className="min-w-0">
                <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#9A7437]">
                  {officer.role}
                </p>
                <p className="mt-0.5 truncate font-serif text-base font-semibold text-[#172B46]">
                  {officer.name}
                </p>
                <a
                  href={buildSchoolGoogleMapsUrl(officer.school)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-0.5 inline-flex items-center gap-1 text-xs text-[#5C6575] hover:text-[#C66B4E]"
                >
                  <MapPin className="size-3 shrink-0 text-[#C66B4E]" />
                  <span className="truncate">{officer.school}</span>
                </a>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Secretariat & Stats */}
      <div className="grid gap-5 lg:grid-cols-2">
        <div className="glass-panel-navy rounded-[1.5rem] p-6 text-white">
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#E5C895]">
            {OFFICIAL_ORG_IDENTITY.secretariatTitle}
          </p>
          <a
            href={secretariatMapsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="group mt-3 inline-flex items-start gap-2.5 text-sm leading-relaxed text-[#E2E8F0] hover:text-white"
          >
            <MapPin className="mt-1 size-4 shrink-0 text-[#C6A46A]" />
            <span className="min-w-0 break-words decoration-[#C6A46A] underline-offset-4 group-hover:underline">
              {secretariatAddress}
            </span>
          </a>
          <div className="mt-5 flex flex-wrap gap-3 border-t border-white/15 pt-4">
            <Link
              to="/kontak"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#C6A46A] px-5 text-xs font-bold text-[#0E1C30] hover:bg-[#E5C895]"
            >
              Hubungi Sekretariat <ArrowRight className="size-4" />
            </Link>
            <Link
              to="/sekolah"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-white/25 px-5 text-xs font-semibold text-white hover:bg-white/10"
            >
              Data Sekolah ({schools.filter((s) => !s.isUnidentified).length})
            </Link>
          </div>
        </div>

        <div className="glass-panel rounded-[1.5rem] p-6">
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#536B59]">
            Tujuan Program 2026–2029
          </p>
          <div className="mt-3 space-y-2.5">
            {OFFICIAL_PROPOSAL_2026_2029.tujuanProgram.map((goal, idx) => (
              <div key={idx} className="flex items-start gap-2.5 text-xs leading-6 text-[#30343B]">
                <CheckCircle2 className="mt-1 size-4 shrink-0 text-[#536B59]" />
                <span>{goal}</span>
              </div>
            ))}
          </div>
          {profileItems.length > 0 && (
            <div className="mt-4 space-y-2 border-t border-[#E5DEC9] pt-4 text-xs text-[#30343B]">
              {profileItems.map((p) => (
                <div key={p.id}>
                  <p className="font-semibold text-[#172B46]">{p.title}</p>
                  <p className="mt-0.5 text-[#5C6575]">{p.content}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
