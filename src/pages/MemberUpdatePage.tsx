import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import { AlertCircle, Camera, CheckCircle2, Clock3, Lock, RefreshCw, Send, Trash2, XCircle } from 'lucide-react';
import { usePortal } from '../context/PortalContext';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  deleteMemberPhoto,
  resubmitMembershipUpdateRequest,
  saveMemberPhoto,
  submitMembershipUpdateRequest,
} from '../lib/firestoreStore';
import {
  fetchMyMembershipUpdatesFromSupabase,
  resubmitMembershipUpdateInSupabase,
  submitMembershipUpdateInSupabase,
} from '../lib/supabaseStore';
import { getSupabaseClient } from '../lib/supabase';
import { uploadMemberPhotoToDrive } from '../lib/workspaceApi';
import { OFFICIAL_ORG_IDENTITY } from '../lib/officialSeedData';
import { GoogleSignInButton } from '../components/GoogleSignInButton';
import { MemberAvatar } from '../components/MemberAvatar';
import { PhotoCropModal } from '../components/PhotoCropModal';
import type { MembershipUpdateRecord } from '../types/portal';

const PHONE_RE = /^[0-9+\-\s()]{8,20}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function MemberUpdatePage() {
  const {
    user,
    isAdmin,
    activeBackend,
    members,
    schools,
    isUsingSeedFallback,
    driveAccessToken,
    workspaceConfig,
    loginWithGoogle,
    refreshPortalData,
    notify,
  } = usePortal();
  const [searchParams] = useSearchParams();

  const initialMemberId = searchParams.get('memberId') || '';
  const [selectedMemberId, setSelectedMemberId] = useState(initialMemberId);
  const [editingUpdateId, setEditingUpdateId] = useState<string | null>(null);
  const [fullName, setFullName] = useState('');
  const [schoolId, setSchoolId] = useState('');
  const [customSchoolName, setCustomSchoolName] = useState('');
  const [employmentStatus, setEmploymentStatus] = useState('PPPK');
  const [membershipStatus, setMembershipStatus] = useState('AKTIF');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [proposedPhotoDataUrl, setProposedPhotoDataUrl] = useState('');
  const [cropModalOpen, setCropModalOpen] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [mySubmissions, setMySubmissions] = useState<MembershipUpdateRecord[]>([]);

  useEffect(() => {
    const paramId = searchParams.get('memberId');
    if (paramId) {
      setSelectedMemberId(paramId);
      setEditingUpdateId(null);
    }
  }, [searchParams]);

  const selectedMember = useMemo(
    () => members.find((m) => m.id === selectedMemberId) ?? null,
    [members, selectedMemberId]
  );

  const canDirectEditPhoto = Boolean(
    user && selectedMember && (isAdmin || selectedMember.ownerUid === user.uid)
  );

  useEffect(() => {
    if (!selectedMember || editingUpdateId) return;
    setFullName(selectedMember.isEmailAsName ? '' : selectedMember.fullName);
    setSchoolId(selectedMember.schoolId);
    setCustomSchoolName(selectedMember.isSchoolMissing ? '' : selectedMember.schoolName);
    setEmploymentStatus(
      selectedMember.employmentStatus && selectedMember.employmentStatus !== 'Belum tersedia'
        ? selectedMember.employmentStatus
        : 'PPPK'
    );
    setMembershipStatus(
      selectedMember.membershipStatus && selectedMember.membershipStatus !== 'Belum diperbarui'
        ? selectedMember.membershipStatus
        : 'AKTIF'
    );
    setProposedPhotoDataUrl('');
  }, [selectedMember, editingUpdateId]);

  useEffect(() => {
    if (!user) {
      setMySubmissions([]);
      return;
    }
    if (activeBackend === 'supabase') {
      fetchMyMembershipUpdatesFromSupabase(user.uid)
        .then(setMySubmissions)
        .catch(() => setMySubmissions([]));
      return;
    }
    const q = query(
      collection(db, 'membership_updates'),
      where('submitterUid', '==', user.uid)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        setMySubmissions(
          snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<MembershipUpdateRecord, 'id'>),
          }))
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'membership_updates')
    );
    return () => unsub();
  }, [user, activeBackend]);

  const loadForResubmit = (sub: MembershipUpdateRecord) => {
    setEditingUpdateId(sub.id);
    setSelectedMemberId(sub.memberId);
    setFullName(sub.proposedFullName);
    setSchoolId(sub.proposedSchoolId || 'CUSTOM');
    setCustomSchoolName(sub.proposedSchoolName);
    setEmploymentStatus(sub.proposedEmploymentStatus || 'PPPK');
    setMembershipStatus(sub.proposedMembershipStatus || 'AKTIF');
    setPhone(sub.proposedPhone || '');
    setEmail(sub.proposedEmail || '');
    setProposedPhotoDataUrl(sub.proposedPhotoDataUrl || '');
    notify('info', 'Data pengajuan dimuat ulang untuk diperbaiki.');
  };

  const handlePhotoSave = async (result: { dataUrl: string; mimeType: string }) => {
    if (!selectedMember || !user) return;
    if (canDirectEditPhoto) {
      setPhotoBusy(true);
      try {
        if (activeBackend === 'supabase') {
          const supa = getSupabaseClient();
          if (supa) {
            await supa
              .from('anggota')
              .update({ foto_url: result.dataUrl })
              .eq('id', selectedMember.id);
            await refreshPortalData();
          }
          notify('success', `Foto profil ${selectedMember.fullName} berhasil disimpan.`);
          return;
        }
        await saveMemberPhoto({
          memberId: selectedMember.id,
          dataUrl: result.dataUrl,
          mimeType: result.mimeType,
          ownerUid: selectedMember.ownerUid || (isAdmin ? undefined : user.uid),
          updatedByUid: user.uid,
          updatedByLabel: isAdmin ? 'Pengurus MGMP' : selectedMember.fullName,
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
              memberId: selectedMember.id,
              memberName: selectedMember.fullName,
              dataUrl: result.dataUrl,
            });
            await saveMemberPhoto({
              memberId: selectedMember.id,
              dataUrl: result.dataUrl,
              mimeType: result.mimeType,
              driveFileId: uploaded.file.id,
              driveWebViewLink: uploaded.file.webViewLink || '',
              ownerUid: selectedMember.ownerUid || (isAdmin ? undefined : user.uid),
              updatedByUid: user.uid,
              updatedByLabel: 'Pengurus MGMP',
              alsoUpdateMemberDoc: true,
            });
          } catch {
            // Keep Firestore photo active even if optional Drive sync fails
          }
        }
        notify('success', `Foto profil ${selectedMember.fullName} berhasil disimpan.`);
      } finally {
        setPhotoBusy(false);
      }
    } else {
      setProposedPhotoDataUrl(result.dataUrl);
      notify('info', 'Foto profil siap dilampirkan bersama pengajuan pemutakhiran data.');
    }
  };

  const handleDirectDeletePhoto = async () => {
    if (!selectedMember || !canDirectEditPhoto) return;
    setPhotoBusy(true);
    try {
      await deleteMemberPhoto({
        memberId: selectedMember.id,
        alsoClearMemberDriveMeta: isAdmin,
      });
      notify('info', 'Foto profil dihapus. Avatar ilustrasi otomatis aktif.');
    } catch (err: unknown) {
      notify('error', err instanceof Error ? err.message : 'Gagal menghapus foto profil.');
    } finally {
      setPhotoBusy(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      notify('error', 'Silakan masuk dengan akun Google Anda untuk mengirim pemutakhiran data.');
      return;
    }
    if (!selectedMember) {
      notify('error', 'Pilih nama anggota dari daftar terlebih dahulu.');
      return;
    }
    if (!fullName.trim()) {
      notify('error', 'Nama lengkap tidak boleh kosong.');
      return;
    }
    if (email.trim() && !EMAIL_RE.test(email.trim())) {
      notify('error', 'Format alamat email tidak valid.');
      return;
    }
    if (phone.trim() && !PHONE_RE.test(phone.trim())) {
      notify('error', 'Nomor telepon harus berupa 8–20 digit/karakter yang sah.');
      return;
    }

    const pickedSchool = schools.find((s) => s.id === schoolId);
    const resolvedSchoolName =
      schoolId === 'CUSTOM'
        ? customSchoolName.trim() || 'Belum tersedia'
        : pickedSchool
        ? pickedSchool.isUnidentified
          ? 'Belum tersedia'
          : pickedSchool.schoolName
        : selectedMember.schoolName;

    setSubmitting(true);
    try {
      if (editingUpdateId) {
        if (activeBackend === 'supabase') {
          await resubmitMembershipUpdateInSupabase({
            updateId: editingUpdateId,
            proposedFullName: fullName.trim(),
            proposedSchoolId: schoolId === 'CUSTOM' ? '' : schoolId,
            proposedSchoolName: resolvedSchoolName,
            proposedEmploymentStatus: employmentStatus,
            proposedMembershipStatus: membershipStatus,
            proposedPhone: phone.trim(),
            proposedEmail: email.trim(),
            ...(proposedPhotoDataUrl ? { proposedPhotoDataUrl } : {}),
          });
          setMySubmissions(await fetchMyMembershipUpdatesFromSupabase(user.uid));
        } else {
          await resubmitMembershipUpdateRequest({
            updateId: editingUpdateId,
            proposedFullName: fullName.trim(),
            proposedSchoolId: schoolId === 'CUSTOM' ? '' : schoolId,
            proposedSchoolName: resolvedSchoolName,
            proposedEmploymentStatus: employmentStatus,
            proposedMembershipStatus: membershipStatus,
            proposedPhone: phone.trim(),
            proposedEmail: email.trim(),
            ...(proposedPhotoDataUrl ? { proposedPhotoDataUrl } : {}),
          });
        }
        setEditingUpdateId(null);
        notify('success', 'Perbaikan pengajuan dikirim ulang dengan status "Menunggu verifikasi".');
      } else {
        if (activeBackend === 'supabase') {
          await submitMembershipUpdateInSupabase({
            submitterUid: user.uid,
            memberId: selectedMember.id,
            memberName: selectedMember.fullName,
            proposedFullName: fullName.trim(),
            proposedSchoolId: schoolId === 'CUSTOM' ? '' : schoolId,
            proposedSchoolName: resolvedSchoolName,
            proposedPosition: selectedMember.positionName,
            proposedDivisionName: selectedMember.divisionName || '',
            proposedOrganizationStatus: selectedMember.organizationStatus || 'Anggota MGMP',
            proposedEmploymentStatus: employmentStatus,
            proposedMembershipStatus: membershipStatus,
            proposedPhone: phone.trim(),
            proposedEmail: email.trim(),
            ...(proposedPhotoDataUrl ? { proposedPhotoDataUrl } : {}),
          });
          setMySubmissions(await fetchMyMembershipUpdatesFromSupabase(user.uid));
        } else {
          await submitMembershipUpdateRequest({
            submitterUid: user.uid,
            memberId: selectedMember.id,
            memberName: selectedMember.fullName,
            proposedFullName: fullName.trim(),
            proposedSchoolId: schoolId === 'CUSTOM' ? '' : schoolId,
            proposedSchoolName: resolvedSchoolName,
            proposedPosition: selectedMember.positionName,
            proposedDivisionName: selectedMember.divisionName || '',
            proposedOrganizationStatus: selectedMember.organizationStatus || 'Anggota MGMP',
            proposedEmploymentStatus: employmentStatus,
            proposedMembershipStatus: membershipStatus,
            proposedPhone: phone.trim(),
            proposedEmail: email.trim(),
            ...(proposedPhotoDataUrl ? { proposedPhotoDataUrl } : {}),
          });
        }
        notify(
          'success',
          'Pengajuan pemutakhiran data terkirim dengan status "Menunggu verifikasi" pengurus.'
        );
      }
      setPhone('');
      setEmail('');
      setProposedPhotoDataUrl('');
    } catch (err: unknown) {
      notify(
        'error',
        err instanceof Error
          ? err.message
          : 'Gagal mengirim pengajuan. Pastikan data anggota telah terinisialisasi di basis data.'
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
            Pemutakhiran Data Anggota
          </p>
          <h1 className="fluid-page-title mt-2 font-serif font-semibold text-[#172B46]">
            Formulir Pemutakhiran Data Mandiri
          </h1>
          <p className="mt-3 text-sm leading-7 text-[#5C6575]">
            Pilih data Anda dari direktori organisasi, periksa data tercatat, lalu kirim pembaruan.
            Perubahan tidak langsung mengubah data resmi sebelum disetujui pengurus.
          </p>
        </div>
      </div>

      {isUsingSeedFallback && (
        <div className="glass-panel-cream mt-6 rounded-2xl border-[#C6A46A]/50 p-4 text-xs leading-6 text-[#172B46]">
          <strong>Catatan Sinkronisasi:</strong> Basis data awal sedang menampilkan daftar 102
          anggota resmi. Pengiriman pengajuan ke Firestore memerlukan penyinkronan awal oleh
          pengurus melalui Dashboard Administrator.
        </div>
      )}

      <div className="mt-8 grid gap-6 sm:mt-10 sm:gap-8 lg:grid-cols-[1.15fr_.85fr]">
        {/* Form Card */}
        <form
          onSubmit={handleSubmit}
          className="glass-panel-solid min-w-0 space-y-5 rounded-[1.5rem] p-5 sm:p-6 md:p-8"
        >
          {!user && (
            <div className="glass-subcard flex flex-col justify-between gap-4 rounded-2xl p-5 sm:flex-row sm:items-center">
              <div>
                <p className="text-sm font-semibold text-[#172B46]">
                  Masuk untuk Mengirim Pemutakhiran
                </p>
                <p className="mt-1 text-xs text-[#5C6575]">
                  Verifikasi akun Google diperlukan agar status pengajuan dapat dilacak.
                </p>
              </div>
              <GoogleSignInButton onClick={loginWithGoogle} />
            </div>
          )}

          {editingUpdateId && (
            <div className="glass-subcard flex flex-wrap items-center justify-between gap-3 rounded-xl border-[#C6A46A] p-3 text-xs text-[#172B46]">
              <span>
                Anda sedang memperbaiki pengajuan yang berstatus <strong>Perlu perbaikan</strong>.
              </span>
              <button
                type="button"
                onClick={() => setEditingUpdateId(null)}
                className="min-h-[36px] font-bold text-[#8C4A32] hover:underline"
              >
                Batal Edit
              </button>
            </div>
          )}

          <div>
            <label htmlFor="select-member" className="block text-xs font-bold text-[#172B46]">
              1. Pilih Data Anggota Tercatat
            </label>
            <select
              id="select-member"
              value={selectedMemberId}
              disabled={Boolean(editingUpdateId)}
              onChange={(e) => setSelectedMemberId(e.target.value)}
              className="glass-control mt-2 min-h-[44px] w-full min-w-0 rounded-xl px-3 text-sm text-[#172B46] outline-none focus:border-[#C66B4E] disabled:opacity-60"
            >
              <option value="">-- Pilih nama anggota dari basis data --</option>
              {members.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.fullName} ({m.isSchoolMissing ? 'Sekolah belum tersedia' : m.schoolName})
                </option>
              ))}
            </select>
          </div>

          {selectedMember && (
            <div className="space-y-4">
              <div className="glass-subcard rounded-2xl p-4 text-xs text-[#5C6575]">
                <p className="font-bold uppercase tracking-[0.12em] text-[#8C4A32]">
                  Data Sumber Tersimpan Saat Ini
                </p>
                <p className="mt-2 text-[#172B46]">
                  Nama Sumber: <strong>{selectedMember.sourceName}</strong> · Sekolah Sumber:{' '}
                  <strong>{selectedMember.sourceSchool}</strong>
                </p>
                <p className="mt-1">
                  Jabatan Organisasi: <strong>{selectedMember.positionName}</strong>
                  {selectedMember.divisionName ? (
                    <>
                      {' '}
                      · Bidang: <strong>{selectedMember.divisionName}</strong>
                    </>
                  ) : null}
                </p>
                <p className="mt-1">
                  Status Keanggotaan:{' '}
                  <strong>{selectedMember.organizationStatus || 'Anggota MGMP'}</strong> · Status
                  Verifikasi: <strong>{selectedMember.verificationStatus}</strong>
                </p>
              </div>

              {/* Member Profile Photo Panel */}
              <div className="glass-subcard flex flex-col justify-between gap-4 rounded-2xl p-4 sm:flex-row sm:items-center">
                <div className="flex items-center gap-3.5">
                  <MemberAvatar
                    memberId={selectedMember.id}
                    fullName={selectedMember.fullName}
                    photoUrl={proposedPhotoDataUrl || selectedMember.photoUrl}
                    size="xl"
                  />
                  <div className="min-w-0 text-xs">
                    <p className="font-bold uppercase tracking-[0.12em] text-[#172B46]">
                      Foto Profil Anggota
                    </p>
                    <p className="mt-1 text-[11px] leading-5 text-[#5C6575]">
                      {canDirectEditPhoto
                        ? 'Anda terverifikasi sebagai pemilik profil ini dan dapat langsung mengunggah/mengganti foto (JPG, PNG, WEBP, maks. 5 MB).'
                        : 'Ajuan foto akan aktif setelah disetujui pengurus (anggota hanya dapat mengubah langsung foto profil milik akunnya sendiri).'}
                    </p>
                    {proposedPhotoDataUrl && !canDirectEditPhoto && (
                      <p className="mt-1 font-semibold text-[#536B59]">
                        Foto usulan siap dikirim bersama formulir ini.
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  {canDirectEditPhoto ? (
                    <>
                      <button
                        type="button"
                        disabled={photoBusy}
                        onClick={() => setCropModalOpen(true)}
                        className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#172B46] px-4 text-xs font-bold text-[#F8F5ED] hover:bg-[#C66B4E] disabled:opacity-50"
                      >
                        <Camera className="size-3.5" />
                        {selectedMember.photoUrl ? 'Ganti Foto' : 'Upload Foto'}
                      </button>
                      {selectedMember.photoUrl && (
                        <button
                          type="button"
                          disabled={photoBusy}
                          onClick={handleDirectDeletePhoto}
                          className="inline-flex h-9 items-center gap-1 rounded-full border border-[#C66B4E]/40 px-3.5 text-xs font-semibold text-[#8C4A32] hover:bg-[#C66B4E]/10 disabled:opacity-50"
                        >
                          <Trash2 className="size-3.5" /> Hapus Foto
                        </button>
                      )}
                    </>
                  ) : user ? (
                    <>
                      <button
                        type="button"
                        onClick={() => setCropModalOpen(true)}
                        className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#172B46] px-4 text-xs font-bold text-[#F8F5ED] hover:bg-[#C66B4E]"
                      >
                        <Camera className="size-3.5" />
                        {proposedPhotoDataUrl ? 'Ganti Foto Usulan' : 'Pilih Foto Usulan'}
                      </button>
                      {proposedPhotoDataUrl && (
                        <button
                          type="button"
                          onClick={() => setProposedPhotoDataUrl('')}
                          className="inline-flex h-9 items-center gap-1 rounded-full border border-[#C66B4E]/40 px-3.5 text-xs font-semibold text-[#8C4A32]"
                        >
                          Batalkan Foto
                        </button>
                      )}
                    </>
                  ) : (
                    <span className="text-[11px] font-medium text-[#8C4A32]">
                      Masuk dengan Google di atas untuk mengunggah foto.
                    </span>
                  )}
                </div>
              </div>
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label htmlFor="upd-fullname" className="block text-xs font-bold text-[#172B46]">
                2. Nama Lengkap &amp; Gelar Akademik *
              </label>
              <input
                id="upd-fullname"
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Contoh: Nurul Assokhowati, M.Pd."
                className="glass-control mt-2 h-11 w-full rounded-xl px-3.5 text-sm text-[#172B46] outline-none focus:border-[#C66B4E]"
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="upd-school" className="block text-xs font-bold text-[#172B46]">
                3. Asal Sekolah
              </label>
              <select
                id="upd-school"
                value={schoolId}
                onChange={(e) => setSchoolId(e.target.value)}
                className="glass-control mt-2 h-11 w-full rounded-xl px-3 text-sm text-[#172B46] outline-none focus:border-[#C66B4E]"
              >
                <option value="">-- Pilih sekolah dari daftar --</option>
                {schools.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.isUnidentified ? 'Belum tersedia' : s.schoolName}
                  </option>
                ))}
                <option value="CUSTOM">Sekolah lain (ajukan peninjauan pengurus)</option>
              </select>
              {schoolId === 'CUSTOM' && (
                <input
                  type="text"
                  value={customSchoolName}
                  onChange={(e) => setCustomSchoolName(e.target.value)}
                  placeholder="Tuliskan nama SMA resmi untuk diverifikasi pengurus..."
                  className="glass-control mt-2 h-11 w-full rounded-xl px-3.5 text-sm text-[#172B46] outline-none focus:border-[#C66B4E]"
                />
              )}
            </div>

            <div>
              <label className="flex items-center gap-1.5 text-xs font-bold text-[#172B46]">
                4. Jabatan &amp; Status Keanggotaan <Lock className="size-3 text-[#8C96A3]" />
              </label>
              <input
                type="text"
                readOnly
                value={
                  selectedMember
                    ? `${selectedMember.positionName}${
                        selectedMember.divisionName ? ` (${selectedMember.divisionName})` : ''
                      } · ${selectedMember.organizationStatus || 'Anggota MGMP'}`
                    : 'Mengikuti data terverifikasi'
                }
                className="glass-subcard mt-2 h-11 w-full rounded-xl px-3.5 text-sm text-[#5C6575]"
              />
              <p className="mt-1 text-[11px] text-[#8C96A3]">
                Perubahan jabatan organisasi &amp; keanggotaan hanya dilakukan oleh pengurus
                terotorisasi.
              </p>
            </div>

            <div>
              <label htmlFor="upd-emp" className="block text-xs font-bold text-[#172B46]">
                5. Status Kepegawaian
              </label>
              <select
                id="upd-emp"
                value={employmentStatus}
                onChange={(e) => setEmploymentStatus(e.target.value)}
                className="glass-control mt-2 h-11 w-full rounded-xl px-3 text-sm text-[#172B46] outline-none focus:border-[#C66B4E]"
              >
                <option value="PNS">PNS</option>
                <option value="PPPK">PPPK</option>
                <option value="GTY / Honorer">GTY / Honorer</option>
                <option value="Belum tersedia">Belum diketahui</option>
              </select>
            </div>

            <div>
              <label htmlFor="upd-active" className="block text-xs font-bold text-[#172B46]">
                6. Status Keaktifan
              </label>
              <select
                id="upd-active"
                value={membershipStatus}
                onChange={(e) => setMembershipStatus(e.target.value)}
                className="glass-control mt-2 h-11 w-full rounded-xl px-3 text-sm text-[#172B46] outline-none focus:border-[#C66B4E]"
              >
                <option value="AKTIF">AKTIF</option>
                <option value="TIDAK AKTIF">TIDAK AKTIF</option>
                <option value="CUTI / TUGAS BELAJAR">CUTI / TUGAS BELAJAR</option>
              </select>
            </div>

            <div>
              <label htmlFor="upd-phone" className="block text-xs font-bold text-[#172B46]">
                7. Nomor Telepon / WhatsApp (Opsional)
              </label>
              <input
                id="upd-phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="0812xxxxxxxx"
                className="glass-control mt-2 h-11 w-full rounded-xl px-3.5 text-sm text-[#172B46] outline-none focus:border-[#C66B4E]"
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="upd-email" className="block text-xs font-bold text-[#172B46]">
                8. Alamat Email (Opsional)
              </label>
              <input
                id="upd-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nama@sekolah.sch.id"
                className="glass-control mt-2 h-11 w-full rounded-xl px-3.5 text-sm text-[#172B46] outline-none focus:border-[#C66B4E]"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting || !user || isUsingSeedFallback}
            className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-[#C66B4E] text-sm font-bold text-white transition-colors hover:bg-[#8A3D24] disabled:opacity-50"
          >
            <Send className="size-4" />
            {submitting
              ? 'Mengirim Pengajuan...'
              : editingUpdateId
              ? 'Kirim Ulang Perbaikan Data'
              : 'Kirim Pengajuan Pemutakhiran'}
          </button>
        </form>

        {/* Right Side: Workflow & Submission Status */}
        <div className="space-y-6">
          <div className="glass-panel-navy rounded-[1.5rem] p-6 text-[#F8F5ED]">
            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#E5C895]">
              Alur Verifikasi Data
            </p>
            <h2 className="mt-2 font-serif text-2xl">Jejak sumber asli tetap terjaga.</h2>
            <ul className="mt-4 space-y-3 text-xs leading-6 text-[#D9E2EC]">
              <li>1. Anggota memilih data dirinya dan mengajukan pembaruan.</li>
              <li>2. Sistem mencatat pengajuan dengan status &ldquo;Menunggu verifikasi&rdquo;.</li>
              <li>3. Pengurus meninjau dan menyetujui/menolak melalui Dashboard Administrator.</li>
              <li>4. Data sumber asli tetap tersimpan terpisah dari data hasil verifikasi.</li>
            </ul>
          </div>

          <div className="glass-panel rounded-[1.5rem] p-6">
            <h3 className="font-serif text-xl text-[#172B46]">Riwayat Pengajuan Anda</h3>
            {!user ? (
              <p className="mt-3 text-xs text-[#5C6575]">
                Masuk dengan akun Google untuk melihat status pengajuan Anda.
              </p>
            ) : mySubmissions.length === 0 ? (
              <p className="mt-3 text-xs text-[#5C6575]">
                Belum ada pengajuan pemutakhiran yang dikirim dari akun ini.
              </p>
            ) : (
              <div className="mt-4 space-y-3">
                {mySubmissions.map((sub) => (
                  <div
                    key={sub.id}
                    className="glass-subcard rounded-xl p-4 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <strong className="text-[#172B46]">{sub.proposedFullName}</strong>
                      <span
                        className={`inline-flex items-center gap-1 font-semibold ${
                          sub.verificationStatus === 'Disetujui'
                            ? 'text-[#2E4735]'
                            : sub.verificationStatus === 'Ditolak'
                            ? 'text-[#8C4A32]'
                            : 'text-[#C66B4E]'
                        }`}
                      >
                        {sub.verificationStatus === 'Disetujui' ? (
                          <CheckCircle2 className="size-3.5" />
                        ) : sub.verificationStatus === 'Ditolak' ? (
                          <XCircle className="size-3.5" />
                        ) : sub.verificationStatus === 'Perlu perbaikan' ? (
                          <AlertCircle className="size-3.5" />
                        ) : (
                          <Clock3 className="size-3.5" />
                        )}
                        {sub.verificationStatus}
                      </span>
                    </div>
                    <p className="mt-1 text-[#5C6575]">
                      {sub.proposedSchoolName} · {sub.proposedEmploymentStatus} ·{' '}
                      {sub.proposedMembershipStatus}
                    </p>
                    {sub.notes && (
                      <p className="mt-2 rounded bg-white p-2 text-[#8C4A32]">
                        Catatan Pengurus: {sub.notes}
                      </p>
                    )}
                    {sub.verificationStatus === 'Perlu perbaikan' && (
                      <button
                        type="button"
                        onClick={() => loadForResubmit(sub)}
                        className="mt-2.5 inline-flex items-center gap-1.5 rounded-full bg-[#172B46] px-3 py-1 text-[11px] font-semibold text-white hover:bg-[#C66B4E]"
                      >
                        <RefreshCw className="size-3" /> Perbaiki &amp; Kirim Ulang
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      <PhotoCropModal
        open={cropModalOpen && Boolean(selectedMember)}
        memberName={selectedMember?.fullName || ''}
        onClose={() => setCropModalOpen(false)}
        onSave={handlePhotoSave}
      />
    </div>
  );
}
