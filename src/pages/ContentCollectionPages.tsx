import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CalendarDays,
  Clock,
  Download,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  Image as ImageIcon,
  Loader2,
  MapPin,
  Newspaper,
  PenTool,
  Search,
  ShieldCheck,
  Target,
  UserCheck,
} from 'lucide-react';
import { usePortal } from '../context/PortalContext';
import { SearchGroundingPanel } from '../components/SearchGroundingPanel';
import { ProposalProgramSection } from '../components/ProposalProgramSection';
import { handlePortalDocumentDownload } from '../lib/documentActions';
import type { DocumentItem } from '../types/portal';

function EmptyOfficialState({
  label,
  title,
  description,
}: {
  label: string;
  title: string;
  description: string;
}) {
  return (
    <div className="glass-panel mt-8 rounded-[1.5rem] p-8 md:p-10">
      <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#C66B4E]">{label}</p>
      <h2 className="mt-2 font-serif text-2xl text-[#172B46]">{title}</h2>
      <p className="mt-3 max-w-2xl text-sm leading-7 text-[#5C6575]">{description}</p>
    </div>
  );
}

export function ProgramPage() {
  const { contentItems } = usePortal();
  const programs = useMemo(
    () => contentItems.filter((c) => c.contentType === 'program'),
    [contentItems]
  );

  return (
    <div className="mx-auto max-w-[1360px] space-y-8 px-4 py-10 sm:space-y-12 sm:px-5 sm:py-14 lg:px-10">
      <div className="min-w-0">
        <div className="glass-panel-cream rounded-[1.5rem] p-5 sm:p-6 md:p-8">
          <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-[#C66B4E]">
            Program Kerja
          </p>
          <h1 className="fluid-page-title mt-2 font-serif font-semibold text-[#172B46]">
            Program Kerja MGMP Bahasa Indonesia SMA
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-7 text-[#5C6575]">
            Program kerja resmi MGMP Bahasa Indonesia SMA Kota Tangerang Selatan Periode 2026–2029
            disajikan lengkap sesuai dokumen Proposal Program Kerja beserta tambahan program yang
            diterbitkan pengurus.
          </p>
        </div>

        <div className="mt-8">
          <ProposalProgramSection />
        </div>

        {programs.length > 0 && (
          <div className="mt-10">
            <div className="glass-panel-cream rounded-[1.25rem] px-6 py-4">
              <h2 className="font-serif text-2xl text-[#172B46]">
                Pembaruan &amp; Agenda Program Tambahan Pengurus
              </h2>
            </div>
            <div className="mt-5 grid gap-5 md:grid-cols-2">
            {programs.map((prog) => (
              <article
                key={prog.id}
                className="glass-panel flex flex-col justify-between rounded-[1.5rem] p-6"
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#5C6575]">
                    <span className="font-semibold text-[#C66B4E]">
                      {prog.statusLabel || 'Terjadwal'}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <CalendarDays className="size-3.5 text-[#C6A46A]" />
                      {prog.eventDate || 'Jadwal menyusul'}
                    </span>
                  </div>
                  <h2 className="mt-3 font-serif text-2xl text-[#172B46]">{prog.title}</h2>
                  {prog.goalText && (
                    <div className="glass-subcard mt-3 flex items-start gap-2 rounded-xl p-3 text-xs text-[#172B46]">
                      <Target className="mt-0.5 size-3.5 shrink-0 text-[#536B59]" />
                      <div>
                        <span className="font-bold uppercase tracking-wider text-[#536B59]">
                          Tujuan Program:{' '}
                        </span>
                        <span>{prog.goalText}</span>
                      </div>
                    </div>
                  )}
                  <p className="mt-3 whitespace-pre-wrap text-sm leading-7 text-[#5C6575]">
                    {prog.content}
                  </p>
                </div>

                <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[#172B46]/10 pt-4 text-xs text-[#5C6575]">
                  <span className="inline-flex items-center gap-1.5">
                    <UserCheck className="size-3.5 text-[#C66B4E]" />
                    Penanggung Jawab: <strong>{prog.picName || prog.author || 'Pengurus'}</strong>
                  </span>
                  {prog.attachmentUrl && (
                    <a
                      href={prog.attachmentUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 font-bold text-[#172B46] hover:text-[#C66B4E]"
                    >
                      <ExternalLink className="size-3.5" /> Dokumen Pendukung
                    </a>
                  )}
                </div>
              </article>
            ))}
            </div>
          </div>
        )}
      </div>

      <SearchGroundingPanel />
    </div>
  );
}

export function ActivitiesPage() {
  const { contentItems } = usePortal();
  const activities = useMemo(
    () => contentItems.filter((c) => c.contentType === 'kegiatan'),
    [contentItems]
  );

  return (
    <div className="mx-auto max-w-[1360px] px-4 py-10 sm:px-5 sm:py-14 lg:px-10">
      <div className="glass-panel-cream flex flex-col justify-between gap-4 rounded-[1.5rem] p-5 sm:p-6 md:flex-row md:items-end md:p-8">
        <div className="min-w-0">
          <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-[#C66B4E]">
            Kegiatan Organisasi
          </p>
          <h1 className="fluid-page-title mt-2 font-serif font-semibold text-[#172B46]">
            Agenda &amp; Dokumentasi Kegiatan
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-7 text-[#5C6575]">
            Menampilkan kegiatan nyata yang telah diunggah pengurus beserta tanggal, waktu, lokasi,
            penanggung jawab, dan tautan pengisian kehadiran digital.
          </p>
        </div>
        <Link
          to="/kehadiran"
          className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-full bg-[#172B46] px-5 text-xs font-semibold text-[#F8F5ED] hover:bg-[#C66B4E]"
        >
          <PenTool className="size-3.5 text-[#E5C895]" /> Isi Kehadiran Digital
        </Link>
      </div>

      {activities.length === 0 ? (
        <EmptyOfficialState
          label="Belum Ada Kegiatan Terbit"
          title="Daftar kegiatan resmi sedang dalam proses pembaruan."
          description="Portal ini tidak menampilkan dokumentasi kegiatan rekaan. Pengurus dapat menerbitkan kegiatan beserta tanggal, waktu, lokasi, penanggung jawab, dan foto dokumentasi resmi melalui Panel Administrator."
        />
      ) : (
        <div className="mt-8 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {activities.map((item) => (
            <article
              key={item.id}
              className="glass-panel flex flex-col overflow-hidden rounded-[1.5rem]"
            >
              {item.imageUrl ? (
                <img
                  src={item.imageUrl}
                  alt={item.title}
                  referrerPolicy="no-referrer"
                  className="h-52 w-full object-cover"
                />
              ) : (
                <div className="flex h-44 flex-col items-center justify-center bg-[#EFE9D9] p-5 text-center text-[#5C6575]">
                  <ImageIcon className="size-7 text-[#8C4A32]" />
                  <p className="mt-2 text-xs font-medium">
                    Belum ada foto dokumentasi resmi terlampir
                  </p>
                </div>
              )}
              <div className="flex flex-1 flex-col justify-between p-6">
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#5C6575]">
                    <span className="font-semibold text-[#C66B4E]">
                      {item.statusLabel || item.category || 'Kegiatan'}
                    </span>
                    <span>{item.eventDate || 'Tanggal menyusul'}</span>
                  </div>
                  <h2 className="mt-3 font-serif text-2xl text-[#172B46]">{item.title}</h2>
                  <div className="mt-2 space-y-1 text-xs text-[#5C6575]">
                    {item.eventTime && (
                      <p className="flex items-center gap-1.5">
                        <Clock className="size-3.5 text-[#C6A46A]" />
                        {item.eventTime}
                      </p>
                    )}
                    {item.location && (
                      <p className="flex items-center gap-1.5">
                        <MapPin className="size-3.5 text-[#C66B4E]" />
                        {item.location}
                      </p>
                    )}
                    {item.picName && (
                      <p className="flex items-center gap-1.5">
                        <UserCheck className="size-3.5 text-[#536B59]" />
                        PJ: {item.picName}
                      </p>
                    )}
                  </div>
                  <p className="mt-3 whitespace-pre-wrap text-sm leading-7 text-[#5C6575]">
                    {item.content}
                  </p>
                </div>

                <div className="mt-5 border-t border-[#172B46]/10 pt-4">
                  <Link
                    to={`/kehadiran?activityId=${encodeURIComponent(item.id)}`}
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-[#172B46] hover:text-[#C66B4E]"
                  >
                    <PenTool className="size-3.5 text-[#C66B4E]" /> Isi Daftar Hadir Kegiatan Ini
                  </Link>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

export function NewsPage() {
  const { contentItems } = usePortal();
  const news = useMemo(
    () => contentItems.filter((c) => c.contentType === 'berita'),
    [contentItems]
  );

  return (
    <div className="mx-auto max-w-[1360px] space-y-8 px-4 py-10 sm:space-y-12 sm:px-5 sm:py-14 lg:px-10">
      <div>
        <div className="glass-panel-cream rounded-[1.5rem] p-5 sm:p-6 md:p-8">
          <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-[#C66B4E]">
            Informasi &amp; Berita
          </p>
          <h1 className="fluid-page-title mt-2 font-serif font-semibold text-[#172B46]">
            Warta Resmi MGMP Bahasa Indonesia
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-7 text-[#5C6575]">
            Artikel, pengumuman resmi, dan catatan praktik baik yang ditulis dan diterbitkan oleh
            pengurus organisasi.
          </p>
        </div>

        {news.length === 0 ? (
          <EmptyOfficialState
            label="Publikasi Resmi"
            title="Belum ada artikel berita yang diterbitkan."
            description="Pengurus dapat menyusun draf artikel, meninjau isi berita, dan menerbitkannya secara resmi melalui Panel Administrator."
          />
        ) : (
          <div className="mt-8 grid gap-6 md:grid-cols-2">
            {news.map((article) => (
              <article
                key={article.id}
                className="glass-panel rounded-[1.5rem] p-6"
              >
                <div className="flex items-center gap-2 text-xs text-[#5C6575]">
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
                <h2 className="mt-3 font-serif text-2xl text-[#172B46]">{article.title}</h2>
                <p className="mt-3 whitespace-pre-wrap text-sm leading-7 text-[#30343B]">
                  {article.content}
                </p>
              </article>
            ))}
          </div>
        )}
      </div>

      <SearchGroundingPanel />
    </div>
  );
}

export function GalleryPage() {
  const { contentItems } = usePortal();
  const gallery = useMemo(
    () =>
      contentItems.filter(
        (c) => c.contentType === 'dokumentasi' || (c.contentType === 'kegiatan' && Boolean(c.imageUrl))
      ),
    [contentItems]
  );

  return (
    <div className="mx-auto max-w-[1360px] px-4 py-10 sm:px-5 sm:py-14 lg:px-10">
      <div className="glass-panel-cream rounded-[1.5rem] p-5 sm:p-6 md:p-8">
        <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-[#C66B4E]">
          Dokumentasi
        </p>
        <h1 className="fluid-page-title mt-2 font-serif font-semibold text-[#172B46]">
          Galeri Dokumentasi Resmi
        </h1>
        <p className="mt-3 max-w-2xl text-sm leading-7 text-[#5C6575]">
          Album dokumentasi foto asli kegiatan organisasi yang diunggah langsung oleh pengurus.
        </p>
      </div>

      {gallery.length === 0 ? (
        <EmptyOfficialState
          label="Arsip Visual"
          title="Belum ada foto dokumentasi resmi yang diunggah."
          description="Untuk menjaga keaslian arsip, portal ini hanya menampilkan dokumentasi foto resmi yang diunggah oleh pengurus melalui Panel Administrator."
        />
      ) : (
        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {gallery.map((item) => (
            <figure
              key={item.id}
              className="glass-panel overflow-hidden rounded-[1.5rem]"
            >
              {item.imageUrl ? (
                <img
                  src={item.imageUrl}
                  alt={item.title}
                  referrerPolicy="no-referrer"
                  className="h-56 w-full object-cover"
                />
              ) : (
                <div className="flex h-56 items-center justify-center bg-[#EFE9D9] text-xs text-[#5C6575]">
                  Placeholder dokumentasi netral
                </div>
              )}
              <figcaption className="p-5">
                <p className="text-xs text-[#C66B4E]">
                  {item.category || 'Dokumentasi'} · {item.eventDate || '-'}
                </p>
                <p className="mt-1 font-serif text-xl text-[#172B46]">{item.title}</p>
                <p className="mt-2 text-xs leading-6 text-[#5C6575]">{item.content}</p>
              </figcaption>
            </figure>
          ))}
        </div>
      )}
    </div>
  );
}

const DOC_CATEGORIES = [
  'Semua',
  'Formulir',
  'Administrasi organisasi',
  'Keanggotaan',
  'Surat',
  'Laporan',
  'Materi kegiatan',
] as const;

export function DocumentsPage() {
  const { documents, portalSettings, isAdmin, notify } = usePortal();
  const [category, setCategory] = useState<string>('Semua');
  const [searchQuery, setSearchQuery] = useState('');
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  const publicDocs = useMemo(
    () => documents.filter((d) => d.visibility !== 'internal'),
    [documents]
  );

  const visibleDocs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return publicDocs.filter((d) => {
      if (category !== 'Semua' && d.category !== category) return false;
      if (!q) return true;
      return (
        d.documentName.toLowerCase().includes(q) ||
        d.description.toLowerCase().includes(q) ||
        d.fileType.toLowerCase().includes(q)
      );
    });
  }, [publicDocs, category, searchQuery]);

  const onDownloadDoc = async (docItem: DocumentItem) => {
    setDownloadingId(docItem.id);
    try {
      const res = await handlePortalDocumentDownload(
        docItem,
        portalSettings?.secretariatAddress
      );
      if (!res.ok) {
        notify('error', res.error || 'Gagal mengunduh dokumen.');
      } else {
        notify('success', `Mengunduh "${docItem.documentName}".`);
      }
    } catch (err: unknown) {
      notify('error', err instanceof Error ? err.message : 'Gagal memproses unduhan dokumen.');
    } finally {
      setDownloadingId(null);
    }
  };

  return (
    <div className="mx-auto max-w-[1360px] px-4 py-10 sm:px-5 sm:py-14 lg:px-10">
      <div className="glass-panel-cream flex flex-col justify-between gap-5 rounded-[1.5rem] p-5 sm:p-6 md:flex-row md:items-end md:p-8">
        <div className="min-w-0">
          <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-[#C66B4E]">
            Unduhan Dokumen Publik
          </p>
          <h1 className="fluid-page-title mt-2 font-serif font-semibold text-[#172B46]">
            Pusat Dokumen Resmi &amp; Formulir
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-7 text-[#5C6575]">
            Seluruh dokumen resmi PDF, formulir DOCX, template direktori Excel 4 kolom, serta arsip
            publik MGMP dapat diunduh langsung oleh pengunjung tanpa login.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="glass-subcard inline-flex min-h-[44px] items-center gap-2 rounded-full px-4 text-xs font-semibold text-[#172B46]">
            <ShieldCheck className="size-4 text-[#536B59]" />
            <span>{publicDocs.length} Dokumen Siap Unduh</span>
          </div>
          {isAdmin && (
            <Link
              to="/admin?tab=dokumen"
              className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-full bg-[#172B46] px-5 text-xs font-semibold text-[#F8F5ED] hover:bg-[#C66B4E]"
            >
              Kelola Dokumen &amp; Drive
            </Link>
          )}
        </div>
      </div>

      {/* Search & Category Filter */}
      <div className="glass-panel-cream mt-8 flex flex-col gap-4 rounded-[1.5rem] p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap gap-2">
          {DOC_CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`min-h-[40px] rounded-full px-4 py-2 text-xs font-semibold transition-colors ${
                category === cat
                  ? 'bg-[#172B46] text-[#F8F5ED]'
                  : 'glass-control text-[#5C6575] hover:border-[#C66B4E] hover:text-[#172B46]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="relative w-full min-w-0 lg:w-72">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-[#8C96A3]" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari nama atau deskripsi dokumen..."
            className="glass-control min-h-[44px] w-full rounded-full pl-10 pr-4 text-sm text-[#172B46] outline-none focus:border-[#C66B4E] sm:text-xs"
          />
        </div>
      </div>

      {visibleDocs.length === 0 ? (
        <EmptyOfficialState
          label="Tidak Ditemukan"
          title={`Belum ada dokumen pada kategori "${category}" yang cocok.`}
          description="Dokumen akan tampil setelah diunggah atau ditautkan oleh pengurus melalui Panel Administrator."
        />
      ) : (
        <div className="mt-8 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {visibleDocs.map((docItem) => {
            const isBusy = downloadingId === docItem.id;
            return (
              <div
                key={docItem.id}
                className="glass-panel flex flex-col justify-between rounded-[1.5rem] p-6"
              >
                <div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-[#C66B4E]">{docItem.category}</span>
                    <span className="font-mono font-bold text-[#172B46]">{docItem.fileType}</span>
                  </div>
                  <h2 className="mt-3 font-serif text-xl text-[#172B46]">{docItem.documentName}</h2>
                  <p className="mt-2 text-sm leading-6 text-[#5C6575]">{docItem.description}</p>
                  <p className="mt-3 text-xs text-[#8C96A3]">
                    Pengunggah: {docItem.uploadedBy || 'Sekretariat'} · {docItem.fileSize || 'Resmi'}
                  </p>
                </div>
                <div className="mt-5 border-t border-[#172B46]/10 pt-4">
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => void onDownloadDoc(docItem)}
                    className="inline-flex min-h-[40px] items-center gap-2 text-xs font-bold text-[#172B46] hover:text-[#C66B4E] disabled:opacity-60"
                  >
                    {isBusy ? (
                      <Loader2 className="size-4 animate-spin text-[#C66B4E]" />
                    ) : docItem.fileType === 'XLSX' ? (
                      <FileSpreadsheet className="size-4 text-[#536B59]" />
                    ) : (
                      <FileText className="size-4 text-[#C66B4E]" />
                    )}
                    {isBusy ? 'Menyiapkan Berkas...' : 'Unduh / Buka Dokumen'}
                    {!isBusy && <Download className="size-3.5" />}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
