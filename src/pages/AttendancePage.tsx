import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  CalendarDays,
  CheckCircle2,
  Eraser,
  MapPin,
  PenTool,
  Send,
  ShieldAlert,
  UserCheck,
} from 'lucide-react';
import { usePortal } from '../context/PortalContext';
import {
  checkDuplicateAttendance,
  submitAttendanceWithSignature,
} from '../lib/firestoreStore';
import {
  checkDuplicateAttendanceInSupabase,
  submitAttendanceWithSignatureInSupabase,
} from '../lib/supabaseStore';
import { GoogleSignInButton } from '../components/GoogleSignInButton';
import type { AttendanceStatus } from '../types/portal';

const ATTENDANCE_STATUSES: AttendanceStatus[] = [
  'Hadir Luring',
  'Hadir Daring',
  'Izin',
  'Sakit',
  'Tidak Hadir',
];

export function AttendancePage() {
  const { user, activeBackend, members, contentItems, isAdmin, loginWithGoogle, notify } =
    usePortal();
  const [searchParams] = useSearchParams();

  const publishedActivities = useMemo(
    () => contentItems.filter((c) => c.contentType === 'kegiatan'),
    [contentItems]
  );

  const initialActivityId = searchParams.get('activityId') || '';
  const [activityId, setActivityId] = useState(initialActivityId);
  const [memberSearch, setMemberSearch] = useState('');
  const [memberId, setMemberId] = useState('');
  const [status, setStatus] = useState<AttendanceStatus>('Hadir Luring');
  const [notes, setNotes] = useState('');
  const [hasSigned, setHasSigned] = useState(false);
  const [alreadySubmitted, setAlreadySubmitted] = useState(false);
  const [checkingDup, setCheckingDup] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submittedConfirmation, setSubmittedConfirmation] = useState<{
    activityTitle: string;
    memberName: string;
    schoolName: string;
    status: AttendanceStatus;
    timeText: string;
  } | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);

  useEffect(() => {
    if (!activityId && publishedActivities.length > 0) {
      setActivityId(publishedActivities[0].id);
    }
  }, [activityId, publishedActivities]);

  const activeActivity = useMemo(
    () => publishedActivities.find((a) => a.id === activityId) ?? null,
    [publishedActivities, activityId]
  );

  const filteredMembers = useMemo(() => {
    const q = memberSearch.trim().toLowerCase();
    if (!q) return members;
    return members.filter(
      (m) =>
        m.fullName.toLowerCase().includes(q) ||
        m.schoolName.toLowerCase().includes(q)
    );
  }, [members, memberSearch]);

  const selectedMember = useMemo(
    () => members.find((m) => m.id === memberId) ?? null,
    [members, memberId]
  );

  // Check duplicate submission whenever activity or member changes
  useEffect(() => {
    let cancelled = false;
    if (!user || !activityId || !memberId) {
      setAlreadySubmitted(false);
      return;
    }
    setCheckingDup(true);
    const checkFn =
      activeBackend === 'supabase' ? checkDuplicateAttendanceInSupabase : checkDuplicateAttendance;
    checkFn(activityId, memberId)
      .then((exists) => {
        if (!cancelled) setAlreadySubmitted(exists);
      })
      .catch(() => {
        if (!cancelled) setAlreadySubmitted(false);
      })
      .finally(() => {
        if (!cancelled) setCheckingDup(false);
      });
    return () => {
      cancelled = true;
    };
  }, [user, activityId, memberId, activeBackend]);

  // Initialize crisp canvas drawing context
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = '#172B46';
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
  }, [publishedActivities.length]);

  const getPointerPos = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    canvas.setPointerCapture(e.pointerId);
    const pos = getPointerPos(e);
    drawingRef.current = true;
    ctx.beginPath();
    ctx.moveTo(pos.x, pos.y);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const pos = getPointerPos(e);
    ctx.lineTo(pos.x, pos.y);
    ctx.stroke();
    if (!hasSigned) setHasSigned(true);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (canvas && canvas.hasPointerCapture(e.pointerId)) {
      canvas.releasePointerCapture(e.pointerId);
    }
    drawingRef.current = false;
  };

  const clearSignature = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    setHasSigned(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      notify('error', 'Silakan masuk dengan akun Google terlebih dahulu untuk mengirim kehadiran.');
      return;
    }
    if (!activeActivity) {
      notify('error', 'Pilih kegiatan resmi terlebih dahulu.');
      return;
    }
    if (!selectedMember) {
      notify('error', 'Pilih nama guru dari direktori anggota.');
      return;
    }
    if (alreadySubmitted) {
      notify('error', 'Kehadiran untuk anggota dan kegiatan ini sudah tercatat.');
      return;
    }
    if (!hasSigned || !canvasRef.current) {
      notify('error', 'Mohon bubuhkan tanda tangan digital pada kotak yang tersedia.');
      return;
    }

    const signatureDataUrl = canvasRef.current.toDataURL('image/png');
    if (signatureDataUrl.length > 145000) {
      notify('error', 'Ukuran gambar tanda tangan terlalu besar; mohon bersihkan dan tanda tangani lebih ringkas.');
      return;
    }

    const displaySchool = selectedMember.isSchoolMissing
      ? 'Belum tersedia'
      : selectedMember.schoolName;

    setSubmitting(true);
    try {
      const submitFn =
        activeBackend === 'supabase'
          ? submitAttendanceWithSignatureInSupabase
          : submitAttendanceWithSignature;
      await submitFn({
        activityId: activeActivity.id,
        activityTitle: activeActivity.title,
        activityDate: activeActivity.eventDate || '',
        memberId: selectedMember.id,
        memberName: selectedMember.fullName,
        schoolId: selectedMember.schoolId,
        schoolName: displaySchool,
        status,
        notes: notes.trim(),
        signatureDataUrl,
        submitterUid: user.uid,
      });

      setAlreadySubmitted(true);
      setSubmittedConfirmation({
        activityTitle: activeActivity.title,
        memberName: selectedMember.fullName,
        schoolName: displaySchool,
        status,
        timeText: new Date().toLocaleString('id-ID'),
      });
      clearSignature();
      setNotes('');
      notify('success', `Kehadiran ${selectedMember.fullName} berhasil disimpan.`);
    } catch (err: unknown) {
      notify(
        'error',
        err instanceof Error ? err.message : 'Gagal menyimpan kehadiran. Pastikan kegiatan dan anggota tersinkron di basis data.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-[1360px] px-4 py-10 sm:px-5 sm:py-14 lg:px-10">
      <div className="glass-panel-cream rounded-[1.5rem] p-5 sm:p-6 md:p-8">
        <div className="max-w-3xl">
          <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-[#C66B4E]">
            Formulir Kehadiran Digital
          </p>
          <h1 className="fluid-page-title mt-2 font-serif font-semibold text-[#172B46]">
            Daftar Hadir Kegiatan Resmi MGMP
          </h1>
          <p className="mt-3 text-sm leading-7 text-[#5C6575]">
            Terhubung langsung dengan basis data kegiatan resmi yang diterbitkan pengurus dan
            direktori anggota MGMP Bahasa Indonesia SMA Kota Tangerang Selatan.
          </p>
        </div>
      </div>

      {publishedActivities.length === 0 ? (
        <div className="glass-panel-solid mt-10 rounded-[1.5rem] p-8 md:p-10">
          <div className="flex items-start gap-4">
            <div className="grid size-12 shrink-0 place-items-center rounded-2xl bg-[#EFE9D9] text-[#8C4A32]">
              <CalendarDays className="size-6" />
            </div>
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#C66B4E]">
                Status Kegiatan Resmi
              </p>
              <h2 className="mt-1 font-serif text-2xl text-[#172B46]">
                Belum tersedia kegiatan resmi untuk pengisian kehadiran.
              </h2>
              <p className="mt-2 max-w-2xl text-sm leading-7 text-[#5C6575]">
                Sesuai kebijakan keaslian data Rumah Aksara, daftar hadir tidak menampilkan kegiatan
                simulasi. Pengurus dapat membuat dan menerbitkan agenda kegiatan resmi terlebih
                dahulu melalui Panel Administrator.
              </p>
              <div className="mt-5 flex flex-wrap gap-3">
                <Link
                  to="/kegiatan"
                  className="inline-flex h-10 items-center gap-2 rounded-full border border-[#E5DEC9] px-5 text-xs font-semibold text-[#172B46] hover:border-[#C66B4E]"
                >
                  Lihat Halaman Kegiatan
                </Link>
                {isAdmin && (
                  <Link
                    to="/admin?tab=kegiatan"
                    className="inline-flex h-10 items-center gap-2 rounded-full bg-[#172B46] px-5 text-xs font-bold text-[#F8F5ED] hover:bg-[#C66B4E]"
                  >
                    Buat Kegiatan di Dashboard Pengurus
                  </Link>
                )}
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="mt-8 grid gap-6 sm:mt-10 sm:gap-8 lg:grid-cols-[1.15fr_.85fr]">
          <form
            onSubmit={handleSubmit}
            className="glass-panel-solid min-w-0 space-y-6 rounded-[1.5rem] p-5 sm:p-6 md:p-8"
          >
            {!user && (
              <div className="glass-subcard flex flex-col justify-between gap-4 rounded-2xl p-5 sm:flex-row sm:items-center">
                <div>
                  <p className="text-sm font-semibold text-[#172B46]">
                    Masuk untuk Mengirim Daftar Hadir
                  </p>
                  <p className="mt-1 text-xs text-[#5C6575]">
                    Autentikasi Google mencegah pengiriman ganda dan memverifikasi pengirim resmi.
                  </p>
                </div>
                <GoogleSignInButton onClick={loginWithGoogle} />
              </div>
            )}

            {/* Step 1: Select Published Activity */}
            <div>
              <label htmlFor="att-activity" className="block text-xs font-bold text-[#172B46]">
                1. Pilih Kegiatan Resmi *
              </label>
              <select
                id="att-activity"
                value={activityId}
                onChange={(e) => setActivityId(e.target.value)}
                className="glass-control mt-2 min-h-[44px] w-full min-w-0 rounded-xl px-3 text-sm text-[#172B46] outline-none focus:border-[#C66B4E]"
              >
                {publishedActivities.map((act) => (
                  <option key={act.id} value={act.id}>
                    {act.title} {act.eventDate ? `(${act.eventDate})` : ''}
                  </option>
                ))}
              </select>
            </div>

            {activeActivity && (
              <div className="glass-subcard rounded-2xl p-4 text-xs text-[#5C6575]">
                <p className="font-bold uppercase tracking-[0.14em] text-[#8C4A32]">
                  Rincian Kegiatan Terpilih
                </p>
                <p className="mt-1.5 font-serif text-base font-semibold text-[#172B46]">
                  {activeActivity.title}
                </p>
                <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1">
                  <span>Tanggal: {activeActivity.eventDate || 'Belum dicantumkan'}</span>
                  {activeActivity.eventTime && <span>Waktu: {activeActivity.eventTime}</span>}
                  {activeActivity.location && (
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="size-3.5 text-[#C66B4E]" />
                      {activeActivity.location}
                    </span>
                  )}
                  {activeActivity.picName && (
                    <span>Penanggung Jawab: {activeActivity.picName}</span>
                  )}
                </div>
              </div>
            )}

            {/* Step 2: Select Member */}
            <div className="space-y-3">
              <label htmlFor="att-member-search" className="block text-xs font-bold text-[#172B46]">
                2. Cari & Pilih Nama Guru dari Direktori Anggota *
              </label>
              <input
                id="att-member-search"
                type="text"
                value={memberSearch}
                onChange={(e) => setMemberSearch(e.target.value)}
                placeholder="Ketik nama guru atau asal sekolah untuk menyaring..."
                className="glass-control min-h-[44px] w-full rounded-xl px-3.5 text-base text-[#172B46] outline-none focus:border-[#C66B4E] sm:text-xs"
              />
              <select
                id="att-member"
                value={memberId}
                onChange={(e) => setMemberId(e.target.value)}
                className="glass-control min-h-[44px] w-full min-w-0 rounded-xl px-3 text-sm text-[#172B46] outline-none focus:border-[#C66B4E]"
              >
                <option value="">-- Pilih nama guru ({filteredMembers.length} tersedia) --</option>
                {filteredMembers.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.fullName} ({m.isSchoolMissing ? 'Sekolah belum tersedia' : m.schoolName})
                  </option>
                ))}
              </select>
            </div>

            {selectedMember && (
              <div className="glass-subcard grid gap-3 rounded-2xl p-4 text-xs sm:grid-cols-3">
                <div className="min-w-0">
                  <span className="text-[#8C96A3]">Nama Terpilih</span>
                  <p className="mt-1 break-words font-semibold text-[#172B46]">
                    {selectedMember.fullName}
                  </p>
                </div>
                <div className="min-w-0 sm:col-span-2">
                  <span className="text-[#8C96A3]">Asal Sekolah Otomatis</span>
                  <p className="mt-1 break-words font-semibold text-[#172B46]">
                    {selectedMember.isSchoolMissing ? 'Belum tersedia' : selectedMember.schoolName}
                  </p>
                </div>
              </div>
            )}

            {alreadySubmitted && (
              <div className="flex items-start gap-3 rounded-2xl border border-[#C66B4E]/50 bg-[#F1E8DE] p-4 text-xs text-[#8C4A32]">
                <ShieldAlert className="mt-0.5 size-4 shrink-0" />
                <div>
                  <p className="font-bold">Kehadiran Sudah Tercatat</p>
                  <p className="mt-1">
                    Sistem mendeteksi anggota ini telah mengirimkan daftar hadir untuk kegiatan
                    terpilih. Pengiriman ganda tidak diperbolehkan.
                  </p>
                </div>
              </div>
            )}

            {/* Step 3: Attendance Status */}
            <div>
              <label className="block text-xs font-bold text-[#172B46]">
                3. Status Kehadiran *
              </label>
              <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-5">
                {ATTENDANCE_STATUSES.map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setStatus(st)}
                    className={`min-h-[44px] rounded-xl border px-3 py-2 text-xs font-semibold transition-colors active:scale-[0.98] ${
                      status === st
                        ? 'border-[#172B46] bg-[#172B46] text-[#F8F5ED]'
                        : 'glass-control text-[#5C6575] hover:border-[#C66B4E]'
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label htmlFor="att-notes" className="block text-xs font-bold text-[#172B46]">
                Catatan Tambahan (Opsional)
              </label>
              <input
                id="att-notes"
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Keterangan izin/sakit atau catatan kehadiran..."
                className="glass-control mt-1.5 min-h-[44px] w-full rounded-xl px-3.5 text-base text-[#172B46] outline-none focus:border-[#C66B4E] sm:text-xs"
              />
            </div>

            {/* Step 4: Digital Signature Pad */}
            <div>
              <div className="flex items-center justify-between">
                <label className="inline-flex items-center gap-1.5 text-xs font-bold text-[#172B46]">
                  <PenTool className="size-3.5 text-[#C66B4E]" />
                  4. Tanda Tangan Digital *
                </label>
                <button
                  type="button"
                  onClick={clearSignature}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#8C4A32] hover:underline"
                >
                  <Eraser className="size-3.5" /> Hapus Goresan
                </button>
              </div>
              <div className="mt-2 overflow-hidden rounded-2xl border border-[#172B46]/30 bg-white">
                <canvas
                  ref={canvasRef}
                  width={640}
                  height={200}
                  onPointerDown={handlePointerDown}
                  onPointerMove={handlePointerMove}
                  onPointerUp={handlePointerUp}
                  onPointerCancel={handlePointerUp}
                  className="h-44 w-full cursor-crosshair touch-none bg-white"
                />
              </div>
              <p className="mt-1.5 text-[11px] text-[#8C96A3]">
                Goreskan tanda tangan menggunakan mouse, stylus, atau layar sentuh.
              </p>
            </div>

            <button
              type="submit"
              disabled={submitting || checkingDup || alreadySubmitted || !user}
              className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-[#C66B4E] text-sm font-bold text-white transition-colors hover:bg-[#8A3D24] disabled:opacity-50"
            >
              <Send className="size-4" />
              {submitting
                ? 'Menyimpan Kehadiran...'
                : alreadySubmitted
                ? 'Kehadiran Sudah Tercatat'
                : 'Kirim Daftar Hadir'}
            </button>
          </form>

          {/* Right Panel: Verification Rules & Latest Receipt */}
          <div className="space-y-6">
            <div className="glass-panel-navy rounded-[1.5rem] p-6 text-[#F8F5ED]">
              <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#E5C895]">
                Validasi Kehadiran Resmi
              </p>
              <h2 className="mt-2 font-serif text-2xl">
                Satu anggota, satu rekaman sah per kegiatan.
              </h2>
              <ul className="mt-4 space-y-2.5 text-xs leading-6 text-[#D9E2EC]">
                <li>1. Daftar guru diambil langsung dari direktori resmi 102 entri.</li>
                <li>2. Waktu pengiriman dicatat otomatis oleh server basis data.</li>
                <li>3. Tanda tangan digital disimpan terenkapsulasi untuk rekap pengurus.</li>
                <li>4. Pengiriman ganda dicegah otomatis di sisi aplikasi dan aturan basis data.</li>
              </ul>
            </div>

            {submittedConfirmation && (
              <div className="glass-panel rounded-[1.5rem] border-[#536B59]/40 p-6">
                <div className="flex items-center gap-2 text-[#2E4735]">
                  <CheckCircle2 className="size-5" />
                  <h3 className="font-serif text-xl">Bukti Pencatatan Kehadiran</h3>
                </div>
                <dl className="mt-4 divide-y divide-[#E5DEC9] text-xs">
                  <div className="flex justify-between gap-2 py-2">
                    <dt className="text-[#5C6575]">Kegiatan</dt>
                    <dd className="text-right font-semibold text-[#172B46]">
                      {submittedConfirmation.activityTitle}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2 py-2">
                    <dt className="text-[#5C6575]">Nama Guru</dt>
                    <dd className="text-right font-semibold text-[#172B46]">
                      {submittedConfirmation.memberName}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2 py-2">
                    <dt className="text-[#5C6575]">Asal Sekolah</dt>
                    <dd className="text-right text-[#172B46]">
                      {submittedConfirmation.schoolName}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2 py-2">
                    <dt className="text-[#5C6575]">Status</dt>
                    <dd className="text-right font-bold text-[#536B59]">
                      {submittedConfirmation.status}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2 py-2">
                    <dt className="text-[#5C6575]">Waktu Kirim</dt>
                    <dd className="text-right text-[#172B46]">
                      {submittedConfirmation.timeText}
                    </dd>
                  </div>
                </dl>
              </div>
            )}

            <div className="glass-panel rounded-[1.5rem] p-6 text-xs text-[#5C6575]">
              <div className="flex items-center gap-2 font-bold text-[#172B46]">
                <UserCheck className="size-4 text-[#C66B4E]" />
                Rekapitulasi Pengurus
              </div>
              <p className="mt-2 leading-6">
                Pengurus dapat melihat rekap kehadiran lengkap beserta tanda tangan digital,
                menyaring berdasarkan kegiatan/sekolah/tanggal, mencetak, serta mengekspor ke Excel
                dan PDF melalui{' '}
                <Link to="/admin" className="font-semibold text-[#C66B4E] underline">
                  Dashboard Administrator
                </Link>
                .
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
