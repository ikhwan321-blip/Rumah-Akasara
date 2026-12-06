import { useMemo, useState } from 'react';
import {
  BookOpen,
  CalendarDays,
  Compass,
  Download,
  ExternalLink,
  FileCheck2,
  FileText,
  Layers,
  MapPin,
  ShieldCheck,
  Target,
  Users,
} from 'lucide-react';
import {
  buildSchoolGoogleMapsUrl,
  OFFICIAL_PROPOSAL_2026_2029,
} from '../lib/officialSeedData';

const BIDANG_FILTERS = [
  'Semua Bidang',
  'Bidang I: Kurikulum dan Pengembangan Pembelajaran',
  'Bidang II: Pengembangan Profesionalisme Guru',
  'Bidang III: Pengembangan Media dan Teknologi',
  'Bidang IV: Hubungan Masyarakat',
] as const;

export function ProposalProgramSection() {
  const [selectedBidang, setSelectedBidang] = useState<string>('Semua Bidang');
  const [showPdfPreview, setShowPdfPreview] = useState(true);

  const visiblePrograms = useMemo(() => {
    if (selectedBidang === 'Semua Bidang') {
      return OFFICIAL_PROPOSAL_2026_2029.programKerjaTahunan;
    }
    return OFFICIAL_PROPOSAL_2026_2029.programKerjaTahunan.filter(
      (p) => p.bidang === selectedBidang
    );
  }, [selectedBidang]);

  return (
    <div className="space-y-10">
      {/* Proposal Header & Embedded PDF Card */}
      <section className="glass-panel overflow-hidden rounded-[1.5rem] border-[#C6A46A]/50">
        <div className="glass-panel-navy p-6 text-[#F8F5ED] md:p-8">
          <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
            <div className="max-w-3xl">
              <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#E5C895]">
                Dokumen Resmi · Periode 2026–2029
              </p>
              <h2 className="mt-2 font-serif text-3xl font-semibold md:text-4xl">
                {OFFICIAL_PROPOSAL_2026_2029.documentTitle}
              </h2>
              <p className="mt-2 text-xs text-[#D9E2EC]">
                {OFFICIAL_PROPOSAL_2026_2029.wilayahHeader}
              </p>
              <p className="mt-4 border-y border-[#C6A46A]/35 py-2.5 font-serif text-sm italic leading-relaxed text-[#E5DEC9]">
                {OFFICIAL_PROPOSAL_2026_2029.tagline}
              </p>
            </div>

            <div className="flex shrink-0 flex-wrap gap-2.5">
              <a
                href={OFFICIAL_PROPOSAL_2026_2029.pdfUrl}
                download={OFFICIAL_PROPOSAL_2026_2029.pdfFilename}
                className="inline-flex h-11 items-center gap-2 rounded-full bg-[#C66B4E] px-5 text-xs font-bold text-white transition-colors hover:bg-[#8A3D24]"
              >
                <Download className="size-4" /> Unduh Proposal (PDF)
              </a>
              <a
                href={OFFICIAL_PROPOSAL_2026_2029.pdfUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-11 items-center gap-2 rounded-full border border-[#C6A46A]/60 px-5 text-xs font-semibold text-[#F8F5ED] hover:bg-white/10"
              >
                <ExternalLink className="size-4 text-[#E5C895]" /> Buka PDF Penuh
              </a>
            </div>
          </div>
        </div>

        {/* Toggleable Embedded PDF Viewer */}
        <div className="border-t border-[#E5DEC9] bg-[#F8F5ED]/60 p-5 md:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#172B46]">
              <FileText className="size-4 text-[#C66B4E]" />
              <span>Pratinjau Dokumen Asli Proposal Program Kerja (5 Halaman)</span>
            </div>
            <button
              type="button"
              onClick={() => setShowPdfPreview((v) => !v)}
              className="rounded-full border border-[#E5DEC9] bg-white px-4 py-1.5 text-xs font-semibold text-[#172B46] hover:border-[#C66B4E]"
            >
              {showPdfPreview ? 'Sembunyikan Pratinjau PDF' : 'Tampilkan Pratinjau PDF'}
            </button>
          </div>

          {showPdfPreview && (
            <div className="mt-4 overflow-hidden rounded-2xl border border-[#E5DEC9] bg-white">
              <iframe
                src={OFFICIAL_PROPOSAL_2026_2029.pdfUrl}
                title="Pratinjau PDF Proposal Program Kerja MGMP Bahasa Indonesia SMA Kota Tangerang Selatan 2026-2029"
                className="h-[540px] w-full"
              />
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E5DEC9] bg-[#F8F5ED] px-4 py-2.5 text-xs text-[#5C6575]">
                <span>
                  Jika pratinjau PDF tidak tampil pada peramban Anda, silakan buka atau unduh berkas langsung.
                </span>
                <a
                  href={OFFICIAL_PROPOSAL_2026_2029.pdfUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-bold text-[#8C4A32] hover:underline"
                >
                  Buka Berkas PDF →
                </a>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* BAB I: PENDAHULUAN, VISI, MISI & TUJUAN */}
      <section className="glass-panel rounded-[1.5rem] p-6 md:p-8">
        <div className="border-b border-[#E5DEC9] pb-4">
          <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#C66B4E]">
            Bab I · Pendahuluan &amp; Landasan Strategis
          </p>
          <h3 className="mt-1 font-serif text-2xl text-[#172B46] md:text-3xl">
            Visi, Misi &amp; Tujuan Program (2026–2029)
          </h3>
        </div>

        <div className="mt-5 space-y-3 text-sm leading-7 text-[#5C6575]">
          {OFFICIAL_PROPOSAL_2026_2029.bab1Paragraphs.map((para, idx) => (
            <p key={idx}>{para}</p>
          ))}
        </div>

        <div className="mt-7 grid gap-6 lg:grid-cols-[.9fr_1.1fr]">
          <div className="glass-panel-navy flex flex-col justify-between rounded-2xl p-6 text-[#F8F5ED]">
            <div>
              <p className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.18em] text-[#E5C895]">
                <Compass className="size-4 text-[#C6A46A]" /> Visi Organisasi
              </p>
              <p className="mt-4 font-serif text-xl leading-relaxed text-[#F8F5ED]">
                {OFFICIAL_PROPOSAL_2026_2029.visi}
              </p>
            </div>
            <p className="mt-6 border-t border-white/15 pt-4 text-xs italic text-[#E5C895]">
              {OFFICIAL_PROPOSAL_2026_2029.coverMotto}
            </p>
          </div>

          <div className="rounded-2xl border border-[#E5DEC9] bg-[#F8F5ED]/60 p-6">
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

        <div className="mt-6 rounded-2xl border border-[#E5DEC9] bg-[#EFE9D9]/45 p-6">
          <p className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.18em] text-[#536B59]">
            <Target className="size-4" /> Tujuan Program
          </p>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {OFFICIAL_PROPOSAL_2026_2029.tujuanProgram.map((goal, idx) => (
              <div
                key={idx}
                className="flex items-start gap-3 rounded-xl border border-[#E5DEC9] bg-white p-4 text-xs leading-6 text-[#30343B]"
              >
                <span className="font-serif text-base font-bold text-[#C66B4E]">
                  0{idx + 1}
                </span>
                <span>{goal}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* BAB II: STRUKTUR KEPENGURUSAN */}
      <section className="glass-panel-solid min-w-0 rounded-[1.5rem] p-5 sm:p-6 md:p-8">
        <div className="flex flex-col justify-between gap-2 border-b border-[#E5DEC9] pb-4 sm:flex-row sm:items-end">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#C66B4E]">
              Bab II · Struktur Kepengurusan
            </p>
            <h3 className="mt-1 font-serif text-2xl text-[#172B46] md:text-3xl">
              Susunan Pengurus Dalam Proposal Program Kerja
            </h3>
          </div>
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#536B59]">
            <Users className="size-4" /> 12 Pejabat &amp; Pengurus Bidang
          </span>
        </div>

        {/* Mobile Vertical Cards (< md) */}
        <div className="mt-4 space-y-2.5 md:hidden">
          {OFFICIAL_PROPOSAL_2026_2029.strukturKepengurusan.map((row, idx) => {
            const isSchoolInstansi = !row.instansi.toLowerCase().includes('pengawas pembina');
            return (
              <div
                key={idx}
                className="rounded-xl border border-[#E5DEC9] bg-[#F8F5ED]/60 p-4 text-xs"
              >
                <p className="font-bold text-[#8C4A32]">{row.jabatan}</p>
                <p className="mt-1 font-serif text-base font-semibold text-[#172B46]">
                  {row.nama}
                </p>
                <div className="mt-1.5 text-[#5C6575]">
                  {isSchoolInstansi ? (
                    <a
                      href={buildSchoolGoogleMapsUrl(row.instansi)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-start gap-1.5 hover:text-[#C66B4E]"
                    >
                      <MapPin className="mt-0.5 size-3.5 shrink-0 text-[#C66B4E]" />
                      <span className="break-words">{row.instansi}</span>
                    </a>
                  ) : (
                    row.instansi
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Desktop Table (>= md) */}
        <div className="mt-5 hidden overflow-x-auto rounded-2xl border border-[#E5DEC9] md:block">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#E5DEC9] bg-[#EFE9D9]/70 text-[#172B46]">
              <tr>
                <th className="px-4 py-3 font-bold">Jabatan Organisasi</th>
                <th className="px-4 py-3 font-bold">Nama Pejabat / Pengurus</th>
                <th className="px-4 py-3 font-bold">Asal Instansi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5DEC9]">
              {OFFICIAL_PROPOSAL_2026_2029.strukturKepengurusan.map((row, idx) => {
                const isSchoolInstansi = !row.instansi.toLowerCase().includes('pengawas pembina');
                return (
                  <tr key={idx} className="hover:bg-[#F8F5ED]/60">
                    <td className="px-4 py-3 font-medium text-[#8C4A32]">{row.jabatan}</td>
                    <td className="px-4 py-3 font-semibold text-[#172B46]">{row.nama}</td>
                    <td className="px-4 py-3 text-[#5C6575]">
                      {isSchoolInstansi ? (
                        <a
                          href={buildSchoolGoogleMapsUrl(row.instansi)}
                          target="_blank"
                          rel="noopener noreferrer"
                          title={`Buka lokasi ${row.instansi} di Google Maps`}
                          className="group inline-flex items-center gap-1.5 hover:text-[#C66B4E]"
                        >
                          <MapPin className="size-3.5 shrink-0 text-[#C66B4E]" />
                          <span className="decoration-[#C6A46A] underline-offset-4 group-hover:underline">
                            {row.instansi}
                          </span>
                        </a>
                      ) : (
                        row.instansi
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* BAB III: PROGRAM KERJA TAHUNAN (BIDANG I - IV) */}
      <section className="glass-panel rounded-[1.5rem] p-6 md:p-8">
        <div className="border-b border-[#E5DEC9] pb-4">
          <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#C66B4E]">
            Bab III · Program Kerja Tahunan
          </p>
          <h3 className="mt-1 font-serif text-2xl text-[#172B46] md:text-3xl">
            Program Kerja Bidang I – IV (11 Program Strategis)
          </h3>
          <p className="mt-2 text-xs leading-6 text-[#5C6575]">
            Program kerja dirancang komprehensif mengombinasikan program keberlanjutan dan inovasi
            baru berbasis kebutuhan guru dan siswa.
          </p>
        </div>

        {/* Bidang Filter Buttons */}
        <div className="mt-5 flex flex-wrap gap-2">
          {BIDANG_FILTERS.map((bidang) => (
            <button
              key={bidang}
              type="button"
              onClick={() => setSelectedBidang(bidang)}
              className={`min-h-[40px] rounded-full px-4 py-2 text-xs font-semibold transition-colors ${
                selectedBidang === bidang
                  ? 'bg-[#172B46] text-[#F8F5ED]'
                  : 'border border-[#E5DEC9] bg-[#F8F5ED]/60 text-[#5C6575] hover:border-[#C66B4E] hover:text-[#172B46]'
              }`}
            >
              {bidang === 'Semua Bidang' ? 'Semua Bidang (11)' : bidang.split(':')[0]}
            </button>
          ))}
        </div>

        <div className="mt-6 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {visiblePrograms.map((item) => (
            <article
              key={`${item.bidang}-${item.namaProgram}`}
              className="flex flex-col justify-between rounded-2xl border border-[#E5DEC9] bg-[#F8F5ED]/45 p-5"
            >
              <div>
                <div className="flex items-start justify-between gap-2 text-[11px]">
                  <span className="font-bold text-[#8C4A32]">
                    {item.bidang.split(':')[0]}
                  </span>
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#EFE9D9] px-2.5 py-0.5 font-semibold text-[#172B46]">
                    <CalendarDays className="size-3 text-[#C66B4E]" />
                    {item.waktu}
                  </span>
                </div>
                <p className="mt-1 text-[11px] text-[#5C6575]">
                  {item.bidang.split(':')[1]?.trim()}
                </p>
                <h4 className="mt-2 font-serif text-xl font-semibold text-[#172B46]">
                  {item.namaProgram}
                </h4>
                <p className="mt-2 text-xs leading-6 text-[#5C6575]">
                  {item.tujuanDanBentuk}
                </p>
              </div>
              <div className="mt-4 flex items-center justify-between border-t border-[#E5DEC9] pt-3 text-xs">
                <span className="text-[#5C6575]">Target / Sasaran:</span>
                <span className="font-semibold text-[#536B59]">{item.targetSasaran}</span>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* BAB IV & BAB V: PETA JALAN & PENGESAHAN */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="glass-panel rounded-[1.5rem] p-6 md:p-8">
          <p className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.2em] text-[#C66B4E]">
            <Layers className="size-4" /> Bab IV · Peta Jalan Pelaksanaan
          </p>
          <h3 className="mt-1 font-serif text-2xl text-[#172B46]">
            Tahapan Implementasi 2026–2029
          </h3>
          <div className="mt-5 space-y-3">
            {OFFICIAL_PROPOSAL_2026_2029.petaJalan.map((road) => (
              <div
                key={road.tahun}
                className="rounded-xl border border-[#E5DEC9] bg-[#F8F5ED]/60 p-4"
              >
                <p className="text-xs font-bold uppercase tracking-[0.12em] text-[#8C4A32]">
                  {road.tahun}
                </p>
                <p className="mt-1.5 text-sm leading-6 text-[#172B46]">{road.fokus}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="glass-panel-cream flex flex-col justify-between rounded-[1.5rem] border-[#C6A46A]/50 p-6 md:p-8">
          <div>
            <p className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.2em] text-[#8C4A32]">
              <FileCheck2 className="size-4" /> Bab V · Penutup &amp; Lembar Pengesahan
            </p>
            <h3 className="mt-1 font-serif text-2xl text-[#172B46]">
              Akuntabilitas &amp; Pengesahan Resmi
            </h3>
            <p className="mt-4 text-sm leading-7 text-[#30343B]">
              {OFFICIAL_PROPOSAL_2026_2029.penutup}
            </p>
          </div>

          <div className="mt-6 rounded-2xl border border-[#C6A46A]/40 bg-white p-5 text-xs text-[#172B46]">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5DEC9] pb-3">
              <span className="inline-flex items-center gap-1.5 font-semibold text-[#536B59]">
                <ShieldCheck className="size-4" /> Mengetahui / Menyetujui
              </span>
              <span className="font-medium text-[#5C6575]">
                {OFFICIAL_PROPOSAL_2026_2029.pengesahan.tanggal}
              </span>
            </div>
            <p className="mt-3 text-[#5C6575]">
              {OFFICIAL_PROPOSAL_2026_2029.pengesahan.pembinaRole}
            </p>
            <p className="mt-2 font-serif text-base font-bold text-[#172B46]">
              {OFFICIAL_PROPOSAL_2026_2029.pengesahan.pembinaName}
            </p>
            <p className="mt-0.5 font-mono text-[11px] text-[#5C6575]">
              {OFFICIAL_PROPOSAL_2026_2029.pengesahan.pembinaNip}
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}
