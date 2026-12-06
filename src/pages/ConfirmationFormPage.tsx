import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Archive,
  CloudUpload,
  Download,
  FileText,
  Printer,
  RotateCcw,
} from 'lucide-react';
import { usePortal } from '../context/PortalContext';
import {
  OFFICIAL_ORG_IDENTITY,
  resolveSecretariatAddress,
} from '../lib/officialSeedData';
import {
  generateConfirmationDocxBlob,
  generateConfirmationPdfBlob,
} from '../lib/documentExport';
import { archiveConfirmationForm } from '../lib/firestoreStore';
import { uploadBlobToDrive } from '../lib/driveApi';
import { GoogleSignInButton } from '../components/GoogleSignInButton';

interface RowEditOverride {
  employmentStatus?: string;
  membershipStatus?: string;
  phone?: string;
}

export function ConfirmationFormPage() {
  const {
    user,
    isAdmin,
    driveAccessToken,
    schools,
    members,
    privateMembers,
    portalSettings,
    loginWithGoogle,
    notify,
  } = usePortal();
  const [searchParams] = useSearchParams();

  const identifiedSchools = useMemo(
    () => schools.filter((s) => !s.isUnidentified),
    [schools]
  );

  const defaultSman1 = useMemo(
    () =>
      identifiedSchools.find((s) => s.schoolName.toUpperCase().includes('SMAN 1 ')) ||
      identifiedSchools[0],
    [identifiedSchools]
  );

  const paramSchoolId = searchParams.get('schoolId') || '';
  const [selectedSchoolId, setSelectedSchoolId] = useState(paramSchoolId);
  const [formNumber, setFormNumber] = useState('001/MGMP-BINDO/SMA/XII/2026');
  const [documentDate, setDocumentDate] = useState(OFFICIAL_ORG_IDENTITY.defaultDocumentDate);
  const [chairName, setChairName] = useState('');
  const [chairNip, setChairNip] = useState('');
  const [secretaryName, setSecretaryName] = useState(OFFICIAL_ORG_IDENTITY.defaultSecretaryName);
  const [secretaryNip, setSecretaryNip] = useState('');
  const [rowEdits, setRowEdits] = useState<Record<string, RowEditOverride>>({});
  const [saving, setSaving] = useState(false);
  const [confirmDriveOpen, setConfirmDriveOpen] = useState(false);

  useEffect(() => {
    if (paramSchoolId) {
      setSelectedSchoolId(paramSchoolId);
    } else if (!selectedSchoolId && defaultSman1) {
      setSelectedSchoolId(defaultSman1.id);
    }
  }, [paramSchoolId, selectedSchoolId, defaultSman1]);

  const activeSchool = useMemo(
    () =>
      identifiedSchools.find((s) => s.id === selectedSchoolId) ??
      defaultSman1 ?? {
        id: 'school_sman_1_kota_tangerang_selatan_prov_banten_kota_tangerang_selatan_ciputat',
        schoolName: 'SMAN 1 KOTA TANGERANG SELATAN (Prov. Banten, Kota Tangerang Selatan, Ciputat)',
      },
    [identifiedSchools, selectedSchoolId, defaultSman1]
  );

  const schoolRows = useMemo(() => {
    return members
      .filter((m) => m.schoolId === activeSchool.id)
      .map((m, idx) => {
        const edit = rowEdits[m.id];
        const basePhone = isAdmin ? privateMembers[m.id]?.phone || '' : '';
        return {
          memberId: m.id,
          no: idx + 1,
          fullName: m.fullName,
          employmentStatus:
            edit?.employmentStatus ?? (m.employmentStatus || 'Belum tersedia'),
          membershipStatus:
            edit?.membershipStatus ?? (m.membershipStatus || 'Belum diperbarui'),
          phone: edit?.phone ?? basePhone,
        };
      });
  }, [members, activeSchool.id, isAdmin, privateMembers, rowEdits]);

  const updateRowEdit = (memberId: string, patch: Partial<RowEditOverride>) => {
    setRowEdits((prev) => ({
      ...prev,
      [memberId]: { ...prev[memberId], ...patch },
    }));
  };

  const secretariatAddress = resolveSecretariatAddress(portalSettings?.secretariatAddress);

  const exportPayload = {
    schoolName: activeSchool.schoolName,
    formNumber,
    documentDate,
    chairName,
    chairNip,
    secretaryName,
    secretaryNip,
    secretariatAddress,
    rows: schoolRows.map((r) => ({
      no: r.no,
      fullName: r.fullName,
      employmentStatus: r.employmentStatus,
      membershipStatus: r.membershipStatus,
      phone: r.phone || 'Kosong',
    })),
  };

  const handleDownloadPdf = () => {
    const blob = generateConfirmationPdfBlob(exportPayload);
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Formulir_Konfirmasi_${activeSchool.schoolName.replace(/[^a-zA-Z0-9]+/g, '_')}.pdf`;
    a.click();
    URL.revokeObjectURL(url);
    notify('success', 'PDF A4 Formulir Konfirmasi Keaktifan berhasil diunduh.');
  };

  const handleDownloadDocx = async () => {
    const blob = await generateConfirmationDocxBlob(exportPayload);
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Formulir_Konfirmasi_${activeSchool.schoolName.replace(/[^a-zA-Z0-9]+/g, '_')}.docx`;
    a.click();
    URL.revokeObjectURL(url);
    notify('success', 'DOCX Formulir Konfirmasi Keaktifan berhasil diunduh.');
  };

  const handleArchiveToDb = async () => {
    if (!user || !isAdmin) {
      notify('error', 'Hanya pengurus terverifikasi yang dapat menyimpan arsip ke basis data.');
      return;
    }
    setSaving(true);
    try {
      await archiveConfirmationForm({
        schoolId: activeSchool.id,
        schoolName: activeSchool.schoolName,
        formNumber,
        documentDate,
        signatoryName: chairName || '…………………………………..',
        signatoryNip: chairNip,
        secretaryName,
        secretaryNip,
        rowCount: schoolRows.length,
        adminUid: user.uid,
        adminEmail: user.email || '',
      });
      notify('success', 'Formulir berhasil disimpan ke arsip basis data organisasi.');
    } catch (err: unknown) {
      notify('error', err instanceof Error ? err.message : 'Gagal mengarsipkan formulir.');
    } finally {
      setSaving(false);
    }
  };

  const handleUploadDrive = async () => {
    if (!driveAccessToken || !user) return;
    setConfirmDriveOpen(false);
    setSaving(true);
    try {
      const pdfBlob = generateConfirmationPdfBlob(exportPayload);
      const filename = `Formulir_Konfirmasi_${activeSchool.schoolName.replace(/[^a-zA-Z0-9]+/g, '_')}.pdf`;
      const driveRes = await uploadBlobToDrive(
        driveAccessToken,
        filename,
        'application/pdf',
        pdfBlob
      );

      if (isAdmin) {
        await archiveConfirmationForm({
          schoolId: activeSchool.id,
          schoolName: activeSchool.schoolName,
          formNumber,
          documentDate,
          signatoryName: chairName || '…………………………………..',
          signatoryNip: chairNip,
          secretaryName,
          secretaryNip,
          rowCount: schoolRows.length,
          driveFileId: driveRes.id,
          driveWebViewLink: driveRes.webViewLink || '',
          adminUid: user.uid,
          adminEmail: user.email || '',
        });
      }

      notify('success', `Berkas "${driveRes.name}" berhasil disimpan ke Google Drive Anda.`);
    } catch (err: unknown) {
      notify('error', err instanceof Error ? err.message : 'Gagal menyimpan ke Google Drive.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-[1360px] px-4 py-10 sm:px-5 sm:py-14 lg:px-10">
      <div className="glass-panel-cream no-print flex flex-col justify-between gap-5 rounded-[1.5rem] p-5 sm:p-6 md:flex-row md:items-end md:p-8">
        <div className="min-w-0">
          <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-[#C66B4E]">
            Formulir Konfirmasi Keaktifan
          </p>
          <h1 className="fluid-page-title mt-2 font-serif font-semibold text-[#172B46]">
            Formulir Resmi Per Sekolah (Draft Formulir)
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-7 text-[#5C6575]">
            Mengambil data guru berdasarkan sekolah yang dipilih sesuai tata letak Draft Formulir
            resmi, mendukung pengisian baris sebelum cetak A4, unduh PDF, unduh DOCX, dan arsip
            Google Drive.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#172B46] px-4 text-xs font-semibold text-[#F8F5ED] hover:bg-[#C66B4E]"
          >
            <Printer className="size-3.5" /> Cetak A4
          </button>
          <button
            type="button"
            onClick={handleDownloadPdf}
            className="glass-control inline-flex min-h-[44px] items-center gap-2 rounded-full px-4 text-xs font-semibold text-[#172B46] hover:border-[#C66B4E]"
          >
            <Download className="size-3.5 text-[#C66B4E]" /> Unduh PDF
          </button>
          <button
            type="button"
            onClick={handleDownloadDocx}
            className="glass-control inline-flex min-h-[44px] items-center gap-2 rounded-full px-4 text-xs font-semibold text-[#172B46] hover:border-[#C66B4E]"
          >
            <FileText className="size-3.5 text-[#536B59]" /> Unduh DOCX
          </button>
        </div>
      </div>

      <div className="mt-6 grid gap-6 sm:mt-8 sm:gap-8 lg:grid-cols-[380px_1fr]">
        {/* Controls Sidebar (hidden on print) */}
        <aside className="glass-panel-solid no-print min-w-0 space-y-4 rounded-[1.5rem] p-5 sm:p-6">
          <h2 className="font-serif text-xl text-[#172B46]">Pengaturan Dokumen</h2>

          <div>
            <label htmlFor="cf-school" className="block text-xs font-bold text-[#172B46]">
              Pilih Sekolah ({identifiedSchools.length} teridentifikasi)
            </label>
            <select
              id="cf-school"
              value={activeSchool.id}
              onChange={(e) => setSelectedSchoolId(e.target.value)}
              className="glass-control mt-1.5 min-h-[44px] w-full min-w-0 rounded-xl px-3 text-sm text-[#172B46] outline-none focus:border-[#C66B4E]"
            >
              {identifiedSchools.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.schoolName}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="cf-num" className="block text-xs font-bold text-[#172B46]">
              Nomor Dokumen
            </label>
            <input
              id="cf-num"
              type="text"
              value={formNumber}
              onChange={(e) => setFormNumber(e.target.value)}
              className="glass-control mt-1.5 h-10 w-full rounded-xl px-3 text-sm text-[#172B46] outline-none focus:border-[#C66B4E]"
            />
          </div>

          <div>
            <label htmlFor="cf-date" className="block text-xs font-bold text-[#172B46]">
              Tanggal Dokumen
            </label>
            <input
              id="cf-date"
              type="text"
              value={documentDate}
              onChange={(e) => setDocumentDate(e.target.value)}
              className="glass-control mt-1.5 h-10 w-full rounded-xl px-3 text-sm text-[#172B46] outline-none focus:border-[#C66B4E]"
            />
          </div>

          <div className="border-t border-[#E5DEC9] pt-4">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="cf-chair" className="block text-xs font-bold text-[#172B46]">
                Ketua MGMPS Bahasa Indonesia
              </label>
              <button
                type="button"
                onClick={() => setChairName(OFFICIAL_ORG_IDENTITY.defaultChairName)}
                className="text-[11px] font-semibold text-[#C66B4E] hover:underline"
              >
                Isi Ketua SK 2026–2029
              </button>
            </div>
            <input
              id="cf-chair"
              type="text"
              value={chairName}
              onChange={(e) => setChairName(e.target.value)}
              placeholder="Kosongkan untuk garis titik-titik (Draft PDF)"
              className="glass-control mt-1.5 h-10 w-full rounded-xl px-3 text-sm text-[#172B46] outline-none focus:border-[#C66B4E]"
            />
            <label htmlFor="cf-chair-nip" className="mt-3 block text-xs font-bold text-[#172B46]">
              NIP Ketua (Opsional)
            </label>
            <input
              id="cf-chair-nip"
              type="text"
              value={chairNip}
              onChange={(e) => setChairNip(e.target.value)}
              placeholder="Kosongkan jika belum diisi"
              className="glass-control mt-1.5 h-10 w-full rounded-xl px-3 text-sm text-[#172B46] outline-none focus:border-[#C66B4E]"
            />
          </div>

          <div className="border-t border-[#172B46]/10 pt-4">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="cf-sec" className="block text-xs font-bold text-[#172B46]">
                Sekretaris MGMP
              </label>
              <button
                type="button"
                onClick={() =>
                  setSecretaryName((prev) =>
                    prev === 'Nurhadi Muhammad, M.Pd.'
                      ? 'Sri Widiastuti, M. Pd.'
                      : 'Nurhadi Muhammad, M.Pd.'
                  )
                }
                className="text-[11px] font-semibold text-[#536B59] hover:underline"
              >
                Ganti Sekretaris
              </button>
            </div>
            <input
              id="cf-sec"
              type="text"
              value={secretaryName}
              onChange={(e) => setSecretaryName(e.target.value)}
              className="glass-control mt-1.5 h-10 w-full rounded-xl px-3 text-sm text-[#172B46] outline-none focus:border-[#C66B4E]"
            />
            <label htmlFor="cf-sec-nip" className="mt-3 block text-xs font-bold text-[#172B46]">
              NIP Sekretaris (Opsional)
            </label>
            <input
              id="cf-sec-nip"
              type="text"
              value={secretaryNip}
              onChange={(e) => setSecretaryNip(e.target.value)}
              placeholder="Kosongkan jika belum diisi"
              className="glass-control mt-1.5 h-10 w-full rounded-xl px-3 text-sm text-[#172B46] outline-none focus:border-[#C66B4E]"
            />
          </div>

          {/* Inline Row Editor before printing/downloading */}
          {schoolRows.length > 0 && (
            <div className="border-t border-[#172B46]/10 pt-4">
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold text-[#172B46]">
                  Lengkapi Kolom Sebelum Cetak ({schoolRows.length} Guru)
                </p>
                {Object.keys(rowEdits).length > 0 && (
                  <button
                    type="button"
                    onClick={() => setRowEdits({})}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#8C4A32] hover:underline"
                  >
                    <RotateCcw className="size-3" /> Reset
                  </button>
                )}
              </div>
              <div className="mt-2 max-h-60 space-y-2.5 overflow-y-auto pr-1">
                {schoolRows.map((row) => (
                  <div
                    key={row.memberId}
                    className="glass-subcard rounded-xl p-3 text-[11px]"
                  >
                    <p className="truncate font-semibold text-[#172B46]">
                      {row.no}. {row.fullName}
                    </p>
                    <div className="mt-2 grid grid-cols-2 gap-1.5">
                      <select
                        value={row.employmentStatus}
                        onChange={(e) =>
                          updateRowEdit(row.memberId, { employmentStatus: e.target.value })
                        }
                        className="glass-control h-8 rounded-lg px-2 text-[11px] outline-none"
                      >
                        <option value="Belum tersedia">Belum tersedia</option>
                        <option value="PNS">PNS</option>
                        <option value="PPPK">PPPK</option>
                        <option value="GTY / Honorer">GTY / Honorer</option>
                      </select>
                      <select
                        value={row.membershipStatus}
                        onChange={(e) =>
                          updateRowEdit(row.memberId, { membershipStatus: e.target.value })
                        }
                        className="glass-control h-8 rounded-lg px-2 text-[11px] outline-none"
                      >
                        <option value="Belum diperbarui">Belum diperbarui</option>
                        <option value="AKTIF">AKTIF</option>
                        <option value="TIDAK AKTIF">TIDAK AKTIF</option>
                      </select>
                      <input
                        type="text"
                        value={row.phone}
                        onChange={(e) => updateRowEdit(row.memberId, { phone: e.target.value })}
                        placeholder="Nomor telepon (kosongkan jika belum ada)"
                        className="glass-control col-span-2 h-8 rounded-lg px-2 text-[11px] outline-none"
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="space-y-2 border-t border-[#E5DEC9] pt-4">
            {isAdmin && (
              <button
                type="button"
                disabled={saving}
                onClick={handleArchiveToDb}
                className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-full bg-[#536B59] text-xs font-bold text-white hover:bg-[#2E4735] disabled:opacity-50"
              >
                <Archive className="size-4" /> Simpan ke Arsip Basis Data
              </button>
            )}

            {driveAccessToken ? (
              <button
                type="button"
                disabled={saving}
                onClick={() => setConfirmDriveOpen(true)}
                className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-full bg-[#C66B4E] text-xs font-bold text-white hover:bg-[#8A3D24] disabled:opacity-50"
              >
                <CloudUpload className="size-4" /> Simpan PDF ke Google Drive
              </button>
            ) : (
              <div className="pt-1">
                <p className="mb-2 text-[11px] text-[#5C6575]">
                  Masuk dengan Google untuk menyimpan arsip PDF langsung ke Google Drive:
                </p>
                <GoogleSignInButton onClick={loginWithGoogle} label="Hubungkan Google Drive" />
              </div>
            )}
          </div>
        </aside>

        {/* A4 Live Document Sheet matching Draft_Formulir_4f707745.pdf */}
        <div className="glass-panel-solid print-document-sheet min-w-0 rounded-[1.5rem] p-4 sm:p-8 md:p-12">
          {/* Official Kop Surat */}
          <div className="border-b-4 border-double border-[#172B46] pb-4 text-center text-[#172B46]">
            <p className="text-xs font-bold uppercase tracking-wider">
              {OFFICIAL_ORG_IDENTITY.provinceGov}
            </p>
            <p className="text-xs font-bold uppercase tracking-wider">
              {OFFICIAL_ORG_IDENTITY.department}
            </p>
            <p className="mt-1 text-sm font-bold uppercase tracking-wide">
              MUSYAWARAH GURU MATA PELAJARAN (MGMP)
            </p>
            <p className="text-sm font-bold uppercase tracking-wide">
              BAHASA INDONESIA SMA KOTA TANGERANG SELATAN
            </p>
            <p className="mt-1.5 text-[11px] text-[#30343B]">
              Sekretariat: {secretariatAddress}
            </p>
          </div>

          <div className="mt-6 text-center">
            <h2 className="text-sm font-bold uppercase underline underline-offset-4 text-[#172B46]">
              FORMULIR PEMUTAKHIRAN DATA DAN KONFIRMASI KEAKTIFAN ANGGOTA
            </h2>
          </div>

          <div className="mt-4 flex flex-col items-center gap-1.5 text-xs text-[#172B46]">
            {formNumber.trim() && (
              <p className="text-[11px] text-[#5C6575]">Nomor: {formNumber}</p>
            )}
            <div className="mt-1 w-full border border-[#172B46] bg-[#EFE9D9]/60 px-4 py-2 text-center font-bold uppercase">
              {activeSchool.schoolName}
            </div>
          </div>

          <div className="mt-5 overflow-x-auto">
            <table className="w-full border-collapse border border-[#172B46] text-xs text-[#172B46]">
              <thead>
                <tr className="bg-[#EFE9D9]">
                  <th className="border border-[#172B46] px-3 py-2.5 text-center font-bold">No.</th>
                  <th className="border border-[#172B46] px-3 py-2.5 text-left font-bold">
                    Nama Lengkap Guru
                  </th>
                  <th className="border border-[#172B46] px-3 py-2.5 text-center font-bold">
                    Kepegawaian
                  </th>
                  <th className="border border-[#172B46] px-3 py-2.5 text-center font-bold">
                    Status Keaktifan
                  </th>
                  <th className="border border-[#172B46] px-3 py-2.5 text-center font-bold">
                    Nomor Telepon
                  </th>
                </tr>
              </thead>
              <tbody>
                {schoolRows.length === 0 ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="border border-[#172B46] px-4 py-6 text-center text-[#5C6575]"
                    >
                      Belum ada data guru yang tercatat pada sekolah ini.
                    </td>
                  </tr>
                ) : (
                  schoolRows.map((row) => (
                    <tr key={row.memberId}>
                      <td className="border border-[#172B46] px-3 py-2 text-center tabular-nums">
                        {row.no}
                      </td>
                      <td className="border border-[#172B46] px-3 py-2 font-medium">
                        {row.fullName}
                      </td>
                      <td className="border border-[#172B46] px-3 py-2 text-center">
                        {row.employmentStatus}
                      </td>
                      <td className="border border-[#172B46] px-3 py-2 text-center">
                        {row.membershipStatus}
                      </td>
                      <td className="border border-[#172B46] px-3 py-2 text-center text-[#5C6575]">
                        {row.phone || ''}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Signatory Area matching Draft_Formulir_4f707745.pdf */}
          <div className="mt-8 grid grid-cols-1 gap-6 text-xs text-[#172B46] sm:mt-10 sm:grid-cols-2 sm:gap-8 print:grid-cols-2">
            <div>
              <p className="sm:mt-5 print:mt-5">Mengetahui,</p>
              <p>Ketua MGMPS Bahasa Indonesia</p>
              <div className="h-14 sm:h-16 print:h-16" />
              <p className="font-bold">
                {chairName.trim() || '…………………………………..'}
              </p>
              <p className="mt-0.5">
                {chairNip.trim() ? `NIP. ${chairNip.trim()}` : 'NIP'}
              </p>
            </div>

            <div className="sm:pl-6 print:pl-6">
              <p>Tangerang Selatan, {documentDate}</p>
              <p>Sekretaris MGMP Bahasa Indonesia</p>
              <div className="h-14 sm:h-16 print:h-16" />
              <p className="font-bold underline underline-offset-2">
                {secretaryName || OFFICIAL_ORG_IDENTITY.defaultSecretaryName}
              </p>
              <p className="mt-0.5">
                {secretaryNip.trim() ? `NIP. ${secretaryNip.trim()}` : 'NIP'}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Confirmation dialog before uploading to Google Drive */}
      {confirmDriveOpen && (
        <div
          className="no-print fixed inset-0 z-50 grid place-items-center bg-[#172B46]/70 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="glass-panel-solid max-w-md rounded-2xl p-6 shadow-xl">
            <h3 className="font-serif text-xl text-[#172B46]">
              Simpan Arsip ke Google Drive?
            </h3>
            <p className="mt-2 text-sm leading-6 text-[#5C6575]">
              Aplikasi akan membuat berkas PDF baru berjudul{' '}
              <strong>
                Formulir_Konfirmasi_{activeSchool.schoolName.replace(/[^a-zA-Z0-9]+/g, '_')}.pdf
              </strong>{' '}
              di Google Drive akun Anda.
            </p>
            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setConfirmDriveOpen(false)}
                className="rounded-full border border-[#E5DEC9] px-4 py-2 text-xs font-semibold text-[#5C6575]"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleUploadDrive}
                className="rounded-full bg-[#C66B4E] px-5 py-2 text-xs font-bold text-white"
              >
                Ya, Simpan ke Drive
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
