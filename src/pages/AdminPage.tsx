import React, { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertTriangle,
  Building2,
  CalendarDays,
  Camera,
  Check,
  ClipboardCheck,
  ClipboardList,
  Cloud,
  Database,
  Download,
  Eye,
  FileCheck2,
  FileSpreadsheet,
  FileText,
  FolderOpen,
  HardDrive,
  History,
  KeyRound,
  LayoutDashboard,
  Lock,
  LogOut,
  Newspaper,
  Pencil,
  Plus,
  Printer,
  RefreshCw,
  Search,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Target,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import { usePortal } from '../context/PortalContext';
import { GoogleSignInButton } from '../components/GoogleSignInButton';
import { DrivePickerModal } from '../components/DrivePickerModal';
import { WorkspaceAdminTab } from '../components/WorkspaceAdminTab';
import { MemberAvatar } from '../components/MemberAvatar';
import { PhotoCropModal } from '../components/PhotoCropModal';
import { handlePortalDocumentDownload } from '../lib/documentActions';
import { getSupabaseClient } from '../lib/supabase';
import {
  deleteAttendanceInSupabase,
  deleteContentInSupabase,
  deleteDocumentInSupabase,
  deleteMemberInSupabase,
  deleteServerDriveDocument,
  downloadFullPortalBackupJson,
  fetchServerDriveStatus,
  reviewMembershipUpdateInSupabase,
  saveContentInSupabase,
  saveDocumentInSupabase,
  saveMemberInSupabase,
  savePortalSettingsInSupabase,
  startServerDriveOAuthPopup,
  updateSchoolInSupabase,
  updateServerDriveDocument,
  uploadDocumentViaServerDrive,
} from '../lib/supabaseStore';
import { uploadMemberPhotoToDrive } from '../lib/workspaceApi';
import {
  exportAttendanceToExcel,
  exportMembersToCsv,
  generateAttendanceRecapPdfBlob,
  parseMembersExcelBuffer,
  type AttendanceExportRow,
  type ParsedExcelMemberRow,
} from '../lib/documentExport';
import { downloadDriveFileAsBuffer, type DriveFileItem } from '../lib/driveApi';
import {
  DIVISION_OPTIONS,
  OFFICIAL_ORG_IDENTITY,
  OFFICIAL_PDF_VALIDATION_REPORT,
  OFFICIAL_SK_2026_2029,
  ORG_STATUS_OPTIONS,
  POSITION_OPTIONS,
  resolveSecretariatAddress,
} from '../lib/officialSeedData';
import {
  deleteAttendanceByAdmin,
  deleteDocumentRecord,
  deleteMemberByAdmin,
  deleteMemberPhoto,
  deleteOrganizationContent,
  deriveDivisionFromPosition,
  importExcelMembersBatch,
  reviewMembershipUpdate,
  saveDocumentRecord,
  saveMemberByAdmin,
  saveMemberPhoto,
  saveOrganizationContent,
  savePortalSettings,
  syncOfficialPdfRosterToFirestore,
  updateSchoolByAdmin,
} from '../lib/firestoreStore';
import type {
  AttendanceRecord,
  DocumentItem,
  MemberPublic,
  OrganizationContentItem,
  SchoolRecord,
  ServerDriveStatus,
} from '../types/portal';

type AdminTab =
  | 'ringkasan'
  | 'verifikasi'
  | 'anggota'
  | 'sekolah'
  | 'struktur'
  | 'pemutakhiran'
  | 'kegiatan'
  | 'kehadiran'
  | 'formulir'
  | 'program'
  | 'berita'
  | 'dokumen'
  | 'pengaturan'
  | 'workspace'
  | 'aktivitas';

const ADMIN_TABS: Array<{ key: AdminTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { key: 'ringkasan', label: 'Ringkasan & Audit PDF', icon: LayoutDashboard },
  { key: 'verifikasi', label: 'Verifikasi & Anomali', icon: ShieldAlert },
  { key: 'anggota', label: 'Anggota & Impor Excel', icon: Users },
  { key: 'sekolah', label: 'Manajemen Sekolah', icon: Building2 },
  { key: 'struktur', label: 'Struktur Pengurus', icon: ShieldCheck },
  { key: 'pemutakhiran', label: 'Riwayat Pemutakhiran', icon: ClipboardList },
  { key: 'kegiatan', label: 'Kelola Kegiatan', icon: CalendarDays },
  { key: 'kehadiran', label: 'Rekap Kehadiran', icon: ClipboardCheck },
  { key: 'formulir', label: 'Arsip Formulir', icon: FileCheck2 },
  { key: 'program', label: 'Program Kerja', icon: Target },
  { key: 'berita', label: 'Berita, Galeri & Profil', icon: Newspaper },
  { key: 'dokumen', label: 'Pusat Dokumen', icon: FileText },
  { key: 'pengaturan', label: 'Pengaturan Website', icon: Settings },
  { key: 'workspace', label: 'Drive & Sheets', icon: Cloud },
  { key: 'aktivitas', label: 'Log Aktivitas', icon: History },
];

type DeleteModalTarget =
  | { kind: 'member'; item: MemberPublic }
  | { kind: 'content'; item: OrganizationContentItem }
  | { kind: 'document'; item: DocumentItem }
  | { kind: 'attendance'; item: AttendanceRecord };

function formatTimestamp(ts: unknown): string {
  if (!ts) return '-';
  if (typeof ts === 'object' && ts !== null && 'toDate' in ts && typeof (ts as { toDate: () => Date }).toDate === 'function') {
    return (ts as { toDate: () => Date }).toDate().toLocaleString('id-ID');
  }
  if (ts instanceof Date) return ts.toLocaleString('id-ID');
  return String(ts);
}

export function AdminPage() {
  const {
    user,
    authReady,
    isAdmin,
    activeBackend,
    driveAccessToken,
    workspaceConfig,
    members,
    memberPhotos,
    schools,
    bidangList,
    jabatanList,
    documents,
    internalDocuments,
    portalSettings,
    privateMembers,
    membershipUpdates,
    confirmationForms,
    allContentItems,
    attendances,
    attendanceSignatures,
    activityLogs,
    userRoles,
    pendingSyncCount,
    refreshPortalData,
    loginWithGoogle,
    logout,
    notify,
  } = usePortal();

  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = (searchParams.get('tab') as AdminTab) || 'ringkasan';
  const [tab, setTab] = useState<AdminTab>(
    ADMIN_TABS.some((t) => t.key === initialTab) ? initialTab : 'ringkasan'
  );

  useEffect(() => {
    const paramTab = searchParams.get('tab') as AdminTab | null;
    if (paramTab && ADMIN_TABS.some((t) => t.key === paramTab)) {
      setTab(paramTab);
    }
  }, [searchParams]);

  const selectTab = (next: AdminTab) => {
    setTab(next);
    setSearchParams({ tab: next }, { replace: true });
  };

  const [drivePickerOpen, setDrivePickerOpen] = useState(false);
  const [syncingRoster, setSyncingRoster] = useState(false);

  // Excel import preview state
  const [excelPreview, setExcelPreview] = useState<{
    filename: string;
    sheetName: string;
    rows: ParsedExcelMemberRow[];
    stats: {
      totalRows: number;
      emailAsNameCount: number;
      missingSchoolCount: number;
      potentialDuplicateCount: number;
    };
  } | null>(null);
  const [importingExcel, setImportingExcel] = useState(false);

  // Member add/edit & delete confirm
  const [memberSearch, setMemberSearch] = useState('');
  const [verifySearch, setVerifySearch] = useState('');
  const [editingMember, setEditingMember] = useState<MemberPublic | null>(null);
  const [memberFormOpen, setMemberFormOpen] = useState(false);
  const [adminPhotoCropOpen, setAdminPhotoCropOpen] = useState(false);
  const [adminPhotoSaving, setAdminPhotoSaving] = useState(false);
  const [memberForm, setMemberForm] = useState({
    sourceNumber: 1,
    fullName: '',
    schoolName: '',
    positionName: 'Anggota MGMP',
    divisionName: '',
    organizationStatus: 'Anggota MGMP',
    employmentStatus: 'PPPK',
    membershipStatus: 'AKTIF',
    verificationStatus: 'Disetujui' as MemberPublic['verificationStatus'],
    phone: '',
    email: '',
    notes: '',
  });
  const [deleteTarget, setDeleteTarget] = useState<DeleteModalTarget | null>(null);

  // School editor
  const [schoolSearch, setSchoolSearch] = useState('');
  const [editingSchool, setEditingSchool] = useState<SchoolRecord | null>(null);
  const [schoolForm, setSchoolForm] = useState({
    schoolName: '',
    district: '',
    verificationStatus: 'Disetujui',
    isUnidentified: false,
  });

  // Membership updates filter
  const [updateStatusFilter, setUpdateStatusFilter] = useState<string>('Semua');
  const [reviewNotes, setReviewNotes] = useState<Record<string, string>>({});

  // Dedicated Kegiatan form
  const [editingActivity, setEditingActivity] = useState<OrganizationContentItem | null>(null);
  const [activityForm, setActivityForm] = useState({
    title: '',
    content: '',
    category: 'Pertemuan MGMP',
    eventDate: '',
    eventTime: '',
    location: '',
    picName: '',
    imageUrl: '',
    statusLabel: 'Terjadwal',
    publicationStatus: 'published' as 'draft' | 'published',
  });

  // Dedicated Program Kerja form
  const [editingProgram, setEditingProgram] = useState<OrganizationContentItem | null>(null);
  const [programForm, setProgramForm] = useState({
    title: '',
    goalText: '',
    content: '',
    eventDate: '',
    picName: '',
    attachmentUrl: '',
    statusLabel: 'Terjadwal',
    publicationStatus: 'published' as 'draft' | 'published',
  });

  // Berita / Dokumentasi / Profil CMS form
  const [editingNews, setEditingNews] = useState<OrganizationContentItem | null>(null);
  const [newsForm, setNewsForm] = useState({
    contentType: 'berita' as 'berita' | 'dokumentasi' | 'profil',
    title: '',
    content: '',
    category: 'Pengumuman',
    eventDate: '',
    author: 'Pengurus MGMP',
    imageUrl: '',
    publicationStatus: 'published' as 'draft' | 'published',
  });

  // Attendance recap filters & signature preview modal
  const [attSearch, setAttSearch] = useState('');
  const [attActivityFilter, setAttActivityFilter] = useState('Semua');
  const [attSchoolFilter, setAttSchoolFilter] = useState('Semua');
  const [attStatusFilter, setAttStatusFilter] = useState('Semua');
  const [attDateFilter, setAttDateFilter] = useState('');
  const [previewSig, setPreviewSig] = useState<{
    memberName: string;
    activityTitle: string;
    schoolName: string;
    dataUrl: string;
  } | null>(null);

  // Server Google Drive OAuth & Document Vault state
  const [serverDriveStatus, setServerDriveStatus] = useState<ServerDriveStatus | null>(null);
  const [loadingDriveStatus, setLoadingDriveStatus] = useState(false);
  const [connectingServerDrive, setConnectingServerDrive] = useState(false);

  // Document adder
  const [docUploadMode, setDocUploadMode] = useState<'drive' | 'url'>('url');
  const [docVisibility, setDocVisibility] = useState<'publik' | 'internal'>('publik');
  const [docLocalFile, setDocLocalFile] = useState<File | null>(null);
  const [uploadingDriveDoc, setUploadingDriveDoc] = useState(false);
  const [busyToggleDocId, setBusyToggleDocId] = useState<string | null>(null);
  const [docForm, setDocForm] = useState({
    documentName: '',
    category: 'Formulir' as DocumentItem['category'],
    description: '',
    storageUrl: '',
    fileType: 'PDF',
    fileSize: 'Resmi',
  });

  const loadServerDriveStatus = async () => {
    setLoadingDriveStatus(true);
    try {
      const status = await fetchServerDriveStatus();
      setServerDriveStatus(status);
      if (status.driveConnected) {
        setDocUploadMode('drive');
      }
    } catch {
      // Server Drive optional until env vars configured
    } finally {
      setLoadingDriveStatus(false);
    }
  };

  useEffect(() => {
    if (authReady && user && isAdmin) {
      void loadServerDriveStatus();
    }
  }, [authReady, user, isAdmin]);

  // Portal settings form
  const [settingsForm, setSettingsForm] = useState({
    portalTitle: OFFICIAL_ORG_IDENTITY.portalName,
    organizationName: OFFICIAL_ORG_IDENTITY.organizationFull,
    secretariatAddress: OFFICIAL_ORG_IDENTITY.secretariatAddress,
    chairpersonName: OFFICIAL_ORG_IDENTITY.defaultChairName,
    secretaryName: OFFICIAL_ORG_IDENTITY.defaultSecretaryName,
    treasurerName: OFFICIAL_ORG_IDENTITY.defaultTreasurerName,
    announcementBanner: '',
  });

  useEffect(() => {
    if (!portalSettings) return;
    setSettingsForm({
      portalTitle: portalSettings.portalTitle || OFFICIAL_ORG_IDENTITY.portalName,
      organizationName: portalSettings.organizationName || OFFICIAL_ORG_IDENTITY.organizationFull,
      secretariatAddress: resolveSecretariatAddress(portalSettings.secretariatAddress),
      chairpersonName:
        portalSettings.chairpersonName || OFFICIAL_ORG_IDENTITY.defaultChairName,
      secretaryName:
        portalSettings.secretaryName || OFFICIAL_ORG_IDENTITY.defaultSecretaryName,
      treasurerName:
        portalSettings.treasurerName || OFFICIAL_ORG_IDENTITY.defaultTreasurerName,
      announcementBanner: portalSettings.announcementBanner || '',
    });
  }, [portalSettings]);

  const kpis = useMemo(() => {
    const verifiedNames = members.filter(
      (m) => !m.isEmailAsName && m.verificationStatus === 'Disetujui'
    ).length;
    const identifiedSchools = schools.filter((s) => !s.isUnidentified).length;
    const incompleteCount = members.filter(
      (m) => m.isEmailAsName || m.isSchoolMissing || m.potentialDuplicate || m.hasSourceConflict
    ).length;
    const pendingUpdates = membershipUpdates.filter(
      (u) => u.verificationStatus === 'Menunggu verifikasi'
    ).length;

    return [
      { label: 'Total entri anggota', value: members.length, icon: Users },
      { label: 'Nama terverifikasi', value: verifiedNames, icon: ShieldCheck },
      { label: 'Sekolah teridentifikasi', value: identifiedSchools, icon: Building2 },
      { label: 'Data perlu verifikasi', value: incompleteCount, icon: AlertTriangle },
      { label: 'Menunggu verifikasi', value: pendingUpdates, icon: ShieldAlert },
      { label: 'Catatan kehadiran', value: attendances.length, icon: ClipboardCheck },
      { label: 'Formulir konfirmasi', value: confirmationForms.length, icon: FileText },
      { label: 'Dokumen tersedia', value: documents.length, icon: FileSpreadsheet },
    ];
  }, [members, schools, membershipUpdates, attendances, confirmationForms, documents]);

  const verifiedMembers = useMemo(
    () => members.filter((m) => m.verificationStatus === 'Disetujui'),
    [members]
  );

  const anomalyMembers = useMemo(
    () =>
      members.filter(
        (m) =>
          m.isEmailAsName ||
          m.isSchoolMissing ||
          m.potentialDuplicate ||
          m.hasSourceConflict ||
          m.verificationStatus !== 'Disetujui'
      ),
    [members]
  );

  const filteredAnomalyMembers = useMemo(() => {
    const q = verifySearch.trim().toLowerCase();
    if (!q) return anomalyMembers;
    return anomalyMembers.filter(
      (m) =>
        m.fullName.toLowerCase().includes(q) ||
        m.schoolName.toLowerCase().includes(q) ||
        m.positionName.toLowerCase().includes(q)
    );
  }, [anomalyMembers, verifySearch]);

  const filteredAdminMembers = useMemo(() => {
    const q = memberSearch.trim().toLowerCase();
    return members.filter(
      (m) =>
        !q ||
        m.fullName.toLowerCase().includes(q) ||
        m.schoolName.toLowerCase().includes(q) ||
        m.positionName.toLowerCase().includes(q) ||
        (m.divisionName || '').toLowerCase().includes(q) ||
        (m.organizationStatus || '').toLowerCase().includes(q)
    );
  }, [members, memberSearch]);

  const filteredSchools = useMemo(() => {
    const q = schoolSearch.trim().toLowerCase();
    return schools.filter(
      (s) => !q || s.schoolName.toLowerCase().includes(q) || s.district.toLowerCase().includes(q)
    );
  }, [schools, schoolSearch]);

  const officerMembers = useMemo(
    () =>
      members.filter(
        (m) => m.positionName !== 'Anggota MGMP' && m.positionName !== 'Anggota'
      ),
    [members]
  );

  const filteredUpdates = useMemo(
    () =>
      updateStatusFilter === 'Semua'
        ? membershipUpdates
        : membershipUpdates.filter((u) => u.verificationStatus === updateStatusFilter),
    [membershipUpdates, updateStatusFilter]
  );

  const activityItems = useMemo(
    () => allContentItems.filter((c) => c.contentType === 'kegiatan'),
    [allContentItems]
  );
  const programItems = useMemo(
    () => allContentItems.filter((c) => c.contentType === 'program'),
    [allContentItems]
  );
  const editorialItems = useMemo(
    () =>
      allContentItems.filter(
        (c) =>
          c.contentType === 'berita' ||
          c.contentType === 'dokumentasi' ||
          c.contentType === 'profil'
      ),
    [allContentItems]
  );

  const attendanceActivitiesOptions = useMemo(() => {
    const set = new Set<string>(attendances.map((a) => a.activityTitle));
    return ['Semua', ...Array.from(set)];
  }, [attendances]);

  const attendanceSchoolsOptions = useMemo(() => {
    const set = new Set<string>(attendances.map((a) => a.schoolName));
    return ['Semua', ...Array.from(set)];
  }, [attendances]);

  const filteredAttendances = useMemo(() => {
    const q = attSearch.trim().toLowerCase();
    return attendances.filter((a) => {
      if (attActivityFilter !== 'Semua' && a.activityTitle !== attActivityFilter) return false;
      if (attSchoolFilter !== 'Semua' && a.schoolName !== attSchoolFilter) return false;
      if (attStatusFilter !== 'Semua' && a.status !== attStatusFilter) return false;
      if (attDateFilter.trim() && !a.activityDate.toLowerCase().includes(attDateFilter.trim().toLowerCase())) {
        return false;
      }
      if (!q) return true;
      return (
        a.memberName.toLowerCase().includes(q) ||
        a.schoolName.toLowerCase().includes(q) ||
        a.activityTitle.toLowerCase().includes(q)
      );
    });
  }, [attendances, attSearch, attActivityFilter, attSchoolFilter, attStatusFilter, attDateFilter]);

  if (!authReady) {
    return (
      <div className="px-5 py-20">
        <div className="glass-panel-cream mx-auto max-w-md rounded-[1.5rem] p-8 text-center text-sm text-[#172B46]">
          Memeriksa sesi autentikasi pengurus...
        </div>
      </div>
    );
  }

  if (!user) {
    const requestedTabLabel = ADMIN_TABS.find((t) => t.key === tab)?.label;
    return (
      <div className="mx-auto max-w-xl px-5 py-20">
        <div className="glass-panel-cream rounded-[1.5rem] p-8 text-center shadow-2xl">
          <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#C66B4E]">
            Autentikasi Pengurus
          </p>
          <h1 className="mt-3 font-serif text-3xl text-[#172B46]">
            Masuk ke Atelier Pengurus
          </h1>
          {searchParams.get('tab') && requestedTabLabel && (
            <p className="mt-4 rounded-xl border border-[#C6A46A]/60 bg-[#F8F5ED] px-4 py-2.5 text-xs font-medium text-[#172B46]">
              Panel tujuan setelah masuk:{' '}
              <strong className="text-[#8C4A32]">{requestedTabLabel}</strong>
            </p>
          )}
          <p className="mt-3 text-sm leading-7 text-[#5C6575]">
            Akses pengelolaan {members.length} anggota, verifikasi pemutakhiran data, rekap kehadiran
            digital, manajemen program/kegiatan, dan pengaturan portal dilindungi autentikasi Google.
          </p>
          <div className="mt-7 flex justify-center">
            <GoogleSignInButton onClick={loginWithGoogle} label="Masuk dengan Akun Google" />
          </div>
          <Link
            to="/"
            className="mt-6 inline-block text-xs font-semibold text-[#5C6575] hover:text-[#172B46]"
          >
            Kembali ke Beranda
          </Link>
        </div>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="mx-auto max-w-xl px-5 py-20">
        <div className="glass-panel-cream rounded-[1.5rem] border-[#C66B4E]/40 p-8 shadow-2xl">
          <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#C66B4E]">
            Akses Terbatas
          </p>
          <h1 className="mt-2 font-serif text-3xl text-[#172B46]">
            Akun Belum Memiliki Izin Pengurus
          </h1>
          <p className="mt-3 text-sm leading-7 text-[#5C6575]">
            Anda masuk sebagai <strong>{user.email}</strong>, namun akun ini belum terdaftar pada
            daftar pengurus/administrator Rumah Aksara.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              to="/pemutakhiran"
              className="rounded-full bg-[#172B46] px-5 py-2.5 text-xs font-bold text-[#F8F5ED]"
            >
              Ajukan Pemutakhiran Data Anggota
            </Link>
            <button
              type="button"
              onClick={logout}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#E5DEC9] px-5 py-2.5 text-xs font-semibold text-[#5C6575]"
            >
              <LogOut className="size-3.5" /> Keluar
            </button>
          </div>
        </div>
      </div>
    );
  }

  const handleSyncOfficialRoster = async () => {
    setSyncingRoster(true);
    try {
      const res = await syncOfficialPdfRosterToFirestore(
        user.uid,
        user.email || 'admin',
        false
      );
      notify(
        'success',
        `Sinkronisasi selesai: ${res.syncedMembers} entri anggota dan ${res.syncedSchools} sekolah dari kedua PDF resmi tersimpan di database.`
      );
    } catch (err: unknown) {
      notify('error', err instanceof Error ? err.message : 'Gagal menyinkronkan data PDF resmi.');
    } finally {
      setSyncingRoster(false);
    }
  };

  const handleLocalExcelUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const buf = await file.arrayBuffer();
      const parsed = parseMembersExcelBuffer(buf);
      setExcelPreview({ filename: file.name, ...parsed });
      notify('info', `Berhasil membaca ${parsed.stats.totalRows} baris dari ${file.name}.`);
    } catch (err: unknown) {
      notify('error', err instanceof Error ? err.message : 'Gagal membaca berkas Excel.');
    }
  };

  const handleDriveExcelPick = async (file: DriveFileItem, accessToken: string) => {
    try {
      const buf = await downloadDriveFileAsBuffer(accessToken, file.id, file.mimeType);
      const parsed = parseMembersExcelBuffer(buf);
      setExcelPreview({ filename: file.name, ...parsed });
      setDrivePickerOpen(false);
      notify('info', `Berhasil membaca ${parsed.stats.totalRows} baris dari Google Drive.`);
    } catch (err: unknown) {
      notify('error', err instanceof Error ? err.message : 'Gagal membaca berkas dari Drive.');
    }
  };

  const handleConfirmImport = async () => {
    if (!excelPreview) return;
    setImportingExcel(true);
    try {
      const count = await importExcelMembersBatch(
        excelPreview.rows,
        user.uid,
        user.email || 'admin'
      );
      setExcelPreview(null);
      notify(
        'success',
        `Berhasil mengimpor ${count} entri anggota dengan menjaga kolom sumber asli.`
      );
    } catch (err: unknown) {
      notify('error', err instanceof Error ? err.message : 'Gagal mengimpor data ke Firestore.');
    } finally {
      setImportingExcel(false);
    }
  };

  const openNewMemberModal = () => {
    setEditingMember(null);
    setMemberForm({
      sourceNumber: members.length + 1,
      fullName: '',
      schoolName: '',
      positionName: 'Anggota MGMP',
      divisionName: '',
      organizationStatus: 'Anggota MGMP',
      employmentStatus: 'PPPK',
      membershipStatus: 'AKTIF',
      verificationStatus: 'Disetujui',
      phone: '',
      email: '',
      notes: '',
    });
    setMemberFormOpen(true);
  };

  const openEditMemberModal = (m: MemberPublic) => {
    setEditingMember(m);
    const priv = privateMembers[m.id];
    setMemberForm({
      sourceNumber: m.sourceNumber,
      fullName: m.fullName,
      schoolName: m.isSchoolMissing ? '-' : m.schoolName,
      positionName: m.positionName === 'Anggota' ? 'Anggota MGMP' : m.positionName,
      divisionName: m.divisionName ?? deriveDivisionFromPosition(m.positionName),
      organizationStatus: m.organizationStatus || 'Anggota MGMP',
      employmentStatus: m.employmentStatus || 'Belum tersedia',
      membershipStatus: m.membershipStatus || 'Belum diperbarui',
      verificationStatus: m.verificationStatus,
      phone: priv?.phone || '',
      email: priv?.email || '',
      notes: priv?.notes || '',
    });
    setMemberFormOpen(true);
  };

  const liveEditingMember = useMemo(
    () => (editingMember ? members.find((m) => m.id === editingMember.id) || editingMember : null),
    [editingMember, members]
  );

  const handleAdminSavePhoto = async (result: { dataUrl: string; mimeType: string }) => {
    if (!liveEditingMember || !user) return;
    setAdminPhotoSaving(true);
    try {
      if (activeBackend === 'supabase') {
        const supa = getSupabaseClient();
        if (supa) {
          await supa
            .from('anggota')
            .update({ foto_url: result.dataUrl })
            .eq('id', liveEditingMember.id);
          await refreshPortalData();
        }
        notify('success', `Foto profil ${liveEditingMember.fullName} berhasil disimpan.`);
        return;
      }

      await saveMemberPhoto({
        memberId: liveEditingMember.id,
        dataUrl: result.dataUrl,
        mimeType: result.mimeType,
        ownerUid: liveEditingMember.ownerUid,
        updatedByUid: user.uid,
        updatedByLabel: 'Administrator MGMP',
      });

      const isTargetDriveConnected =
        Boolean(driveAccessToken) &&
        Boolean(workspaceConfig?.folderFotoProfilId) &&
        workspaceConfig?.connectedEmail?.toLowerCase() ===
          OFFICIAL_ORG_IDENTITY.driveStorageEmail.toLowerCase();

      if (isTargetDriveConnected && workspaceConfig?.folderFotoProfilId) {
        try {
          const uploaded = await uploadMemberPhotoToDrive({
            folderId: workspaceConfig.folderFotoProfilId,
            memberId: liveEditingMember.id,
            memberName: liveEditingMember.fullName,
            dataUrl: result.dataUrl,
          });
          await saveMemberPhoto({
            memberId: liveEditingMember.id,
            dataUrl: result.dataUrl,
            mimeType: result.mimeType,
            driveFileId: uploaded.file.id,
            driveWebViewLink: uploaded.file.webViewLink || '',
            ownerUid: liveEditingMember.ownerUid,
            updatedByUid: user.uid,
            updatedByLabel: 'Administrator MGMP',
            alsoUpdateMemberDoc: true,
          });
        } catch {
          // Keep Firestore photo active even if optional Drive sync fails
        }
      }
      notify('success', `Foto profil ${liveEditingMember.fullName} berhasil disimpan.`);
    } finally {
      setAdminPhotoSaving(false);
    }
  };

  const handleAdminDeletePhoto = async () => {
    if (!liveEditingMember) return;
    setAdminPhotoSaving(true);
    try {
      if (activeBackend === 'supabase') {
        const supa = getSupabaseClient();
        if (supa) {
          await supa
            .from('anggota')
            .update({ foto_url: '', foto_drive_file_id: '' })
            .eq('id', liveEditingMember.id);
          await refreshPortalData();
        }
        notify('info', `Foto profil ${liveEditingMember.fullName} dihapus.`);
        return;
      }
      await deleteMemberPhoto({
        memberId: liveEditingMember.id,
        alsoClearMemberDriveMeta: true,
      });
      notify('info', `Foto profil ${liveEditingMember.fullName} dihapus.`);
    } catch (err: unknown) {
      notify('error', err instanceof Error ? err.message : 'Gagal menghapus foto profil.');
    } finally {
      setAdminPhotoSaving(false);
    }
  };

  const handleSaveMember = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (activeBackend === 'supabase') {
        await saveMemberInSupabase({
          memberId: editingMember?.id,
          ...memberForm,
          adminUid: user.uid,
          adminEmail: user.email || 'admin',
        });
        await refreshPortalData();
      } else {
        await saveMemberByAdmin({
          memberId: editingMember?.id,
          ...memberForm,
          adminUid: user.uid,
          adminEmail: user.email || 'admin',
        });
      }
      setMemberFormOpen(false);
      notify('success', 'Data anggota berhasil disimpan.');
    } catch (err: unknown) {
      notify('error', err instanceof Error ? err.message : 'Gagal menyimpan data anggota.');
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      if (deleteTarget.kind === 'member') {
        if (activeBackend === 'supabase') {
          await deleteMemberInSupabase(
            deleteTarget.item.id,
            deleteTarget.item.fullName,
            user.uid,
            user.email || 'admin'
          );
          await refreshPortalData();
        } else {
          await deleteMemberByAdmin(
            deleteTarget.item.id,
            deleteTarget.item.fullName,
            user.uid,
            user.email || 'admin'
          );
        }
        notify('success', `Entri ${deleteTarget.item.fullName} berhasil dihapus.`);
      } else if (deleteTarget.kind === 'content') {
        if (activeBackend === 'supabase') {
          await deleteContentInSupabase(
            deleteTarget.item,
            user.uid,
            user.email || 'admin'
          );
          await refreshPortalData();
        } else {
          await deleteOrganizationContent(
            deleteTarget.item.id,
            deleteTarget.item.title,
            user.uid,
            user.email || 'admin'
          );
        }
        notify('success', `Konten "${deleteTarget.item.title}" berhasil dihapus.`);
      } else if (deleteTarget.kind === 'document') {
        if (activeBackend === 'supabase') {
          if (deleteTarget.item.sourceStorage === 'google_drive' || deleteTarget.item.driveFileId) {
            await deleteServerDriveDocument(deleteTarget.item.id);
          } else {
            await deleteDocumentInSupabase(
              deleteTarget.item.id,
              deleteTarget.item.documentName,
              user.uid,
              user.email || 'admin'
            );
          }
          await refreshPortalData();
        } else {
          await deleteDocumentRecord(
            deleteTarget.item.id,
            deleteTarget.item.documentName,
            user.uid,
            user.email || 'admin'
          );
        }
        notify('success', `Dokumen "${deleteTarget.item.documentName}" berhasil dihapus.`);
      } else if (deleteTarget.kind === 'attendance') {
        if (activeBackend === 'supabase') {
          await deleteAttendanceInSupabase(
            deleteTarget.item.id,
            deleteTarget.item.memberName,
            user.uid,
            user.email || 'admin'
          );
          await refreshPortalData();
        } else {
          await deleteAttendanceByAdmin(
            deleteTarget.item.id,
            deleteTarget.item.memberName,
            user.uid,
            user.email || 'admin'
          );
        }
        notify('success', `Kehadiran ${deleteTarget.item.memberName} berhasil dihapus.`);
      }
      setDeleteTarget(null);
    } catch (err: unknown) {
      notify('error', err instanceof Error ? err.message : 'Gagal menghapus data.');
    }
  };

  const handleSaveActivity = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const payload = {
        id: editingActivity?.id,
        contentType: 'kegiatan' as const,
        title: activityForm.title,
        content: activityForm.content,
        category: activityForm.category,
        eventDate: activityForm.eventDate,
        eventTime: activityForm.eventTime,
        location: activityForm.location,
        picName: activityForm.picName,
        author: user.displayName || user.email || 'Pengurus MGMP',
        imageUrl: activityForm.imageUrl,
        attachmentUrl: '',
        statusLabel: activityForm.statusLabel,
        publicationStatus: activityForm.publicationStatus,
        adminUid: user.uid,
        adminEmail: user.email || 'admin',
      };
      if (activeBackend === 'supabase') {
        await saveContentInSupabase(payload);
        await refreshPortalData();
      } else {
        await saveOrganizationContent(payload);
      }
      setEditingActivity(null);
      setActivityForm({
        title: '',
        content: '',
        category: 'Pertemuan MGMP',
        eventDate: '',
        eventTime: '',
        location: '',
        picName: '',
        imageUrl: '',
        statusLabel: 'Terjadwal',
        publicationStatus: 'published',
      });
      notify('success', 'Kegiatan organisasi berhasil disimpan.');
    } catch (err: unknown) {
      notify('error', err instanceof Error ? err.message : 'Gagal menyimpan kegiatan.');
    }
  };

  const handleSaveProgram = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const payload = {
        id: editingProgram?.id,
        contentType: 'program' as const,
        title: programForm.title,
        goalText: programForm.goalText,
        content: programForm.content,
        category: 'Program Kerja',
        eventDate: programForm.eventDate,
        location: '',
        picName: programForm.picName,
        author: user.displayName || user.email || 'Pengurus MGMP',
        imageUrl: '',
        attachmentUrl: programForm.attachmentUrl,
        statusLabel: programForm.statusLabel,
        publicationStatus: programForm.publicationStatus,
        adminUid: user.uid,
        adminEmail: user.email || 'admin',
      };
      if (activeBackend === 'supabase') {
        await saveContentInSupabase(payload);
        await refreshPortalData();
      } else {
        await saveOrganizationContent(payload);
      }
      setEditingProgram(null);
      setProgramForm({
        title: '',
        goalText: '',
        content: '',
        eventDate: '',
        picName: '',
        attachmentUrl: '',
        statusLabel: 'Terjadwal',
        publicationStatus: 'published',
      });
      notify('success', 'Program kerja berhasil disimpan.');
    } catch (err: unknown) {
      notify('error', err instanceof Error ? err.message : 'Gagal menyimpan program kerja.');
    }
  };

  const handleSaveEditorial = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const payload = {
        id: editingNews?.id,
        contentType: newsForm.contentType,
        title: newsForm.title,
        content: newsForm.content,
        category: newsForm.category,
        eventDate: newsForm.eventDate,
        location: '',
        author: newsForm.author,
        imageUrl: newsForm.imageUrl,
        attachmentUrl: '',
        statusLabel: 'Terbit',
        publicationStatus: newsForm.publicationStatus,
        adminUid: user.uid,
        adminEmail: user.email || 'admin',
      };
      if (activeBackend === 'supabase') {
        await saveContentInSupabase(payload);
        await refreshPortalData();
      } else {
        await saveOrganizationContent(payload);
      }
      setEditingNews(null);
      setNewsForm({
        contentType: 'berita',
        title: '',
        content: '',
        category: 'Pengumuman',
        eventDate: '',
        author: 'Pengurus MGMP',
        imageUrl: '',
        publicationStatus: 'published',
      });
      notify('success', 'Konten publikasi berhasil disimpan.');
    } catch (err: unknown) {
      notify('error', err instanceof Error ? err.message : 'Gagal menyimpan konten.');
    }
  };

  const handleConnectServerDrive = async () => {
    setConnectingServerDrive(true);
    try {
      const res = await startServerDriveOAuthPopup();
      await loadServerDriveStatus();
      notify(
        'success',
        `Google Drive Server berhasil terhubung (${res.ownerEmail || 'Refresh Token aktif'}).`
      );
    } catch (err: unknown) {
      notify('error', err instanceof Error ? err.message : 'Gagal menghubungkan Google Drive server.');
    } finally {
      setConnectingServerDrive(false);
    }
  };

  const handleExportFullBackup = () => {
    const fileName = downloadFullPortalBackupJson({
      exportedBy: user.email || 'admin',
      activeBackend,
      members,
      privateMembers,
      memberPhotos,
      schools,
      bidangList,
      jabatanList,
      documents,
      internalDocuments,
      allContentItems,
      attendances,
      attendanceSignatures,
      membershipUpdates,
      confirmationForms,
      portalSettings,
      activityLogs,
      userRoles,
    });
    notify('success', `Cadangan penuh database berhasil diunduh (${fileName}).`);
  };

  const handleAddDocument = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (docUploadMode === 'drive') {
        if (!docLocalFile) {
          notify('error', 'Pilih berkas PDF/DOCX/XLSX dari perangkat Anda terlebih dahulu.');
          return;
        }
        if (docLocalFile.size > 8 * 1024 * 1024) {
          notify('error', 'Ukuran berkas maksimal untuk unggahan server adalah 8 MB.');
          return;
        }
        setUploadingDriveDoc(true);
        const base64Content = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result || ''));
          reader.onerror = () => reject(new Error('Gagal membaca berkas lokal.'));
          reader.readAsDataURL(docLocalFile);
        });
        await uploadDocumentViaServerDrive({
          judulDokumen: docForm.documentName.trim() || docLocalFile.name,
          kategori: docForm.category,
          deskripsi: docForm.description.trim(),
          visibilitas: docVisibility,
          fileName: docLocalFile.name,
          mimeType: docLocalFile.type || 'application/octet-stream',
          base64Content,
        });
        await refreshPortalData();
        setDocLocalFile(null);
      } else if (activeBackend === 'supabase') {
        await saveDocumentInSupabase({
          ...docForm,
          visibility: docVisibility,
          adminUid: user.uid,
          adminEmail: user.email || 'admin',
        });
        await refreshPortalData();
      } else {
        await saveDocumentRecord({
          ...docForm,
          adminUid: user.uid,
          adminEmail: user.email || 'admin',
        });
      }
      setDocForm({
        documentName: '',
        category: 'Formulir',
        description: '',
        storageUrl: '',
        fileType: 'PDF',
        fileSize: 'Resmi',
      });
      notify(
        'success',
        docUploadMode === 'drive'
          ? 'Dokumen berhasil diunggah ke Google Drive Server dan disimpan ke database.'
          : 'Dokumen berhasil ditambahkan ke pusat unduhan.'
      );
    } catch (err: unknown) {
      notify('error', err instanceof Error ? err.message : 'Gagal menambahkan dokumen.');
    } finally {
      setUploadingDriveDoc(false);
    }
  };

  const handleToggleDocVisibility = async (docItem: DocumentItem) => {
    const nextVis: 'publik' | 'internal' =
      docItem.visibility === 'internal' ? 'publik' : 'internal';
    setBusyToggleDocId(docItem.id);
    try {
      await updateServerDriveDocument({ id: docItem.id, visibilitas: nextVis });
      await refreshPortalData();
      notify(
        'success',
        `Visibilitas "${docItem.documentName}" diubah menjadi ${
          nextVis === 'publik' ? 'Publik (Halaman Unduhan)' : 'Internal (Khusus Pengurus)'
        }.`
      );
    } catch (err: unknown) {
      notify('error', err instanceof Error ? err.message : 'Gagal mengubah visibilitas dokumen.');
    } finally {
      setBusyToggleDocId(null);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (activeBackend === 'supabase') {
        await savePortalSettingsInSupabase({
          ...settingsForm,
          adminUid: user.uid,
          adminEmail: user.email || 'admin',
        });
        await refreshPortalData();
      } else {
        await savePortalSettings({
          ...settingsForm,
          adminUid: user.uid,
          adminEmail: user.email || 'admin',
        });
      }
      notify('success', 'Pengaturan website berhasil disimpan.');
    } catch (err: unknown) {
      notify('error', err instanceof Error ? err.message : 'Gagal menyimpan pengaturan.');
    }
  };

  const buildAttendanceExportRows = (): AttendanceExportRow[] =>
    filteredAttendances.map((a) => {
      const sig = attendanceSignatures[a.id];
      return {
        activityTitle: a.activityTitle,
        activityDate: a.activityDate,
        memberName: a.memberName,
        schoolName: a.schoolName,
        status: a.status,
        submittedAtText: formatTimestamp(a.submittedAt),
        hasSignature: Boolean(sig?.signatureDataUrl),
        signatureDataUrl: sig?.signatureDataUrl,
      };
    });

  const handleDownloadAttendancePdf = () => {
    const rows = buildAttendanceExportRows();
    const filterDesc = [
      attActivityFilter !== 'Semua' ? `Kegiatan: ${attActivityFilter}` : '',
      attSchoolFilter !== 'Semua' ? `Sekolah: ${attSchoolFilter}` : '',
      attStatusFilter !== 'Semua' ? `Status: ${attStatusFilter}` : '',
    ]
      .filter(Boolean)
      .join(' · ');
    const blob = generateAttendanceRecapPdfBlob(
      rows,
      filterDesc || undefined,
      resolveSecretariatAddress(portalSettings?.secretariatAddress)
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'Rekap_Kehadiran_MGMP_Tangsel.pdf';
    a.click();
    URL.revokeObjectURL(url);
    notify('success', 'PDF Rekap Kehadiran berhasil diunduh.');
  };

  return (
    <div className="mx-auto max-w-[1360px] px-4 py-8 sm:px-5 sm:py-12 lg:px-10">
      {/* Header */}
      <div className="glass-panel-cream no-print flex flex-col justify-between gap-4 rounded-[1.5rem] p-5 sm:p-6 md:flex-row md:items-end">
        <div className="min-w-0">
          <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-[#C66B4E]">
            Atelier Pengurus · Rumah Aksara
          </p>
          <h1 className="fluid-page-title mt-2 font-serif font-semibold text-[#172B46]">
            Dashboard Administrator
          </h1>
          <p className="mt-1 truncate text-sm text-[#5C6575]">
            Masuk sebagai <strong>{user.displayName || user.email}</strong>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            to="/formulir-keaktifan"
            className="glass-control inline-flex min-h-[44px] items-center gap-2 rounded-full px-4 text-xs font-semibold text-[#172B46] hover:border-[#C66B4E]"
          >
            <FileText className="size-3.5 text-[#C66B4E]" /> Buat Formulir Sekolah
          </Link>
          <button
            type="button"
            onClick={logout}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#172B46] px-4 text-xs font-semibold text-[#F8F5ED]"
          >
            <LogOut className="size-3.5" /> Keluar
          </button>
        </div>
      </div>

      {/* Main Responsive Shell: Navigation Rail + Content */}
      {pendingSyncCount > 0 && tab !== 'workspace' && (
        <div className="glass-panel-cream no-print mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border-[#C6A46A]/70 px-4 py-3 text-xs sm:px-5">
          <div className="flex items-center gap-2 text-[#172B46]">
            <Cloud className="size-4 shrink-0 text-[#C66B4E]" />
            <span>
              Terdapat <strong>{pendingSyncCount} perubahan data</strong> yang belum disinkronkan
              ke Master Google Sheets.
            </span>
          </div>
          <button
            type="button"
            onClick={() => selectTab('workspace')}
            className="min-h-[40px] rounded-full bg-[#172B46] px-4 py-1.5 font-bold text-[#F8F5ED] hover:bg-[#C66B4E]"
          >
            Kelola &amp; Sinkronkan di Drive &amp; Sheets
          </button>
        </div>
      )}

      {/* Mobile Tab Selector (< lg) */}
      <div className="glass-panel-solid no-print mt-6 rounded-2xl p-3 lg:hidden">
        <label htmlFor="admin-mobile-tab" className="mb-1.5 block text-[11px] font-bold uppercase tracking-[0.14em] text-[#8C4A32]">
          Menu Pengelolaan Admin
        </label>
        <select
          id="admin-mobile-tab"
          value={tab}
          onChange={(e) => selectTab(e.target.value as AdminTab)}
          className="glass-control min-h-[44px] w-full rounded-xl px-3 text-sm font-semibold text-[#172B46] outline-none focus:border-[#C66B4E]"
        >
          {ADMIN_TABS.map(({ key, label }) => (
            <option key={key} value={key}>
              {label}
              {key === 'workspace' && pendingSyncCount > 0 ? ` (${pendingSyncCount})` : ''}
            </option>
          ))}
        </select>
      </div>

      <div className="mt-6 grid gap-6 sm:mt-8 lg:grid-cols-[260px_1fr] lg:gap-8">
        <aside className="glass-panel-solid no-print hidden space-y-1.5 rounded-[1.5rem] p-3 lg:sticky lg:top-24 lg:block lg:self-start">
          {ADMIN_TABS.map(({ key, label, icon: Icon }) => (
            <button
              key={key}
              type="button"
              onClick={() => selectTab(key)}
              className={`flex w-full items-center justify-between gap-2.5 rounded-xl px-3.5 py-2.5 text-left text-xs font-semibold transition-colors ${
                tab === key
                  ? 'bg-[#172B46] text-[#F8F5ED]'
                  : 'text-[#5C6575] hover:bg-[#F8F5ED] hover:text-[#172B46]'
              }`}
            >
              <span className="flex items-center gap-2.5">
                <Icon className={`size-4 shrink-0 ${tab === key ? 'text-[#E5C895]' : 'text-[#C66B4E]'}`} />
                <span>{label}</span>
              </span>
              {key === 'workspace' && pendingSyncCount > 0 && (
                <span className="rounded-full bg-[#C66B4E] px-2 py-0.5 text-[10px] font-bold text-white tabular-nums">
                  {pendingSyncCount}
                </span>
              )}
            </button>
          ))}
        </aside>

        <div className="min-w-0">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={tab}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            >
              {/* TAB 1: RINGKASAN & AUDIT PDF */}
              {tab === 'ringkasan' && (
            <div className="space-y-8">
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                {kpis.map((item) => {
                  const Icon = item.icon;
                  return (
                    <div
                      key={item.label}
                      className="glass-panel rounded-2xl p-5"
                    >
                      <Icon className="size-4 text-[#C66B4E]" />
                      <p className="mt-3 font-serif text-3xl text-[#172B46] tabular-nums">
                        {item.value}
                      </p>
                      <p className="mt-1 text-xs font-medium text-[#5C6575]">{item.label}</p>
                    </div>
                  );
                })}
              </div>

              {/* Database Backend, Backup JSON & Server Drive Status Cards */}
              <div className="grid gap-6 lg:grid-cols-2">
                <div className="glass-panel-cream flex flex-col justify-between gap-4 rounded-[1.5rem] p-6">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-[#172B46] px-3 py-1 text-[10px] font-bold uppercase tracking-[0.14em] text-[#E5C895]">
                        <Database className="size-3" />
                        {activeBackend === 'supabase'
                          ? 'Supabase PostgreSQL (Aktif)'
                          : 'Firebase Firestore (Aktif)'}
                      </span>
                    </div>
                    <h2 className="mt-3 font-serif text-xl text-[#172B46]">
                      Cadangan Penuh Database (JSON)
                    </h2>
                    <p className="mt-1 text-xs leading-6 text-[#5C6575]">
                      Ekspor seluruh {members.length} anggota, kontak privat, foto profil,{' '}
                      {schools.length} sekolah, dokumen, kehadiran, dan pengaturan ke satu berkas
                      JSON siap migrasi atau arsip lokal.
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={handleExportFullBackup}
                      className="inline-flex min-h-[42px] items-center gap-2 rounded-full bg-[#C66B4E] px-5 text-xs font-bold text-white hover:bg-[#8A3D24]"
                    >
                      <Download className="size-4" /> Unduh Backup Lengkap JSON
                    </button>
                  </div>
                </div>

                <div className="glass-panel-solid flex flex-col justify-between gap-4 rounded-[1.5rem] p-6">
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E5DEC9] bg-[#F8F5ED] px-3 py-1 text-[10px] font-bold uppercase tracking-[0.14em] text-[#172B46]">
                        <HardDrive className="size-3 text-[#C66B4E]" />
                        Google Drive Server (Refresh Token)
                      </span>
                      {serverDriveStatus?.driveConnected ? (
                        <span className="rounded-full bg-[#536B59]/15 px-2.5 py-0.5 text-[10px] font-bold text-[#2E4735]">
                          Terhubung
                        </span>
                      ) : (
                        <span className="rounded-full bg-[#C66B4E]/15 px-2.5 py-0.5 text-[10px] font-bold text-[#8C4A32]">
                          {loadingDriveStatus ? 'Memeriksa...' : 'Belum Terhubung'}
                        </span>
                      )}
                    </div>
                    <h2 className="mt-3 font-serif text-xl text-[#172B46]">
                      {serverDriveStatus?.driveConnected
                        ? serverDriveStatus.ownerEmail || 'Drive Server Aktif'
                        : 'Otorisasi Drive Permanen Pengurus'}
                    </h2>
                    <p className="mt-1 text-xs leading-6 text-[#5C6575]">
                      {serverDriveStatus?.driveConnected
                        ? 'Pengunjung dapat mengunduh dokumen publik tanpa perlu login Google, sementara dokumen internal tetap terlindungi otorisasi pengurus.'
                        : serverDriveStatus?.supabaseConfigured === false
                        ? 'Menunggu konfigurasi variabel Supabase & Google OAuth Server di environment Vercel untuk penyimpanan token permanen.'
                        : 'Hubungkan akun Google Drive resmi MGMP satu kali untuk mengaktifkan unggahan & unduhan server permanen.'}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={
                        connectingServerDrive || serverDriveStatus?.supabaseConfigured === false
                      }
                      onClick={handleConnectServerDrive}
                      className="inline-flex min-h-[42px] items-center gap-2 rounded-full bg-[#172B46] px-5 text-xs font-bold text-[#F8F5ED] hover:bg-[#C66B4E] disabled:opacity-50"
                    >
                      <KeyRound className="size-4" />
                      {connectingServerDrive
                        ? 'Menghubungkan...'
                        : serverDriveStatus?.driveConnected
                        ? 'Otorisasi Ulang Server Drive'
                        : 'Hubungkan Server Drive Permanen'}
                    </button>
                  </div>
                </div>
              </div>

              {/* PDF Roster Sync Card */}
              <div className="glass-panel-cream flex flex-col justify-between gap-4 rounded-[1.5rem] p-6 md:flex-row md:items-center">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#8C4A32]">
                    Sinkronisasi Basis Data Resmi
                  </p>
                  <h2 className="mt-1 font-serif text-2xl text-[#172B46]">
                    102 Entri PDF Daftar Anggota &amp; 49 Sekolah
                  </h2>
                  <p className="mt-1 text-xs leading-6 text-[#5C6575]">
                    Menyinkronkan seluruh 102 entri resmi PDF ke koleksi basis data agar pemutakhiran
                    data mandiri, pencatatan kehadiran, dan arsip pengurus selalu mutakhir.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={syncingRoster}
                  onClick={handleSyncOfficialRoster}
                  className="inline-flex h-11 shrink-0 items-center gap-2 rounded-full bg-[#172B46] px-5 text-xs font-bold text-[#F8F5ED] hover:bg-[#C66B4E] disabled:opacity-50"
                >
                  <RefreshCw className={`size-4 ${syncingRoster ? 'animate-spin' : ''}`} />
                  {syncingRoster
                    ? 'Menyinkronkan...'
                    : 'Sinkronkan 102 Data PDF Resmi ke Database'}
                </button>
              </div>

              {/* Audit Report */}
              <section className="glass-panel-solid rounded-[1.5rem] p-6">
                <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#C66B4E]">
                  Laporan Pengujian &amp; Ekstraksi Tiga Dokumen PDF Resmi
                </p>
                <h2 className="mt-1 font-serif text-2xl text-[#172B46]">
                  Hasil Pemeriksaan Integritas Data Sumber
                </h2>

                <div className="mt-5 grid gap-4 md:grid-cols-3">
                  <div className="rounded-xl border border-[#E5DEC9] bg-[#F8F5ED]/60 p-4 text-xs leading-6">
                    <p className="font-bold text-[#172B46]">
                      PDF 1: {OFFICIAL_PDF_VALIDATION_REPORT.pdf1Filename}
                    </p>
                    <p className="mt-1 text-[#5C6575]">
                      Halaman: {OFFICIAL_PDF_VALIDATION_REPORT.pdf1Pages} · Baris guru terekstrak:{' '}
                      <strong>{OFFICIAL_PDF_VALIDATION_REPORT.pdf1ExtractedRows} baris</strong> (
                      {OFFICIAL_PDF_VALIDATION_REPORT.pdf1School})
                    </p>
                    <p className="text-[#5C6575]">
                      Tanggal: {OFFICIAL_PDF_VALIDATION_REPORT.pdf1Date} · Sekretaris:{' '}
                      {OFFICIAL_PDF_VALIDATION_REPORT.pdf1SignatorySecretary}
                    </p>
                  </div>

                  <div className="rounded-xl border border-[#E5DEC9] bg-[#F8F5ED]/60 p-4 text-xs leading-6">
                    <p className="font-bold text-[#172B46]">
                      PDF 2: Daftar_Anggota_MGMP_Bahasa_Indonesia_Tangsel_4_Kolom
                    </p>
                    <p className="mt-1 text-[#5C6575]">
                      Halaman: {OFFICIAL_PDF_VALIDATION_REPORT.pdf2Pages} · Total entri:{' '}
                      <strong>{OFFICIAL_PDF_VALIDATION_REPORT.pdf2ExtractedEntries} entri</strong>{' '}
                      (1–102 lengkap:{' '}
                      <strong>
                        {OFFICIAL_PDF_VALIDATION_REPORT.sequentialComplete1To102 ? 'YA' : 'TIDAK'}
                      </strong>
                      )
                    </p>
                    <p className="text-[#5C6575]">
                      Entri hilang: {OFFICIAL_PDF_VALIDATION_REPORT.missingNumbers.length} · Entri
                      ganda: {OFFICIAL_PDF_VALIDATION_REPORT.duplicateNumbers.length} · Gagal impor:{' '}
                      {OFFICIAL_PDF_VALIDATION_REPORT.failedImportCount}
                    </p>
                  </div>

                  <div className="rounded-xl border border-[#E5DEC9] bg-[#F8F5ED]/60 p-4 text-xs leading-6">
                    <p className="font-bold text-[#172B46]">
                      PDF 3: {OFFICIAL_PDF_VALIDATION_REPORT.pdf3Filename}
                    </p>
                    <p className="mt-1 text-[#5C6575]">
                      Halaman: {OFFICIAL_PDF_VALIDATION_REPORT.pdf3Pages} · Penetapan:{' '}
                      <strong>{OFFICIAL_PDF_VALIDATION_REPORT.pdf3Date}</strong>
                    </p>
                    <p className="text-[#5C6575]">
                      Penandatangan: {OFFICIAL_PDF_VALIDATION_REPORT.pdf3Signatory}
                    </p>
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-1 gap-3 text-center text-xs sm:grid-cols-3">
                  <div className="rounded-xl border border-[#E5DEC9] p-3">
                    <p className="font-serif text-2xl text-[#8C4A32]">
                      {OFFICIAL_PDF_VALIDATION_REPORT.emailAsNameCount}
                    </p>
                    <p className="text-[#5C6575]">Nama Berupa Email</p>
                  </div>
                  <div className="rounded-xl border border-[#E5DEC9] p-3">
                    <p className="font-serif text-2xl text-[#8C4A32]">
                      {OFFICIAL_PDF_VALIDATION_REPORT.missingSchoolDashCount}
                    </p>
                    <p className="text-[#5C6575]">Sekolah Bernilai &ldquo;-&rdquo;</p>
                  </div>
                  <div className="rounded-xl border border-[#E5DEC9] p-3">
                    <p className="font-serif text-2xl text-[#8C4A32]">
                      {OFFICIAL_PDF_VALIDATION_REPORT.potentialDuplicateEntries}
                    </p>
                    <p className="text-[#5C6575]">Potensi Duplikasi</p>
                  </div>
                </div>

                <div className="mt-5 grid gap-4 text-xs leading-6 md:grid-cols-2">
                  <div className="rounded-xl border border-[#E5DEC9] p-4">
                    <p className="font-bold text-[#172B46]">Temuan Lintas Dokumen</p>
                    <ul className="mt-2 list-disc space-y-1 pl-4 text-[#5C6575]">
                      {OFFICIAL_PDF_VALIDATION_REPORT.crossDocumentNotes.map((n) => (
                        <li key={n}>{n}</li>
                      ))}
                    </ul>
                  </div>
                  <div className="rounded-xl border border-[#E5DEC9] p-4">
                    <p className="font-bold text-[#172B46]">
                      Sekolah Non-SMA / Luar Wilayah pada PDF
                    </p>
                    <ul className="mt-2 list-disc space-y-1 pl-4 text-[#5C6575]">
                      {OFFICIAL_PDF_VALIDATION_REPORT.nonSmaOrOutsideRegionSchools.map((n) => (
                        <li key={n}>{n}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              </section>
            </div>
          )}

          {/* TAB 2: VERIFIKASI & ANOMALI */}
          {tab === 'verifikasi' && (
            <div className="space-y-8">
              {/* Anggota Terverifikasi (terhubung langsung dengan kartu Nama Terverifikasi) */}
              <section className="glass-panel rounded-[1.5rem] p-6">
                <div className="flex flex-col justify-between gap-3 border-b border-[#E5DEC9] pb-4 sm:flex-row sm:items-center">
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#536B59]">
                      Status Disetujui Pengurus
                    </p>
                    <h2 className="mt-1 font-serif text-2xl text-[#172B46]">
                      Nama Terverifikasi ({verifiedMembers.length})
                    </h2>
                    <p className="mt-1 text-xs text-[#5C6575]">
                      Anggota dengan status verifikasi <strong>Disetujui</strong> yang tampil pada
                      statistik Beranda dan direktori resmi.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => selectTab('anggota')}
                    className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border border-[#E5DEC9] px-4 text-xs font-semibold text-[#172B46] hover:border-[#C66B4E]"
                  >
                    <Users className="size-3.5 text-[#C66B4E]" /> Lihat Semua Anggota ({members.length})
                  </button>
                </div>

                {verifiedMembers.length === 0 ? (
                  <p className="mt-4 text-sm text-[#5C6575]">
                    Belum ada anggota berstatus Disetujui saat ini.
                  </p>
                ) : (
                  <div className="mt-4 grid gap-3 sm:grid-cols-2">
                    {verifiedMembers.map((m) => (
                      <div
                        key={m.id}
                        className="flex items-center justify-between gap-3 rounded-xl border border-[#536B59]/30 bg-[#F8F5ED]/60 p-4 text-xs"
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <MemberAvatar
                            memberId={m.id}
                            fullName={m.fullName}
                            photoUrl={m.photoUrl}
                            size="xs"
                          />
                          <div className="min-w-0">
                            <p className="truncate font-serif text-base font-semibold text-[#172B46]">
                              {m.fullName}
                            </p>
                            <p className="mt-0.5 truncate text-[#5C6575]">
                              {m.isSchoolMissing ? 'Sekolah belum tersedia' : m.schoolName}
                            </p>
                            <p className="mt-1 font-medium text-[#536B59]">
                              {m.positionName} · {m.verificationStatus}
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => openEditMemberModal(m)}
                          className="shrink-0 rounded-full border border-[#E5DEC9] bg-white px-3.5 py-1.5 font-semibold text-[#172B46] hover:border-[#C66B4E]"
                        >
                          Tinjau
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              <div className="grid gap-8 lg:grid-cols-2">
                <section className="glass-panel rounded-[1.5rem] p-6">
                  <h2 className="font-serif text-2xl text-[#172B46]">
                    Antrean Pengajuan Menunggu (
                    {membershipUpdates.filter((u) => u.verificationStatus === 'Menunggu verifikasi').length}
                    )
                  </h2>
                  {membershipUpdates.filter((u) => u.verificationStatus === 'Menunggu verifikasi')
                    .length === 0 ? (
                    <p className="mt-4 text-sm text-[#5C6575]">
                      Tidak ada pengajuan pemutakhiran data yang menunggu verifikasi saat ini.
                    </p>
                  ) : (
                    <div className="mt-5 space-y-4">
                      {membershipUpdates
                        .filter((u) => u.verificationStatus === 'Menunggu verifikasi')
                        .map((upd) => (
                          <div
                            key={upd.id}
                            className="rounded-2xl border border-[#E5DEC9] bg-[#F8F5ED]/50 p-4 text-xs"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2.5">
                                <MemberAvatar
                                  memberId={upd.memberId}
                                  fullName={upd.proposedFullName}
                                  photoUrl={upd.proposedPhotoDataUrl || undefined}
                                  size="xs"
                                />
                                <div>
                                  <strong className="text-sm text-[#172B46]">
                                    {upd.proposedFullName}
                                  </strong>
                                  {upd.proposedPhotoDataUrl && (
                                    <span className="ml-2 rounded bg-[#536B59]/15 px-1.5 py-0.5 text-[10px] font-bold text-[#536B59]">
                                      + Foto Baru
                                    </span>
                                  )}
                                </div>
                              </div>
                              <span className="font-semibold text-[#C66B4E]">
                                {upd.verificationStatus}
                              </span>
                            </div>
                            <p className="mt-1 text-[#5C6575]">
                              Sekolah usulan: <strong>{upd.proposedSchoolName}</strong> ·{' '}
                              {upd.proposedEmploymentStatus} · {upd.proposedMembershipStatus}
                            </p>
                            <p className="mt-1 text-[#5C6575]">
                              Telp: {upd.proposedPhone || '-'} · Email: {upd.proposedEmail || '-'}
                            </p>
                            <div className="mt-3 space-y-2 border-t border-[#E5DEC9] pt-3">
                              <input
                                type="text"
                                value={reviewNotes[upd.id] ?? ''}
                                onChange={(e) =>
                                  setReviewNotes((prev) => ({ ...prev, [upd.id]: e.target.value }))
                                }
                                placeholder="Catatan verifikasi (opsional)..."
                                className="h-9 w-full rounded-lg border border-[#E5DEC9] bg-white px-3 text-xs"
                              />
                              <div className="flex flex-wrap gap-2">
                                <button
                                  type="button"
                                  onClick={() => {
                                    const fn =
                                      activeBackend === 'supabase'
                                        ? reviewMembershipUpdateInSupabase
                                        : reviewMembershipUpdate;
                                    fn({
                                      update: upd,
                                      decision: 'Disetujui',
                                      notes: reviewNotes[upd.id] ?? '',
                                      adminUid: user.uid,
                                      adminEmail: user.email || 'admin',
                                    })
                                      .then(() => refreshPortalData())
                                      .then(() => notify('success', 'Pengajuan disetujui.'));
                                  }}
                                  className="inline-flex items-center gap-1 rounded-full bg-[#536B59] px-3.5 py-1.5 font-semibold text-white"
                                >
                                  <Check className="size-3.5" /> Setujui
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    const fn =
                                      activeBackend === 'supabase'
                                        ? reviewMembershipUpdateInSupabase
                                        : reviewMembershipUpdate;
                                    fn({
                                      update: upd,
                                      decision: 'Perlu perbaikan',
                                      notes: reviewNotes[upd.id] ?? '',
                                      adminUid: user.uid,
                                      adminEmail: user.email || 'admin',
                                    })
                                      .then(() => refreshPortalData())
                                      .then(() => notify('info', 'Diminta perbaikan ke anggota.'));
                                  }}
                                  className="rounded-full border border-[#E5DEC9] bg-white px-3.5 py-1.5 font-semibold text-[#172B46]"
                                >
                                  Perlu Perbaikan
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    const fn =
                                      activeBackend === 'supabase'
                                        ? reviewMembershipUpdateInSupabase
                                        : reviewMembershipUpdate;
                                    fn({
                                      update: upd,
                                      decision: 'Ditolak',
                                      notes: reviewNotes[upd.id] ?? '',
                                      adminUid: user.uid,
                                      adminEmail: user.email || 'admin',
                                    })
                                      .then(() => refreshPortalData())
                                      .then(() => notify('info', 'Pengajuan ditolak.'));
                                  }}
                                  className="rounded-full border border-[#C66B4E]/40 bg-white px-3.5 py-1.5 font-semibold text-[#8C4A32]"
                                >
                                  Tolak
                                </button>
                              </div>
                            </div>
                          </div>
                        ))}
                    </div>
                  )}
                </section>

                <section className="glass-panel rounded-[1.5rem] p-6">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <h2 className="font-serif text-2xl text-[#172B46]">
                        Daftar Verifikasi Anggota ({filteredAnomalyMembers.length})
                      </h2>
                      <p className="mt-1 text-xs text-[#5C6575]">
                        Menampilkan entri dengan nama email, asal sekolah &ldquo;-&rdquo;, potensi
                        duplikat, atau belum berstatus Disetujui.
                      </p>
                    </div>
                  </div>
                  <div className="relative mt-4">
                    <Search className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-[#8C96A3]" />
                    <input
                      type="search"
                      value={verifySearch}
                      onChange={(e) => setVerifySearch(e.target.value)}
                      placeholder="Cari nama anggota atau sekolah untuk verifikasi..."
                      className="h-9 w-full rounded-xl border border-[#E5DEC9] bg-[#F8F5ED]/60 pl-9 pr-3 text-xs text-[#172B46]"
                    />
                  </div>
                  <div className="mt-4 max-h-[500px] space-y-3 overflow-y-auto">
                    {filteredAnomalyMembers.map((m) => (
                      <div
                        key={m.id}
                        className="flex items-center justify-between gap-3 rounded-xl border border-[#E5DEC9] bg-[#F8F5ED]/60 p-3.5 text-xs"
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <MemberAvatar
                            memberId={m.id}
                            fullName={m.fullName}
                            photoUrl={m.photoUrl}
                            size="xs"
                          />
                          <div className="min-w-0">
                            <p className="truncate font-semibold text-[#172B46]">{m.fullName}</p>
                            <p className="mt-0.5 truncate text-[#5C6575]">
                              {m.isSchoolMissing ? 'Sekolah belum tersedia' : m.schoolName}
                            </p>
                            <p className="mt-0.5 text-[#8C4A32]">
                              {[
                                m.isEmailAsName ? 'Nama berupa email' : '',
                                m.isSchoolMissing ? 'Sekolah "-"' : '',
                                m.potentialDuplicate ? 'Potensi duplikat' : '',
                                m.hasSourceConflict ? 'Perbedaan Daftar Anggota vs SK 2026–2029' : '',
                                m.verificationStatus !== 'Disetujui' ? m.verificationStatus : '',
                              ]
                                .filter(Boolean)
                                .join(' · ')}
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => openEditMemberModal(m)}
                          className="shrink-0 rounded-full bg-[#172B46] px-3.5 py-1.5 font-semibold text-white hover:bg-[#C66B4E]"
                        >
                          Verifikasi
                        </button>
                      </div>
                    ))}
                  </div>
                </section>
              </div>
            </div>
          )}

          {/* TAB 3: ANGGOTA & IMPOR EXCEL */}
          {tab === 'anggota' && (
            <div className="space-y-6">
              <div className="glass-panel-solid rounded-[1.5rem] p-6">
                <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
                  <div>
                    <h2 className="font-serif text-2xl text-[#172B46]">
                      Impor Data Excel Resmi (Daftar Anggota 4 Kolom)
                    </h2>
                    <p className="mt-1 text-xs text-[#5C6575]">
                      Membaca sheet <strong>Daftar Anggota</strong> (No., Nama Anggota, Asal Sekolah,
                      Jabatan) tanpa menghilangkan baris tidak lengkap.
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <label className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-full bg-[#172B46] px-4 text-xs font-semibold text-[#F8F5ED] hover:bg-[#C66B4E]">
                      <Upload className="size-3.5" /> Unggah Excel (.xlsx)
                      <input
                        type="file"
                        accept=".xlsx,.xls"
                        onChange={handleLocalExcelUpload}
                        className="hidden"
                      />
                    </label>
                    <button
                      type="button"
                      onClick={() => setDrivePickerOpen(true)}
                      className="inline-flex h-10 items-center gap-2 rounded-full border border-[#E5DEC9] bg-[#F8F5ED] px-4 text-xs font-semibold text-[#172B46] hover:border-[#C66B4E]"
                    >
                      <FolderOpen className="size-3.5 text-[#C66B4E]" /> Impor dari Google Drive
                    </button>
                  </div>
                </div>

                {excelPreview && (
                  <div className="mt-5 rounded-2xl border border-[#C6A46A]/50 bg-[#F8F5ED] p-5">
                    <div className="flex flex-col justify-between gap-3 md:flex-row md:items-center">
                      <div>
                        <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#8C4A32]">
                          Pratinjau Impor · {excelPreview.filename} (Sheet: {excelPreview.sheetName})
                        </p>
                        <p className="mt-1 text-xs text-[#30343B]">
                          Total: <strong>{excelPreview.stats.totalRows}</strong> baris · Nama Email:{' '}
                          <strong>{excelPreview.stats.emailAsNameCount}</strong> · Sekolah
                          &ldquo;-&rdquo;: <strong>{excelPreview.stats.missingSchoolCount}</strong>{' '}
                          · Potensi Duplikat:{' '}
                          <strong>{excelPreview.stats.potentialDuplicateCount}</strong>
                        </p>
                      </div>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => setExcelPreview(null)}
                          className="rounded-full border border-[#E5DEC9] bg-white px-4 py-2 text-xs font-semibold text-[#5C6575]"
                        >
                          Batal
                        </button>
                        <button
                          type="button"
                          disabled={importingExcel}
                          onClick={handleConfirmImport}
                          className="rounded-full bg-[#536B59] px-5 py-2 text-xs font-bold text-white disabled:opacity-50"
                        >
                          {importingExcel
                            ? 'Menyimpan...'
                            : `Simpan ${excelPreview.stats.totalRows} Entri ke Database`}
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              <div className="glass-panel-solid rounded-[1.5rem] p-6">
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                  <div className="relative w-full sm:w-80">
                    <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-[#8C96A3]" />
                    <input
                      type="text"
                      value={memberSearch}
                      onChange={(e) => setMemberSearch(e.target.value)}
                      placeholder="Cari nama, sekolah, jabatan, atau bidang..."
                      className="h-10 w-full rounded-xl border border-[#E5DEC9] bg-[#F8F5ED]/60 pl-10 pr-4 text-sm"
                    />
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => exportMembersToCsv(filteredAdminMembers)}
                      className="inline-flex h-10 items-center gap-1.5 rounded-full border border-[#E5DEC9] px-4 text-xs font-semibold text-[#172B46]"
                    >
                      <Download className="size-3.5" /> Ekspor CSV ({filteredAdminMembers.length})
                    </button>
                    <button
                      type="button"
                      onClick={openNewMemberModal}
                      className="inline-flex h-10 items-center gap-1.5 rounded-full bg-[#C66B4E] px-4 text-xs font-bold text-white"
                    >
                      <Plus className="size-3.5" /> Tambah Anggota
                    </button>
                  </div>
                </div>

                {/* Mobile Vertical Member Cards */}
                <div className="mt-5 space-y-3 md:hidden">
                  {filteredAdminMembers.map((m, idx) => (
                    <article
                      key={m.id}
                      className="rounded-2xl border border-[#E5DEC9] bg-[#F8F5ED]/60 p-4 text-xs"
                    >
                      <div className="flex items-start gap-3">
                        <MemberAvatar
                          memberId={m.id}
                          fullName={m.fullName}
                          photoUrl={m.photoUrl}
                          size="xs"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-start justify-between gap-2">
                            <p className="font-semibold text-[#172B46]">{m.fullName}</p>
                            <span className="shrink-0 font-mono text-[11px] text-[#8C96A3]">
                              #{idx + 1}
                            </span>
                          </div>
                          <p className="mt-0.5 text-[#5C6575]">
                            {m.isSchoolMissing ? 'Belum tersedia (sumber "-")' : m.schoolName}
                          </p>
                          <p className="mt-1 font-medium text-[#172B46]">{m.positionName}</p>
                          {m.divisionName && (
                            <p className="text-[11px] text-[#8C4A32]">{m.divisionName}</p>
                          )}
                          <p className="mt-1 text-[11px] text-[#536B59]">
                            {m.organizationStatus || 'Anggota MGMP'} · {m.verificationStatus}
                          </p>
                        </div>
                      </div>
                      <div className="mt-3 flex justify-end gap-2 border-t border-[#E5DEC9]/70 pt-3">
                        <button
                          type="button"
                          onClick={() => openEditMemberModal(m)}
                          className="inline-flex min-h-[40px] items-center rounded-full border border-[#E5DEC9] bg-white px-4 font-semibold text-[#172B46]"
                        >
                          Ubah
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget({ kind: 'member', item: m })}
                          className="inline-flex min-h-[40px] items-center rounded-full border border-[#C66B4E]/30 px-4 font-semibold text-[#8C4A32]"
                        >
                          Hapus
                        </button>
                      </div>
                    </article>
                  ))}
                </div>

                {/* Desktop Table */}
                <div className="mt-5 hidden overflow-x-auto md:block">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-[#E5DEC9] text-[#5C6575]">
                      <tr>
                        <th className="py-3 pr-3">No.</th>
                        <th className="py-3 pr-3">Nama Anggota</th>
                        <th className="py-3 pr-3">Asal Sekolah</th>
                        <th className="py-3 pr-3">Jabatan &amp; Bidang</th>
                        <th className="py-3 pr-3">Keanggotaan &amp; Status</th>
                        <th className="py-3 text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E5DEC9]">
                      {filteredAdminMembers.map((m, idx) => (
                        <tr key={m.id}>
                          <td className="py-3 pr-3 font-mono tabular-nums text-[#5C6575]">
                            {idx + 1}
                          </td>
                          <td className="py-3 pr-3 font-semibold text-[#172B46]">
                            <div className="flex items-center gap-2.5">
                              <MemberAvatar
                                memberId={m.id}
                                fullName={m.fullName}
                                photoUrl={m.photoUrl}
                                size="xs"
                              />
                              <span>{m.fullName}</span>
                            </div>
                          </td>
                          <td className="py-3 pr-3 text-[#5C6575]">
                            {m.isSchoolMissing ? 'Belum tersedia (sumber "-")' : m.schoolName}
                          </td>
                          <td className="py-3 pr-3">
                            <div className="font-medium text-[#172B46]">{m.positionName}</div>
                            {m.divisionName && (
                              <div className="text-[11px] text-[#8C4A32]">{m.divisionName}</div>
                            )}
                          </td>
                          <td className="py-3 pr-3 text-[#536B59]">
                            <div>{m.organizationStatus || 'Anggota MGMP'}</div>
                            <div className="text-[11px] text-[#5C6575]">{m.verificationStatus}</div>
                          </td>
                          <td className="py-3 text-right">
                            <div className="inline-flex gap-2">
                              <button
                                type="button"
                                onClick={() => openEditMemberModal(m)}
                                className="font-semibold text-[#172B46] hover:text-[#C66B4E]"
                              >
                                Ubah
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeleteTarget({ kind: 'member', item: m })}
                                className="text-[#8C4A32] hover:underline"
                              >
                                Hapus
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: MANAJEMEN SEKOLAH */}
          {tab === 'sekolah' && (
            <div className="glass-panel-solid rounded-[1.5rem] p-6">
              <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                <h2 className="font-serif text-2xl text-[#172B46]">
                  Manajemen Sekolah ({filteredSchools.length})
                </h2>
                <input
                  type="search"
                  value={schoolSearch}
                  onChange={(e) => setSchoolSearch(e.target.value)}
                  placeholder="Cari nama sekolah atau kecamatan..."
                  className="h-10 w-full rounded-xl border border-[#E5DEC9] bg-[#F8F5ED]/60 px-3.5 text-xs sm:w-72"
                />
              </div>
              <div className="mt-5 divide-y divide-[#E5DEC9] text-sm">
                {filteredSchools.map((s) => {
                  const count = members.filter((m) => m.schoolId === s.id).length;
                  return (
                    <div
                      key={s.id}
                      className="flex flex-col justify-between gap-3 py-4 sm:flex-row sm:items-center"
                    >
                      <div>
                        <p className="font-semibold text-[#172B46]">
                          {s.isUnidentified ? 'Data Sekolah Belum Tersedia' : s.schoolName}
                        </p>
                        <p className="text-xs text-[#5C6575]">
                          {count} anggota ·{' '}
                          {s.district ? `Kec. ${s.district}` : 'Kecamatan belum diisi'} ·{' '}
                          {s.verificationStatus}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingSchool(s);
                          setSchoolForm({
                            schoolName: s.schoolName,
                            district: s.district,
                            verificationStatus: String(s.verificationStatus),
                            isUnidentified: s.isUnidentified,
                          });
                        }}
                        className="rounded-full border border-[#E5DEC9] px-4 py-1.5 text-xs font-semibold text-[#172B46]"
                      >
                        Kelola Sekolah
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 5: STRUKTUR PENGURUS */}
          {tab === 'struktur' && (
            <div className="glass-panel space-y-6 rounded-[1.5rem] p-6">
              <div>
                <h2 className="font-serif text-2xl text-[#172B46]">
                  Struktur Pengurus Inti &amp; Bidang (SK 2026–2029)
                </h2>
                <p className="mt-1 text-xs text-[#5C6575]">
                  Jabatan resmi sesuai SK Kepala KCD Provinsi Banten ({OFFICIAL_SK_2026_2029.date}).
                  Klik Kelola Data untuk mengubah jabatan, bidang, status keanggotaan, atau catatan
                  verifikasi.
                </p>
              </div>
              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {officerMembers.map((person) => (
                  <div
                    key={person.id}
                    className="flex flex-col justify-between rounded-2xl border border-[#E5DEC9] bg-[#F8F5ED]/60 p-5 text-xs"
                  >
                    <div>
                      <div className="flex items-center gap-3">
                        <MemberAvatar
                          memberId={person.id}
                          fullName={person.fullName}
                          photoUrl={person.photoUrl}
                          size="sm"
                        />
                        <div>
                          <p className="font-bold uppercase tracking-wider text-[#C66B4E]">
                            {person.divisionName || 'Pengurus'}
                          </p>
                          <p className="mt-0.5 font-semibold text-[#8C4A32]">{person.positionName}</p>
                        </div>
                      </div>
                      <p className="mt-2 font-serif text-xl font-semibold text-[#172B46]">
                        {person.fullName}
                      </p>
                      <p className="mt-1 text-[#5C6575]">
                        {person.isSchoolMissing
                          ? `Daftar Anggota: Belum tersedia · SK: ${person.skSchool || '-'}`
                          : person.schoolName}
                      </p>
                      <p className="mt-2 text-[#536B59]">
                        {person.organizationStatus || 'Anggota MGMP'} · {person.verificationStatus}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => openEditMemberModal(person)}
                      className="mt-4 inline-flex w-fit items-center gap-1 rounded-full bg-[#172B46] px-3.5 py-1.5 font-semibold text-white"
                    >
                      <Pencil className="size-3" /> Kelola Data
                    </button>
                  </div>
                ))}
              </div>
              <div className="rounded-xl border border-[#C6A46A]/50 bg-[#EFE9D9] p-4 text-xs leading-6 text-[#172B46]">
                <strong>Catatan SK 2026–2029 &amp; Draft Formulir:</strong> SK Pengurus Masa Bakti
                2026–2029 menetapkan Ketua <strong>Arie Yunitarie, M.Pd.</strong> (SMAN 6),
                Sekretaris <strong>Nurhadi Muhammad, M.Pd.</strong> (SMAN 10, sesuai penandatangan
                Draft Formulir 04 Desember 2026), dan Bendahara{' '}
                <strong>Nurul Assokhowati, M.Pd.</strong> (SMAN 1). Anda dapat menyesuaikan nama
                pimpinan portal pada tab <strong>Pengaturan Website</strong>.
              </div>
            </div>
          )}

          {/* TAB 6: RIWAYAT PEMUTAKHIRAN */}
          {tab === 'pemutakhiran' && (
            <div className="glass-panel-solid rounded-[1.5rem] p-6">
              <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                <h2 className="font-serif text-2xl text-[#172B46]">
                  Seluruh Pengajuan Pemutakhiran ({filteredUpdates.length})
                </h2>
                <select
                  value={updateStatusFilter}
                  onChange={(e) => setUpdateStatusFilter(e.target.value)}
                  className="h-10 rounded-xl border border-[#E5DEC9] bg-white px-3 text-xs font-semibold"
                >
                  <option value="Semua">Semua Status</option>
                  <option value="Menunggu verifikasi">Menunggu verifikasi</option>
                  <option value="Disetujui">Disetujui</option>
                  <option value="Perlu perbaikan">Perlu perbaikan</option>
                  <option value="Ditolak">Ditolak</option>
                </select>
              </div>
              {filteredUpdates.length === 0 ? (
                <p className="mt-4 text-sm text-[#5C6575]">
                  Belum ada data pengajuan pemutakhiran untuk filter ini.
                </p>
              ) : (
                <div className="mt-5 divide-y divide-[#E5DEC9] text-xs">
                  {filteredUpdates.map((upd) => (
                    <div key={upd.id} className="py-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <strong className="text-sm text-[#172B46]">{upd.proposedFullName}</strong>
                        <span className="font-semibold text-[#C66B4E]">
                          {upd.verificationStatus}
                        </span>
                      </div>
                      <p className="mt-1 text-[#5C6575]">
                        Sekolah: {upd.proposedSchoolName} · {upd.proposedEmploymentStatus} ·{' '}
                        {upd.proposedMembershipStatus}
                      </p>
                      <p className="mt-1 text-[#8C96A3]">
                        Telp: {upd.proposedPhone || '-'} · Email: {upd.proposedEmail || '-'} ·
                        Diverifikasi oleh: {upd.verifiedBy || '-'}
                      </p>
                      {upd.notes && <p className="mt-1 text-[#8C4A32]">Catatan: {upd.notes}</p>}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 7: KELOLA KEGIATAN */}
          {tab === 'kegiatan' && (
            <div className="grid gap-8 lg:grid-cols-2">
              <form
                onSubmit={handleSaveActivity}
                className="glass-panel-solid space-y-4 rounded-[1.5rem] p-6"
              >
                <h2 className="font-serif text-2xl text-[#172B46]">
                  {editingActivity ? 'Ubah Agenda Kegiatan' : 'Tambah Kegiatan Resmi'}
                </h2>
                <input
                  type="text"
                  required
                  value={activityForm.title}
                  onChange={(e) => setActivityForm((p) => ({ ...p, title: e.target.value }))}
                  placeholder="Nama kegiatan resmi..."
                  className="h-10 w-full rounded-xl border border-[#E5DEC9] px-3 text-sm"
                />
                <div className="grid gap-3 sm:grid-cols-2">
                  <input
                    type="text"
                    value={activityForm.eventDate}
                    onChange={(e) => setActivityForm((p) => ({ ...p, eventDate: e.target.value }))}
                    placeholder="Tanggal (mis. 20 Januari 2027)"
                    className="h-10 rounded-xl border border-[#E5DEC9] px-3 text-xs"
                  />
                  <input
                    type="text"
                    value={activityForm.eventTime}
                    onChange={(e) => setActivityForm((p) => ({ ...p, eventTime: e.target.value }))}
                    placeholder="Waktu (mis. 08.30 - 15.00 WIB)"
                    className="h-10 rounded-xl border border-[#E5DEC9] px-3 text-xs"
                  />
                  <input
                    type="text"
                    value={activityForm.location}
                    onChange={(e) => setActivityForm((p) => ({ ...p, location: e.target.value }))}
                    placeholder="Lokasi pelaksanaan"
                    className="h-10 rounded-xl border border-[#E5DEC9] px-3 text-xs"
                  />
                  <input
                    type="text"
                    value={activityForm.picName}
                    onChange={(e) => setActivityForm((p) => ({ ...p, picName: e.target.value }))}
                    placeholder="Penanggung jawab kegiatan"
                    className="h-10 rounded-xl border border-[#E5DEC9] px-3 text-xs"
                  />
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <select
                    value={activityForm.statusLabel}
                    onChange={(e) => setActivityForm((p) => ({ ...p, statusLabel: e.target.value }))}
                    className="h-10 rounded-xl border border-[#E5DEC9] bg-white px-3 text-xs font-semibold"
                  >
                    <option value="Terjadwal">Terjadwal</option>
                    <option value="Sedang Berlangsung">Sedang Berlangsung</option>
                    <option value="Selesai">Selesai</option>
                    <option value="Ditunda">Ditunda</option>
                  </select>
                  <select
                    value={activityForm.publicationStatus}
                    onChange={(e) =>
                      setActivityForm((p) => ({
                        ...p,
                        publicationStatus: e.target.value as 'draft' | 'published',
                      }))
                    }
                    className="h-10 rounded-xl border border-[#E5DEC9] bg-white px-3 text-xs font-semibold"
                  >
                    <option value="published">Terbitkan (Tampil &amp; Bisa Isi Hadir)</option>
                    <option value="draft">Simpan sebagai Draft</option>
                  </select>
                </div>
                <input
                  type="url"
                  value={activityForm.imageUrl}
                  onChange={(e) => setActivityForm((p) => ({ ...p, imageUrl: e.target.value }))}
                  placeholder="URL Foto Dokumentasi Resmi (opsional)"
                  className="h-10 w-full rounded-xl border border-[#E5DEC9] px-3 text-xs"
                />
                <textarea
                  required
                  rows={4}
                  value={activityForm.content}
                  onChange={(e) => setActivityForm((p) => ({ ...p, content: e.target.value }))}
                  placeholder="Deskripsi dan susunan acara kegiatan..."
                  className="w-full rounded-xl border border-[#E5DEC9] p-3 text-sm"
                />
                <div className="flex gap-2">
                  <button
                    type="submit"
                    className="rounded-full bg-[#172B46] px-5 py-2.5 text-xs font-bold text-white"
                  >
                    {editingActivity ? 'Simpan Perubahan' : 'Simpan Kegiatan'}
                  </button>
                  {editingActivity && (
                    <button
                      type="button"
                      onClick={() => setEditingActivity(null)}
                      className="rounded-full border border-[#E5DEC9] px-4 py-2 text-xs"
                    >
                      Batal
                    </button>
                  )}
                </div>
              </form>

              <div className="glass-panel rounded-[1.5rem] p-6">
                <h3 className="font-serif text-xl text-[#172B46]">
                  Daftar Kegiatan Tersimpan ({activityItems.length})
                </h3>
                {activityItems.length === 0 ? (
                  <p className="mt-4 text-xs text-[#5C6575]">
                    Belum ada kegiatan resmi yang ditambahkan.
                  </p>
                ) : (
                  <div className="mt-4 space-y-3">
                    {activityItems.map((act) => (
                      <div
                        key={act.id}
                        className="rounded-xl border border-[#E5DEC9] bg-[#F8F5ED]/60 p-4 text-xs"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="font-semibold text-[#172B46]">{act.title}</p>
                            <p className="mt-0.5 text-[#5C6575]">
                              {act.eventDate || '-'} {act.eventTime ? `· ${act.eventTime}` : ''} ·{' '}
                              {act.publicationStatus}
                            </p>
                            {act.location && <p className="text-[#5C6575]">Lokasi: {act.location}</p>}
                          </div>
                          <div className="flex gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingActivity(act);
                                setActivityForm({
                                  title: act.title,
                                  content: act.content,
                                  category: act.category || 'Pertemuan MGMP',
                                  eventDate: act.eventDate || '',
                                  eventTime: act.eventTime || '',
                                  location: act.location || '',
                                  picName: act.picName || '',
                                  imageUrl: act.imageUrl || '',
                                  statusLabel: act.statusLabel || 'Terjadwal',
                                  publicationStatus: act.publicationStatus,
                                });
                              }}
                              className="font-semibold text-[#172B46] hover:text-[#C66B4E]"
                            >
                              Ubah
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget({ kind: 'content', item: act })}
                              className="text-[#8C4A32]"
                            >
                              Hapus
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 8: REKAP KEHADIRAN DIGITAL */}
          {tab === 'kehadiran' && (
            <div className="space-y-6">
              <div className="glass-panel no-print rounded-[1.5rem] p-6">
                <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
                  <div>
                    <h2 className="font-serif text-2xl text-[#172B46]">
                      Rekapitulasi Kehadiran Digital ({filteredAttendances.length})
                    </h2>
                    <p className="mt-1 text-xs text-[#5C6575]">
                      Saring berdasarkan kegiatan, sekolah, tanggal, atau status, lalu cetak atau
                      ekspor rekap resmi beserta tanda tangan digital.
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => window.print()}
                      className="inline-flex h-10 items-center gap-1.5 rounded-full bg-[#172B46] px-4 text-xs font-semibold text-[#F8F5ED]"
                    >
                      <Printer className="size-3.5" /> Cetak A4
                    </button>
                    <button
                      type="button"
                      onClick={() => exportAttendanceToExcel(buildAttendanceExportRows())}
                      className="inline-flex h-10 items-center gap-1.5 rounded-full border border-[#E5DEC9] px-4 text-xs font-semibold text-[#172B46]"
                    >
                      <FileSpreadsheet className="size-3.5 text-[#536B59]" /> Ekspor Excel
                    </button>
                    <button
                      type="button"
                      onClick={handleDownloadAttendancePdf}
                      className="inline-flex h-10 items-center gap-1.5 rounded-full border border-[#E5DEC9] px-4 text-xs font-semibold text-[#172B46]"
                    >
                      <Download className="size-3.5 text-[#C66B4E]" /> Unduh PDF
                    </button>
                  </div>
                </div>

                <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                  <input
                    type="search"
                    value={attSearch}
                    onChange={(e) => setAttSearch(e.target.value)}
                    placeholder="Cari nama guru / sekolah..."
                    className="h-10 rounded-xl border border-[#E5DEC9] bg-[#F8F5ED]/60 px-3 text-xs"
                  />
                  <select
                    value={attActivityFilter}
                    onChange={(e) => setAttActivityFilter(e.target.value)}
                    className="h-10 rounded-xl border border-[#E5DEC9] bg-white px-3 text-xs"
                  >
                    {attendanceActivitiesOptions.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt === 'Semua' ? 'Semua Kegiatan' : opt}
                      </option>
                    ))}
                  </select>
                  <select
                    value={attSchoolFilter}
                    onChange={(e) => setAttSchoolFilter(e.target.value)}
                    className="h-10 rounded-xl border border-[#E5DEC9] bg-white px-3 text-xs"
                  >
                    {attendanceSchoolsOptions.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt === 'Semua' ? 'Semua Sekolah' : opt}
                      </option>
                    ))}
                  </select>
                  <select
                    value={attStatusFilter}
                    onChange={(e) => setAttStatusFilter(e.target.value)}
                    className="h-10 rounded-xl border border-[#E5DEC9] bg-white px-3 text-xs"
                  >
                    <option value="Semua">Semua Status</option>
                    <option value="Hadir Luring">Hadir Luring</option>
                    <option value="Hadir Daring">Hadir Daring</option>
                    <option value="Izin">Izin</option>
                    <option value="Sakit">Sakit</option>
                    <option value="Tidak Hadir">Tidak Hadir</option>
                  </select>
                  <input
                    type="text"
                    value={attDateFilter}
                    onChange={(e) => setAttDateFilter(e.target.value)}
                    placeholder="Filter tanggal..."
                    className="h-10 rounded-xl border border-[#E5DEC9] bg-white px-3 text-xs"
                  />
                </div>
              </div>

              <div className="glass-panel-solid print-document-sheet rounded-[1.5rem] p-4 sm:p-6">
                {filteredAttendances.length === 0 ? (
                  <p className="text-sm text-[#5C6575]">
                    Belum ada catatan kehadiran yang cocok dengan filter saat ini.
                  </p>
                ) : (
                  <>
                    {/* Mobile Vertical Attendance Cards */}
                    <div className="space-y-3 md:hidden print:hidden">
                      {filteredAttendances.map((row, idx) => {
                        const sig = attendanceSignatures[row.id];
                        return (
                          <article
                            key={row.id}
                            className="rounded-2xl border border-[#E5DEC9] bg-[#F8F5ED]/60 p-4 text-xs"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <p className="font-semibold text-[#172B46]">{row.memberName}</p>
                                <p className="mt-0.5 text-[#5C6575]">{row.schoolName}</p>
                              </div>
                              <span className="shrink-0 font-mono text-[11px] text-[#8C96A3]">
                                #{idx + 1}
                              </span>
                            </div>
                            <p className="mt-2 font-medium text-[#172B46]">{row.activityTitle}</p>
                            <p className="mt-0.5 text-[#5C6575]">
                              {row.activityDate || '-'} ·{' '}
                              <span className="font-semibold text-[#536B59]">{row.status}</span>
                            </p>
                            <p className="mt-0.5 text-[11px] text-[#8C96A3]">
                              Dikirim: {formatTimestamp(row.submittedAt)}
                            </p>
                            <div className="mt-3 flex items-center justify-between gap-2 border-t border-[#E5DEC9]/70 pt-3">
                              {sig?.signatureDataUrl ? (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setPreviewSig({
                                      memberName: row.memberName,
                                      activityTitle: row.activityTitle,
                                      schoolName: row.schoolName,
                                      dataUrl: sig.signatureDataUrl,
                                    })
                                  }
                                  className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-[#E5DEC9] bg-white px-2.5 py-1 hover:border-[#C66B4E]"
                                >
                                  <img
                                    src={sig.signatureDataUrl}
                                    alt={`TTD ${row.memberName}`}
                                    className="h-7 w-16 object-contain"
                                  />
                                  <span className="text-[11px] font-semibold text-[#172B46]">
                                    Lihat TTD
                                  </span>
                                </button>
                              ) : (
                                <span className="text-[#8C96A3]">Tanpa tanda tangan</span>
                              )}
                              <button
                                type="button"
                                onClick={() => setDeleteTarget({ kind: 'attendance', item: row })}
                                className="inline-flex min-h-[40px] items-center rounded-full border border-[#C66B4E]/30 px-4 font-semibold text-[#8C4A32]"
                              >
                                Hapus
                              </button>
                            </div>
                          </article>
                        );
                      })}
                    </div>

                    {/* Desktop & Print Table */}
                    <div className="hidden overflow-x-auto md:block print:block">
                      <table className="w-full text-left text-xs">
                        <thead className="border-b border-[#E5DEC9] text-[#5C6575]">
                          <tr>
                            <th className="py-3 pr-3">No.</th>
                            <th className="py-3 pr-3">Nama Kegiatan</th>
                            <th className="py-3 pr-3">Tanggal</th>
                            <th className="py-3 pr-3">Nama Guru</th>
                            <th className="py-3 pr-3">Sekolah</th>
                            <th className="py-3 pr-3">Status</th>
                            <th className="py-3 pr-3">Waktu Kirim</th>
                            <th className="py-3 pr-3">Tanda Tangan</th>
                            <th className="no-print py-3 text-right">Aksi</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#E5DEC9]">
                          {filteredAttendances.map((row, idx) => {
                            const sig = attendanceSignatures[row.id];
                            return (
                              <tr key={row.id}>
                                <td className="py-3 pr-3 font-mono tabular-nums">{idx + 1}</td>
                                <td className="py-3 pr-3 font-medium text-[#172B46]">
                                  {row.activityTitle}
                                </td>
                                <td className="py-3 pr-3 text-[#5C6575]">{row.activityDate || '-'}</td>
                                <td className="py-3 pr-3 font-semibold text-[#172B46]">
                                  {row.memberName}
                                </td>
                                <td className="py-3 pr-3 text-[#5C6575]">{row.schoolName}</td>
                                <td className="py-3 pr-3 font-semibold text-[#536B59]">
                                  {row.status}
                                </td>
                                <td className="py-3 pr-3 text-[#5C6575]">
                                  {formatTimestamp(row.submittedAt)}
                                </td>
                                <td className="py-3 pr-3">
                                  {sig?.signatureDataUrl ? (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setPreviewSig({
                                          memberName: row.memberName,
                                          activityTitle: row.activityTitle,
                                          schoolName: row.schoolName,
                                          dataUrl: sig.signatureDataUrl,
                                        })
                                      }
                                      className="inline-flex items-center gap-1 rounded-lg border border-[#E5DEC9] bg-[#F8F5ED] p-1 hover:border-[#C66B4E]"
                                    >
                                      <img
                                        src={sig.signatureDataUrl}
                                        alt={`TTD ${row.memberName}`}
                                        className="h-7 w-16 object-contain"
                                      />
                                    </button>
                                  ) : (
                                    <span className="text-[#8C96A3]">-</span>
                                  )}
                                </td>
                                <td className="no-print py-3 text-right">
                                  <button
                                    type="button"
                                    onClick={() => setDeleteTarget({ kind: 'attendance', item: row })}
                                    className="text-[#8C4A32] hover:underline"
                                  >
                                    Hapus
                                  </button>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </>
                )}
              </div>
            </div>
          )}

          {/* TAB 9: ARSIP FORMULIR */}
          {tab === 'formulir' && (
            <div className="glass-panel-solid rounded-[1.5rem] p-4 sm:p-6">
              <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                <h2 className="font-serif text-xl text-[#172B46] sm:text-2xl">
                  Riwayat Arsip Formulir Konfirmasi ({confirmationForms.length})
                </h2>
                <Link
                  to="/formulir-keaktifan"
                  className="inline-flex min-h-[44px] w-fit items-center rounded-full bg-[#172B46] px-4 text-xs font-semibold text-[#F8F5ED]"
                >
                  Buat Formulir Baru
                </Link>
              </div>
              {confirmationForms.length === 0 ? (
                <p className="mt-4 text-sm text-[#5C6575]">
                  Belum ada formulir yang diarsipkan. Gunakan halaman Generator Formulir untuk
                  mengarsipkan dokumen per sekolah.
                </p>
              ) : (
                <div className="mt-5 divide-y divide-[#E5DEC9] text-sm">
                  {confirmationForms.map((f) => (
                    <div
                      key={f.id}
                      className="flex flex-col justify-between gap-2 py-4 sm:flex-row sm:items-center"
                    >
                      <div>
                        <p className="font-semibold text-[#172B46]">
                          {f.schoolName} · {f.formNumber}
                        </p>
                        <p className="text-xs text-[#5C6575]">
                          Tanggal: {f.documentDate} · {f.rowCount} guru · Sekretaris:{' '}
                          {f.secretaryName}
                        </p>
                      </div>
                      {f.driveWebViewLink && (
                        <a
                          href={f.driveWebViewLink}
                          target="_blank"
                          rel="noreferrer"
                          className="text-xs font-bold text-[#C66B4E]"
                        >
                          Buka di Google Drive
                        </a>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 10: PROGRAM KERJA */}
          {tab === 'program' && (
            <div className="grid gap-8 lg:grid-cols-2">
              <form
                onSubmit={handleSaveProgram}
                className="glass-panel-solid space-y-4 rounded-[1.5rem] p-6"
              >
                <h2 className="font-serif text-2xl text-[#172B46]">
                  {editingProgram ? 'Ubah Program Kerja' : 'Tambah Program Kerja Resmi'}
                </h2>
                <input
                  type="text"
                  required
                  value={programForm.title}
                  onChange={(e) => setProgramForm((p) => ({ ...p, title: e.target.value }))}
                  placeholder="Nama program kerja..."
                  className="h-10 w-full rounded-xl border border-[#E5DEC9] px-3 text-sm"
                />
                <input
                  type="text"
                  value={programForm.goalText}
                  onChange={(e) => setProgramForm((p) => ({ ...p, goalText: e.target.value }))}
                  placeholder="Tujuan program kerja..."
                  className="h-10 w-full rounded-xl border border-[#E5DEC9] px-3 text-xs"
                />
                <div className="grid gap-3 sm:grid-cols-2">
                  <input
                    type="text"
                    value={programForm.eventDate}
                    onChange={(e) => setProgramForm((p) => ({ ...p, eventDate: e.target.value }))}
                    placeholder="Jadwal pelaksanaan (mis. Semester Genap 2026)"
                    className="h-10 rounded-xl border border-[#E5DEC9] px-3 text-xs"
                  />
                  <input
                    type="text"
                    value={programForm.picName}
                    onChange={(e) => setProgramForm((p) => ({ ...p, picName: e.target.value }))}
                    placeholder="Penanggung jawab"
                    className="h-10 rounded-xl border border-[#E5DEC9] px-3 text-xs"
                  />
                  <select
                    value={programForm.statusLabel}
                    onChange={(e) => setProgramForm((p) => ({ ...p, statusLabel: e.target.value }))}
                    className="h-10 rounded-xl border border-[#E5DEC9] bg-white px-3 text-xs font-semibold"
                  >
                    <option value="Terjadwal">Terjadwal</option>
                    <option value="Berjalan">Berjalan</option>
                    <option value="Selesai">Selesai</option>
                  </select>
                  <select
                    value={programForm.publicationStatus}
                    onChange={(e) =>
                      setProgramForm((p) => ({
                        ...p,
                        publicationStatus: e.target.value as 'draft' | 'published',
                      }))
                    }
                    className="h-10 rounded-xl border border-[#E5DEC9] bg-white px-3 text-xs font-semibold"
                  >
                    <option value="published">Terbitkan (Publik)</option>
                    <option value="draft">Simpan sebagai Draft</option>
                  </select>
                </div>
                <input
                  type="url"
                  value={programForm.attachmentUrl}
                  onChange={(e) => setProgramForm((p) => ({ ...p, attachmentUrl: e.target.value }))}
                  placeholder="URL Dokumen Pendukung (opsional)"
                  className="h-10 w-full rounded-xl border border-[#E5DEC9] px-3 text-xs"
                />
                <textarea
                  required
                  rows={4}
                  value={programForm.content}
                  onChange={(e) => setProgramForm((p) => ({ ...p, content: e.target.value }))}
                  placeholder="Deskripsi rincian program kerja..."
                  className="w-full rounded-xl border border-[#E5DEC9] p-3 text-sm"
                />
                <div className="flex gap-2">
                  <button
                    type="submit"
                    className="rounded-full bg-[#172B46] px-5 py-2.5 text-xs font-bold text-white"
                  >
                    {editingProgram ? 'Simpan Perubahan' : 'Simpan Program Kerja'}
                  </button>
                  {editingProgram && (
                    <button
                      type="button"
                      onClick={() => setEditingProgram(null)}
                      className="rounded-full border border-[#E5DEC9] px-4 py-2 text-xs"
                    >
                      Batal
                    </button>
                  )}
                </div>
              </form>

              <div className="glass-panel rounded-[1.5rem] p-6">
                <h3 className="font-serif text-xl text-[#172B46]">
                  Daftar Program Kerja ({programItems.length})
                </h3>
                {programItems.length === 0 ? (
                  <p className="mt-4 text-xs text-[#5C6575]">Belum ada program kerja tersimpan.</p>
                ) : (
                  <div className="mt-4 space-y-3">
                    {programItems.map((prog) => (
                      <div
                        key={prog.id}
                        className="rounded-xl border border-[#E5DEC9] bg-[#F8F5ED]/60 p-4 text-xs"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="font-semibold text-[#172B46]">{prog.title}</p>
                            <p className="mt-0.5 text-[#5C6575]">
                              {prog.statusLabel || 'Terjadwal'} · {prog.eventDate || '-'} ·{' '}
                              {prog.publicationStatus}
                            </p>
                          </div>
                          <div className="flex gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingProgram(prog);
                                setProgramForm({
                                  title: prog.title,
                                  goalText: prog.goalText || '',
                                  content: prog.content,
                                  eventDate: prog.eventDate || '',
                                  picName: prog.picName || '',
                                  attachmentUrl: prog.attachmentUrl || '',
                                  statusLabel: prog.statusLabel || 'Terjadwal',
                                  publicationStatus: prog.publicationStatus,
                                });
                              }}
                              className="font-semibold text-[#172B46] hover:text-[#C66B4E]"
                            >
                              Ubah
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget({ kind: 'content', item: prog })}
                              className="text-[#8C4A32]"
                            >
                              Hapus
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 11: BERITA, GALERI & PROFIL */}
          {tab === 'berita' && (
            <div className="grid gap-8 lg:grid-cols-2">
              <form
                onSubmit={handleSaveEditorial}
                className="glass-panel-solid space-y-4 rounded-[1.5rem] p-6"
              >
                <h2 className="font-serif text-2xl text-[#172B46]">
                  {editingNews ? 'Ubah Konten Publikasi' : 'Tambah Berita / Dokumentasi / Profil'}
                </h2>
                <div className="grid gap-3 sm:grid-cols-2">
                  <select
                    value={newsForm.contentType}
                    onChange={(e) =>
                      setNewsForm((p) => ({
                        ...p,
                        contentType: e.target.value as 'berita' | 'dokumentasi' | 'profil',
                      }))
                    }
                    className="h-10 rounded-xl border border-[#E5DEC9] bg-white px-3 text-xs font-semibold"
                  >
                    <option value="berita">Informasi &amp; Berita</option>
                    <option value="dokumentasi">Galeri Dokumentasi</option>
                    <option value="profil">Visi, Misi &amp; Profil Organisasi</option>
                  </select>
                  <select
                    value={newsForm.publicationStatus}
                    onChange={(e) =>
                      setNewsForm((p) => ({
                        ...p,
                        publicationStatus: e.target.value as 'draft' | 'published',
                      }))
                    }
                    className="h-10 rounded-xl border border-[#E5DEC9] bg-white px-3 text-xs font-semibold"
                  >
                    <option value="published">Terbitkan (Publik)</option>
                    <option value="draft">Simpan sebagai Draft</option>
                  </select>
                </div>
                <input
                  type="text"
                  required
                  value={newsForm.title}
                  onChange={(e) => setNewsForm((p) => ({ ...p, title: e.target.value }))}
                  placeholder="Judul berita / dokumentasi / profil..."
                  className="h-10 w-full rounded-xl border border-[#E5DEC9] px-3 text-sm"
                />
                <div className="grid gap-3 sm:grid-cols-3">
                  <input
                    type="text"
                    value={newsForm.category}
                    onChange={(e) => setNewsForm((p) => ({ ...p, category: e.target.value }))}
                    placeholder="Kategori"
                    className="h-10 rounded-xl border border-[#E5DEC9] px-3 text-xs"
                  />
                  <input
                    type="text"
                    value={newsForm.eventDate}
                    onChange={(e) => setNewsForm((p) => ({ ...p, eventDate: e.target.value }))}
                    placeholder="Tanggal terbit"
                    className="h-10 rounded-xl border border-[#E5DEC9] px-3 text-xs"
                  />
                  <input
                    type="text"
                    value={newsForm.author}
                    onChange={(e) => setNewsForm((p) => ({ ...p, author: e.target.value }))}
                    placeholder="Penulis"
                    className="h-10 rounded-xl border border-[#E5DEC9] px-3 text-xs"
                  />
                </div>
                <input
                  type="url"
                  value={newsForm.imageUrl}
                  onChange={(e) => setNewsForm((p) => ({ ...p, imageUrl: e.target.value }))}
                  placeholder="URL Foto Resmi (opsional)"
                  className="h-10 w-full rounded-xl border border-[#E5DEC9] px-3 text-xs"
                />
                <textarea
                  required
                  rows={4}
                  value={newsForm.content}
                  onChange={(e) => setNewsForm((p) => ({ ...p, content: e.target.value }))}
                  placeholder="Isi artikel / keterangan foto / visi-misi..."
                  className="w-full rounded-xl border border-[#E5DEC9] p-3 text-sm"
                />
                <div className="flex gap-2">
                  <button
                    type="submit"
                    className="rounded-full bg-[#172B46] px-5 py-2.5 text-xs font-bold text-white"
                  >
                    {editingNews ? 'Simpan Perubahan' : 'Simpan Konten'}
                  </button>
                  {editingNews && (
                    <button
                      type="button"
                      onClick={() => setEditingNews(null)}
                      className="rounded-full border border-[#E5DEC9] px-4 py-2 text-xs"
                    >
                      Batal
                    </button>
                  )}
                </div>
              </form>

              <div className="glass-panel rounded-[1.5rem] p-6">
                <h3 className="font-serif text-xl text-[#172B46]">
                  Daftar Berita, Galeri &amp; Profil ({editorialItems.length})
                </h3>
                <div className="mt-4 max-h-96 space-y-2.5 overflow-y-auto">
                  {editorialItems.map((c) => (
                    <div
                      key={c.id}
                      className="flex items-center justify-between gap-2 rounded-xl border border-[#E5DEC9] bg-[#F8F5ED]/60 p-3 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-[#172B46]">{c.title}</p>
                        <p className="text-[#5C6575]">
                          {c.contentType} · {c.publicationStatus}
                        </p>
                      </div>
                      <div className="flex shrink-0 gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingNews(c);
                            setNewsForm({
                              contentType: c.contentType as 'berita' | 'dokumentasi' | 'profil',
                              title: c.title,
                              content: c.content,
                              category: c.category || '',
                              eventDate: c.eventDate || '',
                              author: c.author || 'Pengurus MGMP',
                              imageUrl: c.imageUrl || '',
                              publicationStatus: c.publicationStatus,
                            });
                          }}
                          className="font-semibold text-[#172B46] hover:text-[#C66B4E]"
                        >
                          Ubah
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget({ kind: 'content', item: c })}
                          className="text-[#8C4A32]"
                        >
                          Hapus
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB 12: PUSAT DOKUMEN */}
          {tab === 'dokumen' && (
            <div className="space-y-6">
              {/* Server Drive OAuth Banner */}
              <div className="glass-panel-cream flex flex-col justify-between gap-4 rounded-[1.5rem] p-5 md:flex-row md:items-center">
                <div className="min-w-0">
                  <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#8C4A32]">
                    Penyimpanan Dokumen Google Drive Server
                  </p>
                  <p className="mt-1 text-sm font-semibold text-[#172B46]">
                    {serverDriveStatus?.driveConnected
                      ? `Terhubung Permanen: ${serverDriveStatus.ownerEmail || 'Akun MGMP'}`
                      : 'Drive Server Belum Terhubung (Unggahan Langsung Menunggu OAuth Server)'}
                  </p>
                  <p className="mt-1 text-xs text-[#5C6575]">
                    Dokumen <strong>Publik</strong> otomatis tampil di halaman Unduhan tanpa login
                    pengunjung. Dokumen <strong>Internal</strong> hanya dapat diakses pengurus.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={
                    connectingServerDrive || serverDriveStatus?.supabaseConfigured === false
                  }
                  onClick={handleConnectServerDrive}
                  className="inline-flex min-h-[42px] shrink-0 items-center gap-2 rounded-full bg-[#172B46] px-4 text-xs font-bold text-[#F8F5ED] hover:bg-[#C66B4E] disabled:opacity-50"
                >
                  <KeyRound className="size-3.5" />
                  {connectingServerDrive
                    ? 'Menghubungkan...'
                    : serverDriveStatus?.driveConnected
                    ? 'Perbarui Koneksi Drive Server'
                    : 'Hubungkan Google Drive Server'}
                </button>
              </div>

              <div className="grid gap-8 lg:grid-cols-2">
                <form
                  onSubmit={handleAddDocument}
                  className="glass-panel-solid space-y-4 rounded-[1.5rem] p-6"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="font-serif text-2xl text-[#172B46]">
                      Tambahkan Dokumen Unduhan
                    </h2>
                    <div className="inline-flex rounded-full border border-[#E5DEC9] bg-[#F8F5ED] p-1 text-[11px] font-bold">
                      <button
                        type="button"
                        onClick={() => setDocUploadMode('drive')}
                        disabled={!serverDriveStatus?.driveConnected}
                        className={`rounded-full px-3 py-1 transition-colors ${
                          docUploadMode === 'drive'
                            ? 'bg-[#172B46] text-white'
                            : 'text-[#5C6575] disabled:opacity-40'
                        }`}
                      >
                        Unggah File Drive
                      </button>
                      <button
                        type="button"
                        onClick={() => setDocUploadMode('url')}
                        className={`rounded-full px-3 py-1 transition-colors ${
                          docUploadMode === 'url' ? 'bg-[#172B46] text-white' : 'text-[#5C6575]'
                        }`}
                      >
                        Tautan URL
                      </button>
                    </div>
                  </div>

                  <input
                    type="text"
                    required
                    value={docForm.documentName}
                    onChange={(e) => setDocForm((p) => ({ ...p, documentName: e.target.value }))}
                    placeholder="Nama dokumen..."
                    className="h-10 w-full rounded-xl border border-[#E5DEC9] px-3 text-sm"
                  />

                  <div className="grid gap-3 sm:grid-cols-2">
                    <select
                      value={docForm.category}
                      onChange={(e) =>
                        setDocForm((p) => ({
                          ...p,
                          category: e.target.value as DocumentItem['category'],
                        }))
                      }
                      className="h-10 rounded-xl border border-[#E5DEC9] bg-white px-3 text-xs font-semibold"
                    >
                      <option value="Formulir">Formulir</option>
                      <option value="Administrasi organisasi">Administrasi organisasi</option>
                      <option value="Keanggotaan">Keanggotaan</option>
                      <option value="Surat">Surat</option>
                      <option value="Laporan">Laporan</option>
                      <option value="Materi kegiatan">Materi kegiatan</option>
                    </select>
                    <select
                      value={docVisibility}
                      onChange={(e) =>
                        setDocVisibility(e.target.value as 'publik' | 'internal')
                      }
                      className="h-10 rounded-xl border border-[#E5DEC9] bg-white px-3 text-xs font-semibold"
                    >
                      <option value="publik">Visibilitas: Publik (/unduhan)</option>
                      <option value="internal">Visibilitas: Internal (Khusus Pengurus)</option>
                    </select>
                  </div>

                  {docUploadMode === 'drive' ? (
                    <div className="rounded-xl border border-dashed border-[#C6A46A] bg-[#F8F5ED]/60 p-4 text-xs">
                      <label className="flex cursor-pointer flex-col items-center gap-2 text-center">
                        <Upload className="size-5 text-[#C66B4E]" />
                        <span className="font-semibold text-[#172B46]">
                          {docLocalFile
                            ? `${docLocalFile.name} (${(docLocalFile.size / 1024).toFixed(1)} KB)`
                            : 'Pilih berkas PDF, DOCX, atau XLSX (maks. 8 MB)'}
                        </span>
                        <input
                          type="file"
                          accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.png,.jpg,.jpeg"
                          onChange={(e) => setDocLocalFile(e.target.files?.[0] || null)}
                          className="hidden"
                        />
                      </label>
                    </div>
                  ) : (
                    <div className="grid gap-3 sm:grid-cols-3">
                      <input
                        type="url"
                        required
                        value={docForm.storageUrl}
                        onChange={(e) =>
                          setDocForm((p) => ({ ...p, storageUrl: e.target.value }))
                        }
                        placeholder="Tautan file resmi (Google Drive / URL arsip)"
                        className="h-10 w-full rounded-xl border border-[#E5DEC9] px-3 text-xs sm:col-span-2"
                      />
                      <input
                        type="text"
                        required
                        value={docForm.fileType}
                        onChange={(e) => setDocForm((p) => ({ ...p, fileType: e.target.value }))}
                        placeholder="Format (PDF, DOCX)"
                        className="h-10 rounded-xl border border-[#E5DEC9] px-3 text-xs"
                      />
                    </div>
                  )}

                  <textarea
                    rows={2}
                    value={docForm.description}
                    onChange={(e) => setDocForm((p) => ({ ...p, description: e.target.value }))}
                    placeholder="Keterangan singkat dokumen..."
                    className="w-full rounded-xl border border-[#E5DEC9] p-3 text-xs"
                  />
                  <button
                    type="submit"
                    disabled={uploadingDriveDoc}
                    className="inline-flex min-h-[42px] items-center gap-2 rounded-full bg-[#C66B4E] px-5 py-2 text-xs font-bold text-white hover:bg-[#8A3D24] disabled:opacity-50"
                  >
                    {uploadingDriveDoc
                      ? 'Mengunggah ke Drive...'
                      : docUploadMode === 'drive'
                      ? 'Unggah ke Google Drive Server'
                      : 'Tambahkan Dokumen'}
                  </button>
                </form>

                <div className="glass-panel rounded-[1.5rem] p-6">
                  <h3 className="font-serif text-xl text-[#172B46]">
                    Dokumen Aktif (
                    {activeBackend === 'supabase' ? internalDocuments.length : documents.length})
                  </h3>
                  <div className="mt-4 max-h-[460px] space-y-2.5 overflow-y-auto pr-1">
                    {(activeBackend === 'supabase' ? internalDocuments : documents).map((d) => {
                      const isInternal = d.visibility === 'internal';
                      return (
                        <div
                          key={d.id}
                          className="flex flex-col justify-between gap-2 rounded-xl border border-[#E5DEC9] bg-[#F8F5ED]/60 p-3 text-xs sm:flex-row sm:items-center"
                        >
                          <div className="min-w-0">
                            <p className="truncate font-semibold text-[#172B46]">
                              {d.documentName}
                            </p>
                            <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-[#5C6575]">
                              <span>
                                {d.category} · {d.fileType}
                              </span>
                              <span
                                className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                                  isInternal
                                    ? 'bg-[#C66B4E]/15 text-[#8C4A32]'
                                    : 'bg-[#536B59]/15 text-[#2E4735]'
                                }`}
                              >
                                {isInternal ? (
                                  <Lock className="size-2.5" />
                                ) : (
                                  <Eye className="size-2.5" />
                                )}
                                {isInternal ? 'Internal' : 'Publik'}
                              </span>
                              {d.sourceStorage === 'google_drive' && (
                                <span className="rounded-full bg-[#172B46]/10 px-2 py-0.5 text-[10px] font-semibold text-[#172B46]">
                                  Drive Server
                                </span>
                              )}
                            </div>
                          </div>
                          <div className="flex shrink-0 items-center gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                handlePortalDocumentDownload(
                                  d,
                                  resolveSecretariatAddress(portalSettings?.secretariatAddress)
                                )
                                  .then((res) => {
                                    if (!res.ok && res.error) notify('error', res.error);
                                  })
                                  .catch((err: unknown) =>
                                    notify(
                                      'error',
                                      err instanceof Error ? err.message : 'Gagal mengunduh.'
                                    )
                                  )
                              }
                              className="inline-flex h-8 items-center gap-1 rounded-full border border-[#E5DEC9] bg-white px-3 text-[11px] font-semibold text-[#172B46] hover:border-[#C66B4E]"
                            >
                              <Download className="size-3" /> Uji
                            </button>
                            {activeBackend === 'supabase' && (
                              <button
                                type="button"
                                disabled={busyToggleDocId === d.id}
                                onClick={() => handleToggleDocVisibility(d)}
                                className="inline-flex h-8 items-center rounded-full border border-[#E5DEC9] bg-white px-2.5 text-[11px] font-semibold text-[#5C6575] hover:text-[#172B46] disabled:opacity-50"
                              >
                                {isInternal ? 'Publikasikan' : 'Jadikan Internal'}
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => setDeleteTarget({ kind: 'document', item: d })}
                              aria-label="Hapus dokumen"
                              className="grid size-8 place-items-center rounded-full text-[#8C4A32] hover:bg-[#C66B4E]/10 hover:text-[#172B46]"
                            >
                              <Trash2 className="size-4" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 13: PENGATURAN WEBSITE */}
          {tab === 'pengaturan' && (
            <form
              onSubmit={handleSaveSettings}
              className="glass-panel-solid max-w-2xl space-y-4 rounded-[1.5rem] p-6"
            >
              <div>
                <h2 className="font-serif text-2xl text-[#172B46]">Pengaturan Website &amp; Identitas</h2>
                <p className="mt-1 text-xs text-[#5C6575]">
                  Perubahan pada nama portal, alamat sekretariat, pimpinan aktif, dan pengumuman
                  segera tampil di seluruh portal.
                </p>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-bold text-[#172B46]">Judul Portal</label>
                  <input
                    type="text"
                    required
                    value={settingsForm.portalTitle}
                    onChange={(e) =>
                      setSettingsForm((p) => ({ ...p, portalTitle: e.target.value }))
                    }
                    className="mt-1 h-10 w-full rounded-xl border border-[#E5DEC9] px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#172B46]">Nama Organisasi</label>
                  <input
                    type="text"
                    required
                    value={settingsForm.organizationName}
                    onChange={(e) =>
                      setSettingsForm((p) => ({ ...p, organizationName: e.target.value }))
                    }
                    className="mt-1 h-10 w-full rounded-xl border border-[#E5DEC9] px-3 text-sm"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-[#172B46]">
                    Alamat Sekretariat
                  </label>
                  <input
                    type="text"
                    required
                    value={settingsForm.secretariatAddress}
                    onChange={(e) =>
                      setSettingsForm((p) => ({ ...p, secretariatAddress: e.target.value }))
                    }
                    className="mt-1 h-10 w-full rounded-xl border border-[#E5DEC9] px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#172B46]">Ketua Aktif</label>
                  <input
                    type="text"
                    value={settingsForm.chairpersonName}
                    onChange={(e) =>
                      setSettingsForm((p) => ({ ...p, chairpersonName: e.target.value }))
                    }
                    className="mt-1 h-10 w-full rounded-xl border border-[#E5DEC9] px-3 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#172B46]">Sekretaris Aktif</label>
                  <input
                    type="text"
                    value={settingsForm.secretaryName}
                    onChange={(e) =>
                      setSettingsForm((p) => ({ ...p, secretaryName: e.target.value }))
                    }
                    className="mt-1 h-10 w-full rounded-xl border border-[#E5DEC9] px-3 text-xs"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-[#172B46]">Bendahara Aktif</label>
                  <input
                    type="text"
                    value={settingsForm.treasurerName}
                    onChange={(e) =>
                      setSettingsForm((p) => ({ ...p, treasurerName: e.target.value }))
                    }
                    className="mt-1 h-10 w-full rounded-xl border border-[#E5DEC9] px-3 text-xs"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-[#172B46]">
                    Pita Pengumuman Resmi (kosongkan jika tidak ditampilkan)
                  </label>
                  <input
                    type="text"
                    value={settingsForm.announcementBanner}
                    onChange={(e) =>
                      setSettingsForm((p) => ({ ...p, announcementBanner: e.target.value }))
                    }
                    placeholder="Contoh: Pemutakhiran data semester genap dibuka hingga akhir bulan."
                    className="mt-1 h-10 w-full rounded-xl border border-[#E5DEC9] px-3 text-xs"
                  />
                </div>
              </div>
              <button
                type="submit"
                className="rounded-full bg-[#172B46] px-6 py-2.5 text-xs font-bold text-white"
              >
                Simpan Pengaturan Website
              </button>
            </form>
          )}

          {/* TAB 14: DRIVE & SHEETS WORKSPACE */}
          {tab === 'workspace' && <WorkspaceAdminTab />}

          {/* TAB 15: LOG AKTIVITAS */}
          {tab === 'aktivitas' && (
            <div className="glass-panel-solid rounded-[1.5rem] p-6">
              <div className="flex items-center gap-2">
                <History className="size-5 text-[#C66B4E]" />
                <h2 className="font-serif text-2xl text-[#172B46]">Catatan Aktivitas Pengurus</h2>
              </div>
              {activityLogs.length === 0 ? (
                <p className="mt-4 text-sm text-[#5C6575]">Belum ada catatan aktivitas tercatat.</p>
              ) : (
                <div className="mt-5 divide-y divide-[#E5DEC9] text-xs">
                  {activityLogs.map((log) => (
                    <div key={log.id} className="py-3">
                      <div className="flex flex-wrap justify-between gap-2 font-semibold text-[#172B46]">
                        <span>{log.activityType}</span>
                        <span className="text-[#8C96A3]">
                          {log.adminEmail} · {formatTimestamp(log.activityTime)}
                        </span>
                      </div>
                      <p className="mt-1 text-[#5C6575]">{log.summary}</p>
                    </div>
                  ))}
                  </div>
                )}
              </div>
            )}
            </motion.div>
          </AnimatePresence>
        </div>
      </div>

      {/* Add/Edit Member Modal */}
      {memberFormOpen && (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-[#172B46]/70 p-3 sm:p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleSaveMember}
            className="glass-panel-solid w-full max-w-lg space-y-4 rounded-[1.5rem] p-4 shadow-2xl sm:p-6"
          >
            <div className="flex items-center justify-between gap-2 border-b border-[#E5DEC9] pb-3">
              <h3 className="font-serif text-lg text-[#172B46] sm:text-xl">
                {editingMember ? 'Ubah & Verifikasi Anggota' : 'Tambah Anggota Baru'}
              </h3>
              <button
                type="button"
                onClick={() => setMemberFormOpen(false)}
                aria-label="Tutup jendela anggota"
                className="grid size-11 shrink-0 place-items-center rounded-full border border-[#E5DEC9] text-[#5C6575] hover:text-[#172B46]"
              >
                <X className="size-4" />
              </button>
            </div>
            <div className="max-h-[70dvh] space-y-3 overflow-y-auto pr-1">
              {liveEditingMember && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E5DEC9] bg-[#F8F5ED]/70 p-3 text-xs">
                  <div className="flex items-center gap-3">
                    <MemberAvatar
                      memberId={liveEditingMember.id}
                      fullName={liveEditingMember.fullName}
                      photoUrl={liveEditingMember.photoUrl}
                      size="lg"
                    />
                    <div>
                      <p className="font-bold text-[#172B46]">Foto Profil Anggota</p>
                      <p className="text-[11px] text-[#5C6575]">
                        {liveEditingMember.photoUrl
                          ? 'Foto khusus tersimpan'
                          : 'Avatar ilustrasi otomatis'}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={adminPhotoSaving}
                      onClick={() => setAdminPhotoCropOpen(true)}
                      className="inline-flex h-8 items-center gap-1 rounded-full bg-[#172B46] px-3.5 text-[11px] font-bold text-white hover:bg-[#C66B4E] disabled:opacity-50"
                    >
                      <Camera className="size-3" />
                      {liveEditingMember.photoUrl ? 'Ganti Foto' : 'Upload Foto'}
                    </button>
                    {liveEditingMember.photoUrl && (
                      <button
                        type="button"
                        disabled={adminPhotoSaving}
                        onClick={handleAdminDeletePhoto}
                        className="inline-flex h-8 items-center gap-1 rounded-full border border-[#C66B4E]/40 px-3 text-[11px] font-semibold text-[#8C4A32] hover:bg-[#C66B4E]/10 disabled:opacity-50"
                      >
                        <Trash2 className="size-3" /> Hapus
                      </button>
                    )}
                  </div>
                </div>
              )}
              <div>
                <label className="block text-[11px] font-bold text-[#172B46]">
                  Nama Lengkap &amp; Gelar
                </label>
                <input
                  type="text"
                  required
                  value={memberForm.fullName}
                  onChange={(e) => setMemberForm((p) => ({ ...p, fullName: e.target.value }))}
                  placeholder="Nama lengkap & gelar"
                  className="mt-1 h-10 w-full rounded-xl border border-[#E5DEC9] px-3 text-sm"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-[#172B46]">Asal Sekolah</label>
                <input
                  type="text"
                  required
                  value={memberForm.schoolName}
                  onChange={(e) => setMemberForm((p) => ({ ...p, schoolName: e.target.value }))}
                  placeholder="Asal sekolah (atau '-' jika belum ada)"
                  className="mt-1 h-10 w-full rounded-xl border border-[#E5DEC9] px-3 text-sm"
                />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-bold text-[#172B46]">
                    Jabatan Organisasi
                  </label>
                  <select
                    value={memberForm.positionName}
                    onChange={(e) => {
                      const nextPos = e.target.value;
                      setMemberForm((p) => ({
                        ...p,
                        positionName: nextPos,
                        divisionName: deriveDivisionFromPosition(nextPos),
                      }));
                    }}
                    className="mt-1 h-10 w-full rounded-xl border border-[#E5DEC9] bg-white px-3 text-xs"
                  >
                    {POSITION_OPTIONS.map((pos) => (
                      <option key={pos} value={pos}>
                        {pos}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-bold text-[#172B46]">
                    Bidang Kepengurusan
                  </label>
                  <select
                    value={memberForm.divisionName}
                    onChange={(e) => setMemberForm((p) => ({ ...p, divisionName: e.target.value }))}
                    className="mt-1 h-10 w-full rounded-xl border border-[#E5DEC9] bg-white px-3 text-xs"
                  >
                    {DIVISION_OPTIONS.map((div) => (
                      <option key={div || 'none'} value={div}>
                        {div || 'Tidak ada (Keanggotaan Umum)'}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-[#172B46]">
                    Status Keanggotaan MGMP
                  </label>
                  <select
                    value={memberForm.organizationStatus}
                    onChange={(e) =>
                      setMemberForm((p) => ({ ...p, organizationStatus: e.target.value }))
                    }
                    className="mt-1 h-10 w-full rounded-xl border border-[#E5DEC9] bg-white px-3 text-xs"
                  >
                    {ORG_STATUS_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-[#172B46]">
                    Status Verifikasi
                  </label>
                  <select
                    value={memberForm.verificationStatus}
                    onChange={(e) =>
                      setMemberForm((p) => ({
                        ...p,
                        verificationStatus: e.target.value as MemberPublic['verificationStatus'],
                      }))
                    }
                    className="mt-1 h-10 w-full rounded-xl border border-[#E5DEC9] bg-white px-3 text-xs"
                  >
                    <option value="Disetujui">Disetujui</option>
                    <option value="Menunggu verifikasi">Menunggu verifikasi</option>
                    <option value="Perlu perbaikan">Perlu perbaikan</option>
                    <option value="Belum diperbarui">Belum diperbarui</option>
                    <option value="Ditolak">Ditolak</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-[#172B46]">
                    Status Kepegawaian
                  </label>
                  <select
                    value={memberForm.employmentStatus}
                    onChange={(e) =>
                      setMemberForm((p) => ({ ...p, employmentStatus: e.target.value }))
                    }
                    className="mt-1 h-10 w-full rounded-xl border border-[#E5DEC9] bg-white px-3 text-xs"
                  >
                    <option value="Belum tersedia">Belum tersedia</option>
                    <option value="PNS">PNS</option>
                    <option value="PPPK">PPPK</option>
                    <option value="GTY / Honorer">GTY / Honorer</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-[#172B46]">
                    Status Keaktifan
                  </label>
                  <select
                    value={memberForm.membershipStatus}
                    onChange={(e) =>
                      setMemberForm((p) => ({ ...p, membershipStatus: e.target.value }))
                    }
                    className="mt-1 h-10 w-full rounded-xl border border-[#E5DEC9] bg-white px-3 text-xs"
                  >
                    <option value="Belum diperbarui">Belum diperbarui</option>
                    <option value="AKTIF">AKTIF</option>
                    <option value="TIDAK AKTIF">TIDAK AKTIF</option>
                    <option value="CUTI / TUGAS BELAJAR">CUTI / TUGAS BELAJAR</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-[#172B46]">
                    Telepon (Privat)
                  </label>
                  <input
                    type="text"
                    value={memberForm.phone}
                    onChange={(e) => setMemberForm((p) => ({ ...p, phone: e.target.value }))}
                    placeholder="Nomor telepon (privat)"
                    className="mt-1 h-10 w-full rounded-xl border border-[#E5DEC9] px-3 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-[#172B46]">
                    Email (Privat)
                  </label>
                  <input
                    type="email"
                    value={memberForm.email}
                    onChange={(e) => setMemberForm((p) => ({ ...p, email: e.target.value }))}
                    placeholder="Email (privat)"
                    className="mt-1 h-10 w-full rounded-xl border border-[#E5DEC9] px-3 text-xs"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-bold text-[#172B46]">
                    Catatan Pengurus (Privat)
                  </label>
                  <input
                    type="text"
                    value={memberForm.notes}
                    onChange={(e) => setMemberForm((p) => ({ ...p, notes: e.target.value }))}
                    placeholder="Catatan verifikasi lintas dokumen / admin..."
                    className="mt-1 h-10 w-full rounded-xl border border-[#E5DEC9] px-3 text-xs"
                  />
                </div>
              </div>
            </div>
            <button
              type="submit"
              className="h-11 w-full rounded-full bg-[#172B46] text-xs font-bold text-white"
            >
              Simpan Perubahan Anggota
            </button>
          </form>
        </div>
      )}

      {/* Universal Delete Confirmation Dialog */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-[#172B46]/70 p-3 sm:p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="glass-panel-solid w-full max-w-md rounded-2xl p-4 shadow-xl sm:p-6">
            <h3 className="font-serif text-xl text-[#172B46]">Konfirmasi Penghapusan</h3>
            <p className="mt-2 text-sm text-[#5C6575]">
              Apakah Anda yakin ingin menghapus{' '}
              <strong>
                {deleteTarget.kind === 'member'
                  ? deleteTarget.item.fullName
                  : deleteTarget.kind === 'content'
                  ? deleteTarget.item.title
                  : deleteTarget.kind === 'document'
                  ? deleteTarget.item.documentName
                  : `kehadiran ${deleteTarget.item.memberName}`}
              </strong>
              ? Tindakan ini akan dicatat pada log aktivitas pengurus.
            </p>
            <div className="mt-6 flex flex-wrap justify-end gap-2 sm:gap-3">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="min-h-[44px] rounded-full border border-[#E5DEC9] px-4 text-xs font-semibold"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="min-h-[44px] rounded-full bg-[#8C4A32] px-5 text-xs font-bold text-white"
              >
                Ya, Hapus Data
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Signature Preview Modal */}
      {previewSig && (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-[#172B46]/70 p-3 sm:p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="glass-panel-solid w-full max-w-md rounded-2xl p-4 shadow-2xl sm:p-6">
            <div className="flex items-start justify-between gap-2 border-b border-[#E5DEC9] pb-3">
              <div className="min-w-0">
                <h3 className="truncate font-serif text-xl text-[#172B46]">{previewSig.memberName}</h3>
                <p className="text-xs text-[#5C6575]">
                  {previewSig.activityTitle} · {previewSig.schoolName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewSig(null)}
                aria-label="Tutup pratinjau tanda tangan"
                className="grid size-11 shrink-0 place-items-center rounded-full border border-[#E5DEC9] text-[#5C6575] hover:text-[#172B46]"
              >
                <X className="size-4" />
              </button>
            </div>
            <div className="mt-4 rounded-xl border border-[#E5DEC9] bg-white p-4">
              <img
                src={previewSig.dataUrl}
                alt={`Tanda tangan ${previewSig.memberName}`}
                className="mx-auto max-h-48 object-contain"
              />
            </div>
          </div>
        </div>
      )}

      {/* Edit School Modal */}
      {editingSchool && (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-[#172B46]/70 p-3 sm:p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="glass-panel-solid w-full max-w-md space-y-4 rounded-2xl p-4 shadow-xl sm:p-6">
            <h3 className="font-serif text-xl text-[#172B46]">Kelola Data Sekolah</h3>
            <input
              type="text"
              value={schoolForm.schoolName}
              onChange={(e) => setSchoolForm((p) => ({ ...p, schoolName: e.target.value }))}
              className="h-10 w-full rounded-xl border border-[#E5DEC9] px-3 text-sm"
            />
            <input
              type="text"
              value={schoolForm.district}
              onChange={(e) => setSchoolForm((p) => ({ ...p, district: e.target.value }))}
              placeholder="Kecamatan di Kota Tangerang Selatan"
              className="h-10 w-full rounded-xl border border-[#E5DEC9] px-3 text-sm"
            />
            <select
              value={schoolForm.verificationStatus}
              onChange={(e) =>
                setSchoolForm((p) => ({ ...p, verificationStatus: e.target.value }))
              }
              className="h-10 w-full rounded-xl border border-[#E5DEC9] bg-white px-3 text-xs"
            >
              <option value="Disetujui">Disetujui</option>
              <option value="Menunggu verifikasi">Menunggu verifikasi</option>
              <option value="Belum diperbarui">Belum diperbarui</option>
            </select>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingSchool(null)}
                className="rounded-full border border-[#E5DEC9] px-4 py-2 text-xs"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => {
                  const fn =
                    activeBackend === 'supabase' ? updateSchoolInSupabase : updateSchoolByAdmin;
                  fn({
                    schoolId: editingSchool.id,
                    ...schoolForm,
                    adminUid: user.uid,
                    adminEmail: user.email || 'admin',
                  })
                    .then(() => refreshPortalData())
                    .then(() => {
                      setEditingSchool(null);
                      notify('success', 'Data sekolah berhasil diperbarui.');
                    });
                }}
                className="rounded-full bg-[#172B46] px-5 py-2 text-xs font-bold text-white"
              >
                Simpan Sekolah
              </button>
            </div>
          </div>
        </div>
      )}

      <DrivePickerModal
        open={drivePickerOpen}
        onClose={() => setDrivePickerOpen(false)}
        onSelectFile={handleDriveExcelPick}
        title="Pilih Berkas Excel Daftar Anggota dari Google Drive"
      />

      <PhotoCropModal
        open={adminPhotoCropOpen && Boolean(liveEditingMember)}
        memberName={liveEditingMember?.fullName || memberForm.fullName || 'Anggota'}
        onClose={() => setAdminPhotoCropOpen(false)}
        onSave={handleAdminSavePhoto}
      />
    </div>
  );
}
