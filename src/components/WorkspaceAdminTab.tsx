import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  ArrowRightLeft,
  CheckCircle2,
  Cloud,
  Database,
  ExternalLink,
  FileSpreadsheet,
  FolderOpen,
  FolderSync,
  HardDriveDownload,
  History,
  KeyRound,
  Loader2,
  Lock,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Upload,
  UserCheck,
} from 'lucide-react';
import { usePortal } from '../context/PortalContext';
import {
  buildSecretariatGoogleMapsUrl,
  OFFICIAL_ORG_IDENTITY,
  resolveSecretariatAddress,
} from '../lib/officialSeedData';
import { deleteDocumentRecord, saveMemberPhoto } from '../lib/firestoreStore';
import {
  checkWorkspaceStatus,
  createDriveBackupSnapshot,
  deleteWorkspaceDriveFile,
  exportDriveFileContent,
  fetchDriveBackupSnapshot,
  initWorkspaceFolders,
  inspectWorkspaceSource,
  listWorkspaceFolderFiles,
  syncMasterSpreadsheet,
  uploadMemberPhotoToDrive,
  uploadWorkspaceDriveFile,
  WorkspaceApiError,
  type WorkspaceDriveFile,
  type WorkspaceInspectEntry,
  type WorkspaceInspectResponse,
} from '../lib/workspaceApi';
import {
  deleteSyncQueueItems,
  deleteWorkspaceDocumentRecord,
  markQueueItemsStatus,
  MASTER_ROOT_FOLDER_NAME,
  MASTER_SPREADSHEET_NAME,
  recordSyncHistory,
  restorePortalFromBackupSnapshot,
  savePublicDocumentWithCustomId,
  saveWorkspaceBackupRecord,
  saveWorkspaceDocumentRecord,
  saveWorkspaceSyncConfig,
  WORKSPACE_FOLDERS,
  type PortalBackupSnapshot,
} from '../lib/workspaceSyncStore';
import type { DocumentItem, WorkspaceFolderKey, WorkspaceSyncConfigRecord } from '../types/portal';

type ConfirmAction =
  | { kind: 'init' }
  | { kind: 'disconnect' }
  | { kind: 'sync'; forceOverwrite: boolean }
  | { kind: 'deleteDriveFile'; fileId: string; fileName: string; linkedDocId?: string; linkedPublicDocId?: string }
  | { kind: 'backup' }
  | { kind: 'restore'; backupName: string; snapshot: PortalBackupSnapshot }
  | { kind: 'migrate' };

interface StagedMigrationFile {
  id: string;
  name: string;
  mimeType: string;
  base64Content: string;
  targetCategory: WorkspaceInspectEntry['targetCategory'];
  parentFolderName: string;
}

const MIGRATION_STEPS = [
  '1. Inisialisasi struktur folder DIREKTORI ANGGOTA & Master Sheets di akun target',
  '2. Unggah berkas hasil bundel Drive lama ke subfolder tujuan (tanpa menghapus Drive lama)',
  '3. Unggah foto profil anggota ke folder FOTO PROFIL ANGGOTA',
  '4. Buat snapshot cadangan JSON ke BACKUP DATABASE & sinkronkan 7 tab Master Sheets',
];

const SYNC_STEPS = [
  '1. Validasi sesi & struktur Master Spreadsheet',
  '2. Pemeriksaan konflik modifikasi Google Drive',
  '3. Penulisan 7 sheet terstruktur & pemformatan header',
  '4. Pencatatan riwayat sinkronisasi',
];

const MASTER_TAB_NAMES = [
  'DATA_ANGGOTA',
  'DATA_PENGURUS',
  'DATA_SEKOLAH',
  'DATA_KEGIATAN',
  'DATA_AGENDA',
  'DATA_PUBLIKASI',
  'KONFIGURASI',
];

function formatDateTime(ts: unknown): string {
  if (!ts) return '-';
  if (typeof ts === 'string') {
    const ms = Date.parse(ts);
    return Number.isFinite(ms) ? new Date(ms).toLocaleString('id-ID') : ts;
  }
  if (typeof ts === 'object' && ts !== null && 'toDate' in ts && typeof (ts as { toDate: () => Date }).toDate === 'function') {
    return (ts as { toDate: () => Date }).toDate().toLocaleString('id-ID');
  }
  return String(ts);
}

function formatBytes(size?: string): string {
  const n = Number(size);
  if (!Number.isFinite(n) || n <= 0) return '-';
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(2)} MB`;
}

function readFileAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Gagal membaca berkas lokal.'));
    reader.readAsDataURL(file);
  });
}

function preserveConfigExtras(cfg: WorkspaceSyncConfigRecord | null) {
  return {
    folderDirektoriAnggotaId: cfg?.folderDirektoriAnggotaId || '',
    folderDatabaseAnggotaId: cfg?.folderDatabaseAnggotaId || '',
    folderFotoProfilId: cfg?.folderFotoProfilId || '',
    folderDokumenAnggotaId: cfg?.folderDokumenAnggotaId || '',
    folderFormulirResmiId: cfg?.folderFormulirResmiId || '',
    folderArsipDataId: cfg?.folderArsipDataId || '',
    folderBackupDatabaseId: cfg?.folderBackupDatabaseId || '',
    targetStorageEmail: cfg?.targetStorageEmail || OFFICIAL_ORG_IDENTITY.driveStorageEmail,
    oldRootFolderId: cfg?.oldRootFolderId || '',
    oldConnectedEmail: cfg?.oldConnectedEmail || '',
    migrationStatus: cfg?.migrationStatus || '',
    lastMigratedAt: cfg?.lastMigratedAt || '',
    migrationSummary: cfg?.migrationSummary || '',
  };
}

export function WorkspaceAdminTab() {
  const {
    user,
    driveAccessToken,
    members,
    memberPhotos,
    schools,
    allContentItems,
    documents,
    portalSettings,
    workspaceConfig,
    syncQueue,
    syncHistory,
    workspaceDocs,
    workspaceBackups,
    reconnectWorkspace,
    disconnectWorkspaceToken,
    notify,
  } = usePortal();

  const [busyInit, setBusyInit] = useState(false);
  const [busySync, setBusySync] = useState(false);
  const [syncStepIndex, setSyncStepIndex] = useState<number>(-1);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [conflictInfo, setConflictInfo] = useState<{
    driveModifiedTime: string;
    lastSyncedAt: string;
    spreadsheetUrl: string;
  } | null>(null);

  const [selectedFolderKey, setSelectedFolderKey] = useState<WorkspaceFolderKey>('03_PROPOSAL_PROGRAM_KERJA');
  const [driveFiles, setDriveFiles] = useState<WorkspaceDriveFile[]>([]);
  const [loadingFiles, setLoadingFiles] = useState(false);
  const [filesError, setFilesError] = useState<string | null>(null);

  // Upload state
  const [uploadFolderKey, setUploadFolderKey] = useState<WorkspaceFolderKey>('03_PROPOSAL_PROGRAM_KERJA');
  const [uploadVisibility, setUploadVisibility] = useState<'Internal' | 'Publik'>('Internal');
  const [uploadCategory, setUploadCategory] = useState<DocumentItem['category']>('Administrasi organisasi');
  const [uploadName, setUploadName] = useState('');
  const [uploadDescription, setUploadDescription] = useState('');
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [busyUpload, setBusyUpload] = useState(false);

  // Backup/Restore state
  const [busyBackup, setBusyBackup] = useState(false);
  const [loadingRestoreId, setLoadingRestoreId] = useState<string | null>(null);
  const [busyRestore, setBusyRestore] = useState(false);

  // Confirmation modal state
  const [confirmAction, setConfirmAction] = useState<ConfirmAction | null>(null);

  // Google Drive switch & migration state
  const [verifiedDriveEmail, setVerifiedDriveEmail] = useState<string>('');
  const [sourceAudit, setSourceAudit] = useState<WorkspaceInspectResponse | null>(null);
  const [busyInspect, setBusyInspect] = useState(false);
  const [busyStageBundle, setBusyStageBundle] = useState(false);
  const [stagedFiles, setStagedFiles] = useState<StagedMigrationFile[]>([]);
  const [stagedOldRootId, setStagedOldRootId] = useState<string>('');
  const [stagedOldEmail, setStagedOldEmail] = useState<string>('');
  const [busyMigrate, setBusyMigrate] = useState(false);
  const [migrationStepIndex, setMigrationStepIndex] = useState<number>(-1);
  const [migrationReport, setMigrationReport] = useState<string | null>(null);

  const pendingItems = useMemo(
    () => syncQueue.filter((q) => q.status !== 'synced'),
    [syncQueue]
  );

  const targetStorageEmail =
    workspaceConfig?.targetStorageEmail || OFFICIAL_ORG_IDENTITY.driveStorageEmail;
  const activeDriveEmail = verifiedDriveEmail || workspaceConfig?.connectedEmail || '';
  const isTargetEmailActive =
    Boolean(driveAccessToken) &&
    activeDriveEmail.trim().toLowerCase() === targetStorageEmail.trim().toLowerCase();

  const selectedFolderMeta = useMemo(
    () => WORKSPACE_FOLDERS.find((f) => f.key === selectedFolderKey) || WORKSPACE_FOLDERS[0],
    [selectedFolderKey]
  );

  const activeFolderId = workspaceConfig?.[selectedFolderMeta.configField] || '';

  const loadDriveFolderFiles = useCallback(async () => {
    if (!activeFolderId || !driveAccessToken) {
      setDriveFiles([]);
      return;
    }
    setLoadingFiles(true);
    setFilesError(null);
    try {
      const res = await listWorkspaceFolderFiles(activeFolderId);
      setDriveFiles(res.files);
    } catch (err) {
      const msg =
        err instanceof WorkspaceApiError
          ? err.message
          : 'Gagal memuat daftar berkas Google Drive.';
      setFilesError(msg);
    } finally {
      setLoadingFiles(false);
    }
  }, [activeFolderId, driveAccessToken]);

  useEffect(() => {
    loadDriveFolderFiles();
  }, [loadDriveFolderFiles]);

  useEffect(() => {
    if (!driveAccessToken) {
      setVerifiedDriveEmail('');
      return;
    }
    let cancelled = false;
    checkWorkspaceStatus()
      .then((st) => {
        if (!cancelled && st.email) {
          setVerifiedDriveEmail(st.email);
        }
      })
      .catch(() => {
        // Silent; user can click Periksa Koneksi manually
      });
    return () => {
      cancelled = true;
    };
  }, [driveAccessToken]);

  const handleInitStructure = async () => {
    if (!user) return;
    setConfirmAction(null);
    setBusyInit(true);
    try {
      const res = await initWorkspaceFolders();
      await saveWorkspaceSyncConfig({
        ...preserveConfigExtras(workspaceConfig),
        rootFolderId: res.rootFolderId,
        rootFolderName: res.rootFolderName,
        rootFolderUrl: res.rootFolderUrl,
        ...res.folders,
        ...(res.direktoriFolders || {}),
        masterSpreadsheetId: res.masterSpreadsheetId,
        masterSpreadsheetUrl: res.masterSpreadsheetUrl,
        connectedEmail: res.connectedEmail || verifiedDriveEmail || user.email || '',
        targetStorageEmail,
        lastSyncedAt: workspaceConfig?.lastSyncedAt || '',
        lastSyncedSummary:
          workspaceConfig?.lastSyncedSummary ||
          'Struktur folder DIREKTORI ANGGOTA & 02–08 siap digunakan.',
        updatedBy: user.email || 'admin',
      });
      await recordSyncHistory({
        operationType: 'INIT_WORKSPACE',
        status: 'success',
        itemCount: 13,
        summary: `Inisialisasi folder "${res.rootFolderName}" (DIREKTORI ANGGOTA + 02–08) beserta Master Spreadsheet berhasil.`,
        adminUid: user.uid,
        adminEmail: user.email || 'admin',
      });
      notify(
        'success',
        'Struktur folder Google Drive (DIREKTORI ANGGOTA & 02–08) + Master Spreadsheet siap digunakan.'
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal menginisialisasi folder Google Drive.';
      notify('error', msg);
    } finally {
      setBusyInit(false);
    }
  };

  const buildSyncSnapshotPayload = () => {
    const schoolMemberCounts = new Map<string, number>();
    for (const m of members) {
      schoolMemberCounts.set(m.schoolId, (schoolMemberCounts.get(m.schoolId) || 0) + 1);
    }

    const officers = members.filter(
      (m) => m.positionName !== 'Anggota MGMP' && m.positionName !== 'Anggota'
    );
    const activities = allContentItems.filter((c) => c.contentType === 'kegiatan');
    const programs = allContentItems.filter((c) => c.contentType === 'program');
    const publications = allContentItems.filter(
      (c) => c.contentType === 'berita' || c.contentType === 'dokumentasi' || c.contentType === 'profil'
    );

    return {
      members: members.map((m) => ({
        id: m.id,
        sourceNumber: m.sourceNumber,
        fullName: m.fullName,
        schoolName: m.schoolName,
        positionName: m.positionName,
        divisionName: m.divisionName || '',
        organizationStatus: m.organizationStatus || 'Anggota MGMP',
        employmentStatus: m.employmentStatus,
        membershipStatus: m.membershipStatus,
        verificationStatus: m.verificationStatus,
        dataOrigin: m.dataOrigin,
        hasSourceConflict: Boolean(m.hasSourceConflict),
      })),
      officers: officers.map((o) => ({
        id: o.id,
        fullName: o.fullName,
        positionName: o.positionName,
        divisionName: o.divisionName || '',
        organizationStatus: o.organizationStatus || '',
        schoolName: o.schoolName,
        verificationStatus: o.verificationStatus,
      })),
      schools: schools.map((s) => ({
        id: s.id,
        schoolName: s.schoolName,
        province: s.province,
        city: s.city,
        district: s.district,
        memberCount: schoolMemberCounts.get(s.id) || 0,
        verificationStatus: s.verificationStatus,
      })),
      activities: activities.map((a) => ({
        id: a.id,
        title: a.title,
        category: a.category,
        eventDate: a.eventDate,
        eventTime: a.eventTime || '',
        location: a.location,
        picName: a.picName || '',
        statusLabel: a.statusLabel,
        publicationStatus: a.publicationStatus,
      })),
      programs: programs.map((p) => ({
        id: p.id,
        title: p.title,
        category: p.category,
        eventDate: p.eventDate,
        picName: p.picName || '',
        goalText: p.goalText || '',
        content: p.content,
        statusLabel: p.statusLabel,
        publicationStatus: p.publicationStatus,
      })),
      publications: publications.map((pub) => ({
        id: pub.id,
        contentType: pub.contentType,
        title: pub.title,
        category: pub.category,
        eventDate: pub.eventDate,
        author: pub.author,
        publicationStatus: pub.publicationStatus,
      })),
      settings: {
        portalTitle: portalSettings?.portalTitle || OFFICIAL_ORG_IDENTITY.portalName,
        organizationName:
          portalSettings?.organizationName || OFFICIAL_ORG_IDENTITY.organizationFull,
        secretariatAddress: resolveSecretariatAddress(portalSettings?.secretariatAddress),
        secretariatMapsUrl: buildSecretariatGoogleMapsUrl(portalSettings?.secretariatAddress),
        chairpersonName:
          portalSettings?.chairpersonName || OFFICIAL_ORG_IDENTITY.defaultChairName,
        secretaryName:
          portalSettings?.secretaryName || OFFICIAL_ORG_IDENTITY.defaultSecretaryName,
        treasurerName:
          portalSettings?.treasurerName || OFFICIAL_ORG_IDENTITY.defaultTreasurerName,
        announcementBanner: portalSettings?.announcementBanner || '',
      },
    };
  };

  const executeSync = async (forceOverwrite: boolean) => {
    if (!user || !workspaceConfig?.masterSpreadsheetId) return;
    setConfirmAction(null);
    setConflictInfo(null);
    setSyncError(null);
    setBusySync(true);
    setSyncStepIndex(0);

    try {
      setSyncStepIndex(1);
      const payload = buildSyncSnapshotPayload();
      setSyncStepIndex(2);

      const res = await syncMasterSpreadsheet({
        spreadsheetId: workspaceConfig.masterSpreadsheetId,
        lastSyncedAt: workspaceConfig.lastSyncedAt || '',
        forceOverwrite,
        payload,
      });

      setSyncStepIndex(3);
      const syncedSummary = `Sinkronisasi ${res.counts.members} anggota, ${res.counts.officers} pengurus, ${res.counts.schools} sekolah, ${res.counts.activities} kegiatan, ${res.counts.programs} agenda.`;
      await saveWorkspaceSyncConfig({
        ...preserveConfigExtras(workspaceConfig),
        rootFolderId: workspaceConfig.rootFolderId,
        rootFolderName: workspaceConfig.rootFolderName,
        rootFolderUrl: workspaceConfig.rootFolderUrl,
        folder01DatabaseId: workspaceConfig.folder01DatabaseId,
        folder02ProfilId: workspaceConfig.folder02ProfilId,
        folder03ProposalId: workspaceConfig.folder03ProposalId,
        folder04KegiatanId: workspaceConfig.folder04KegiatanId,
        folder05PublikasiId: workspaceConfig.folder05PublikasiId,
        folder06SuratId: workspaceConfig.folder06SuratId,
        folder07PerangkatId: workspaceConfig.folder07PerangkatId,
        folder08ArsipId: workspaceConfig.folder08ArsipId,
        masterSpreadsheetId: workspaceConfig.masterSpreadsheetId,
        masterSpreadsheetUrl: res.spreadsheetUrl,
        connectedEmail: verifiedDriveEmail || workspaceConfig.connectedEmail || user.email || '',
        lastSyncedAt: res.syncedAt,
        lastSyncedSummary: syncedSummary,
        updatedBy: user.email || 'admin',
      });

      if (pendingItems.length > 0) {
        await markQueueItemsStatus(pendingItems, 'synced', '');
      }

      await recordSyncHistory({
        operationType: forceOverwrite ? 'SYNC_FORCE_OVERWRITE' : 'SYNC_SHEETS',
        status: 'success',
        itemCount: pendingItems.length || res.counts.members,
        summary: syncedSummary,
        adminUid: user.uid,
        adminEmail: user.email || 'admin',
      });

      notify('success', 'Master Google Sheets (7 tab) berhasil disinkronkan.');
    } catch (err) {
      if (err instanceof WorkspaceApiError && err.status === 409 && err.code === 'SYNC_CONFLICT') {
        const details = err.details || {};
        setConflictInfo({
          driveModifiedTime: String(details.driveModifiedTime || ''),
          lastSyncedAt: String(details.lastSyncedAt || ''),
          spreadsheetUrl: String(
            details.spreadsheetUrl || workspaceConfig.masterSpreadsheetUrl || ''
          ),
        });
        if (pendingItems.length > 0) {
          await markQueueItemsStatus(pendingItems, 'conflict', err.message);
        }
        await recordSyncHistory({
          operationType: 'SYNC_SHEETS',
          status: 'conflict',
          itemCount: pendingItems.length,
          summary: 'Sinkronisasi ditahan karena terdapat perubahan langsung di Google Sheets.',
          errorMessage: err.message,
          adminUid: user.uid,
          adminEmail: user.email || 'admin',
        });
      } else {
        const msg = err instanceof Error ? err.message : 'Gagal menyinkronkan ke Google Sheets.';
        setSyncError(msg);
        if (pendingItems.length > 0) {
          await markQueueItemsStatus(pendingItems, 'error', msg);
        }
        await recordSyncHistory({
          operationType: 'SYNC_SHEETS',
          status: 'error',
          itemCount: pendingItems.length,
          summary: 'Gagal menjalankan sinkronisasi Master Google Sheets.',
          errorMessage: msg,
          adminUid: user.uid,
          adminEmail: user.email || 'admin',
        });
        notify('error', msg);
      }
    } finally {
      setBusySync(false);
      setSyncStepIndex(-1);
    }
  };

  const handleUploadDocument = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !workspaceConfig || !uploadFile) return;

    const targetMeta = WORKSPACE_FOLDERS.find((f) => f.key === uploadFolderKey);
    const targetFolderId = targetMeta ? workspaceConfig[targetMeta.configField] : '';
    if (!targetFolderId) {
      notify('error', 'Folder tujuan Google Drive belum diinisialisasi.');
      return;
    }
    if (uploadFile.size > 8 * 1024 * 1024) {
      notify('error', 'Ukuran berkas maksimal adalah 8 MB.');
      return;
    }

    setBusyUpload(true);
    try {
      const base64Content = await readFileAsBase64(uploadFile);
      const finalName = uploadName.trim() || uploadFile.name;
      const res = await uploadWorkspaceDriveFile({
        folderId: targetFolderId,
        fileName: uploadFile.name,
        mimeType: uploadFile.type || 'application/octet-stream',
        base64Content,
        visibility: uploadVisibility,
      });

      const webUrl =
        res.file.webViewLink || `https://drive.google.com/file/d/${res.file.id}/view`;
      const ext = (uploadFile.name.split('.').pop() || 'FILE').toUpperCase().slice(0, 10);
      const sizeStr = formatBytes(String(uploadFile.size));

      let publicDocumentId = '';
      if (uploadVisibility === 'Publik') {
        publicDocumentId = await savePublicDocumentWithCustomId({
          documentName: finalName,
          category: uploadCategory,
          description:
            uploadDescription.trim() ||
            `Diunggah dari Google Drive folder ${uploadFolderKey}.`,
          storageUrl: webUrl,
          fileType: ext,
          fileSize: sizeStr,
          adminEmail: user.email || 'admin',
        });
      }

      await saveWorkspaceDocumentRecord({
        documentName: finalName,
        folderKey: uploadFolderKey,
        folderName: uploadFolderKey,
        visibility: uploadVisibility,
        description: uploadDescription.trim(),
        driveFileId: res.file.id,
        driveWebViewLink: webUrl,
        publicDocumentId,
        mimeType: res.file.mimeType,
        fileSize: sizeStr,
        uploadedBy: user.email || 'admin',
      });

      await recordSyncHistory({
        operationType: 'UPLOAD_DRIVE_DOC',
        status: 'success',
        itemCount: 1,
        summary: `Mengunggah "${finalName}" ke ${uploadFolderKey} (${uploadVisibility}).`,
        adminUid: user.uid,
        adminEmail: user.email || 'admin',
      });

      setUploadName('');
      setUploadDescription('');
      setUploadFile(null);
      if (selectedFolderKey === uploadFolderKey) {
        await loadDriveFolderFiles();
      }
      notify(
        'success',
        uploadVisibility === 'Publik'
          ? 'Berkas diunggah ke Drive dan otomatis dipublikasikan di halaman Unduhan.'
          : 'Berkas Internal berhasil diunggah ke Drive (tersembunyi dari publik).'
      );
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Gagal mengunggah berkas ke Drive.');
    } finally {
      setBusyUpload(false);
    }
  };

  const handleConfirmDeleteDriveFile = async () => {
    if (!user || !confirmAction || confirmAction.kind !== 'deleteDriveFile') return;
    const { fileId, fileName, linkedDocId, linkedPublicDocId } = confirmAction;
    setConfirmAction(null);
    try {
      await deleteWorkspaceDriveFile(fileId);
      if (linkedDocId) {
        await deleteWorkspaceDocumentRecord(linkedDocId);
      }
      if (linkedPublicDocId) {
        await deleteDocumentRecord(
          linkedPublicDocId,
          fileName,
          user.uid,
          user.email || 'admin'
        );
      }
      await recordSyncHistory({
        operationType: 'DELETE_DRIVE_FILE',
        status: 'success',
        itemCount: 1,
        summary: `Menghapus berkas "${fileName}" dari Google Drive.`,
        adminUid: user.uid,
        adminEmail: user.email || 'admin',
      });
      await loadDriveFolderFiles();
      notify('success', `Berkas "${fileName}" berhasil dihapus dari Google Drive.`);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Gagal menghapus berkas Drive.');
    }
  };

  const handleCreateBackup = async () => {
    const backupFolderId =
      workspaceConfig?.folderBackupDatabaseId || workspaceConfig?.folder08ArsipId || '';
    const backupFolderLabel = workspaceConfig?.folderBackupDatabaseId ? 'BACKUP DATABASE' : '08_ARSIP';
    if (!user || !backupFolderId) return;
    setConfirmAction(null);
    setBusyBackup(true);
    try {
      const snapshot: PortalBackupSnapshot = {
        version: '1.1',
        exportedAt: new Date().toISOString(),
        exportedBy: user.email || 'admin',
        members: members as unknown as Array<Record<string, unknown>>,
        schools: schools as unknown as Array<Record<string, unknown>>,
        contentItems: allContentItems as unknown as Array<Record<string, unknown>>,
        documents: documents as unknown as Array<Record<string, unknown>>,
        portalSettings: portalSettings as unknown as Record<string, unknown> | null,
      };
      const fileName = `rumah-aksara-backup-${new Date()
        .toISOString()
        .slice(0, 16)
        .replace(/[:T]/g, '-')}.json`;

      const res = await createDriveBackupSnapshot({
        folderId: backupFolderId,
        fileName,
        snapshot,
      });

      await saveWorkspaceBackupRecord({
        backupName: res.file.name,
        driveFileId: res.file.id,
        driveWebViewLink:
          res.file.webViewLink || `https://drive.google.com/file/d/${res.file.id}/view`,
        folderName: backupFolderLabel,
        memberCount: members.length,
        schoolCount: schools.length,
        contentCount: allContentItems.length,
        createdBy: user.email || 'admin',
      });

      await recordSyncHistory({
        operationType: 'CREATE_BACKUP',
        status: 'success',
        itemCount: members.length + schools.length + allContentItems.length,
        summary: `Membuat cadangan JSON "${res.file.name}" ke folder ${backupFolderLabel}.`,
        adminUid: user.uid,
        adminEmail: user.email || 'admin',
      });

      notify('success', `Cadangan JSON berhasil disimpan ke folder ${backupFolderLabel} Google Drive.`);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Gagal membuat cadangan ke Drive.');
    } finally {
      setBusyBackup(false);
    }
  };

  const handlePrepareRestore = async (driveFileId: string, backupName: string) => {
    setLoadingRestoreId(driveFileId);
    try {
      const res = await fetchDriveBackupSnapshot(driveFileId);
      setConfirmAction({
        kind: 'restore',
        backupName,
        snapshot: res.snapshot,
      });
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Gagal membaca berkas cadangan Drive.');
    } finally {
      setLoadingRestoreId(null);
    }
  };

  const handleConfirmRestore = async () => {
    if (!user || !confirmAction || confirmAction.kind !== 'restore') return;
    const { snapshot, backupName } = confirmAction;
    setConfirmAction(null);
    setBusyRestore(true);
    try {
      const res = await restorePortalFromBackupSnapshot({
        snapshot,
        adminUid: user.uid,
        adminEmail: user.email || 'admin',
      });
      notify(
        'success',
        `Pemulihan "${backupName}" selesai: ${res.members} anggota, ${res.schools} sekolah, ${res.contentItems} konten dipulihkan.`
      );
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Gagal memulihkan data cadangan.');
    } finally {
      setBusyRestore(false);
    }
  };

  const handleManualCheckStatus = async () => {
    try {
      const st = await checkWorkspaceStatus();
      setVerifiedDriveEmail(st.email);
      notify('success', `Koneksi Google Drive aktif untuk akun ${st.email}.`);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Token akses belum aktif atau kedaluwarsa.');
    }
  };

  const handleInspectOldDrive = async () => {
    if (!driveAccessToken) {
      notify('error', 'Hubungkan akun Google Drive terlebih dahulu untuk melakukan audit.');
      return;
    }
    setBusyInspect(true);
    try {
      const res = await inspectWorkspaceSource(workspaceConfig?.rootFolderId);
      setSourceAudit(res);
      if (res.connectedEmail) {
        setVerifiedDriveEmail(res.connectedEmail);
      }
      notify(
        'success',
        res.rootFolderFound
          ? `Audit selesai: ${res.folderCount} subfolder dan ${res.fileCount} berkas terdeteksi pada ${res.connectedEmail}.`
          : `Audit selesai pada ${res.connectedEmail}: folder root lama tidak ditemukan.`
      );
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Gagal memeriksa isi Google Drive.');
    } finally {
      setBusyInspect(false);
    }
  };

  const handleDownloadAndStageBundle = async () => {
    if (!user) return;
    setBusyStageBundle(true);
    try {
      const bundlePayload = {
        version: 'migration-bundle-1.0',
        exportedAt: new Date().toISOString(),
        exportedBy: user.email || 'admin',
        sourceDriveEmail: sourceAudit?.connectedEmail || activeDriveEmail || workspaceConfig?.connectedEmail || '',
        sourceRootFolderId: sourceAudit?.rootFolderId || workspaceConfig?.rootFolderId || '',
        targetStorageEmail,
        members,
        schools,
        contentItems: allContentItems,
        documents,
        portalSettings,
        memberPhotosCount: Object.keys(memberPhotos).length,
        driveAudit: sourceAudit,
      };
      const blob = new Blob([JSON.stringify(bundlePayload, null, 2)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `rumah-aksara-pre-migration-backup-${new Date()
        .toISOString()
        .slice(0, 16)
        .replace(/[:T]/g, '-')}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);

      const staged: StagedMigrationFile[] = [];
      let skippedCount = 0;
      if (sourceAudit && sourceAudit.files.length > 0 && driveAccessToken) {
        for (const f of sourceAudit.files.slice(0, 40)) {
          try {
            const exported = await exportDriveFileContent(f.id);
            staged.push({
              id: f.id,
              name: exported.fileName || f.name,
              mimeType: exported.mimeType || f.mimeType,
              base64Content: exported.base64Content,
              targetCategory: f.targetCategory,
              parentFolderName: f.parentFolderName,
            });
          } catch {
            skippedCount += 1;
          }
        }
      }

      setStagedFiles(staged);
      setStagedOldRootId(sourceAudit?.rootFolderId || workspaceConfig?.rootFolderId || '');
      setStagedOldEmail(sourceAudit?.connectedEmail || activeDriveEmail || workspaceConfig?.connectedEmail || '');

      notify(
        'success',
        `Cadangan JSON lokal diunduh. ${staged.length} berkas siap dimigrasikan ke akun target${skippedCount > 0 ? ` (${skippedCount} berkas dilewati/terlalu besar)` : ''}. Drive lama tetap aman tanpa penghapusan.`
      );
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Gagal menyiapkan bundel migrasi.');
    } finally {
      setBusyStageBundle(false);
    }
  };

  const handleConnectTargetDrive = async () => {
    try {
      const token = await reconnectWorkspace(targetStorageEmail);
      if (!token) return;
      const st = await checkWorkspaceStatus();
      setVerifiedDriveEmail(st.email);
      if (st.email.trim().toLowerCase() !== targetStorageEmail.trim().toLowerCase()) {
        notify(
          'error',
          `Akun yang terhubung (${st.email}) berbeda dengan target (${targetStorageEmail}). Silakan pilih akun ${targetStorageEmail} pada jendela OAuth Google.`
        );
      } else {
        notify('success', `Akun target ${st.email} berhasil terhubung dan siap untuk migrasi.`);
      }
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Gagal menghubungkan akun Google Drive target.');
    }
  };

  const handleExecuteMigration = async () => {
    if (!user || !isTargetEmailActive) return;
    setConfirmAction(null);
    setBusyMigrate(true);
    setMigrationStepIndex(0);
    setMigrationReport(null);

    try {
      // 1. Initialize new folder tree & spreadsheet on target Drive
      const initRes = await initWorkspaceFolders();
      const direktori = initRes.direktoriFolders;
      const categoryFolderMap: Record<StagedMigrationFile['targetCategory'], string> = {
        FOTO_PROFIL_ANGGOTA: direktori?.folderFotoProfilId || initRes.folders.folder08ArsipId,
        FORMULIR_RESMI: direktori?.folderFormulirResmiId || initRes.folders.folder06SuratId,
        DOKUMEN_ANGGOTA: direktori?.folderDokumenAnggotaId || initRes.folders.folder01DatabaseId,
        BACKUP_DATABASE: direktori?.folderBackupDatabaseId || initRes.folders.folder08ArsipId,
        ARSIP_DATA: direktori?.folderArsipDataId || initRes.folders.folder08ArsipId,
      };

      // 2. Upload staged files from old Drive into new subfolders
      setMigrationStepIndex(1);
      let migratedFilesCount = 0;
      for (const sf of stagedFiles) {
        const destFolderId = categoryFolderMap[sf.targetCategory] || initRes.folders.folder08ArsipId;
        try {
          const uploaded = await uploadWorkspaceDriveFile({
            folderId: destFolderId,
            fileName: sf.name,
            mimeType: sf.mimeType,
            base64Content: sf.base64Content,
            visibility: 'Internal',
          });
          await saveWorkspaceDocumentRecord({
            documentName: sf.name,
            folderKey: sf.targetCategory,
            folderName: sf.targetCategory,
            visibility: 'Internal',
            description: `Migrasi aman dari Drive lama (${sf.parentFolderName}).`,
            driveFileId: uploaded.file.id,
            driveWebViewLink:
              uploaded.file.webViewLink || `https://drive.google.com/file/d/${uploaded.file.id}/view`,
            mimeType: uploaded.file.mimeType,
            uploadedBy: user.email || targetStorageEmail,
          });
          migratedFilesCount += 1;
        } catch {
          // Continue migrating remaining files even if a single staged file fails
        }
      }

      // 3. Upload all saved member profile photos to FOTO PROFIL ANGGOTA
      setMigrationStepIndex(2);
      let uploadedPhotosCount = 0;
      const photoFolderId = direktori?.folderFotoProfilId || initRes.folders.folder08ArsipId;
      if (photoFolderId) {
        for (const photo of Object.values(memberPhotos)) {
          const matchedMember = members.find((m) => m.id === photo.memberId);
          try {
            const uploadedPhoto = await uploadMemberPhotoToDrive({
              folderId: photoFolderId,
              memberId: photo.memberId,
              memberName: matchedMember?.fullName || photo.memberId,
              dataUrl: photo.dataUrl,
            });
            await saveMemberPhoto({
              memberId: photo.memberId,
              dataUrl: photo.dataUrl,
              mimeType: photo.mimeType,
              driveFileId: uploadedPhoto.file.id,
              driveWebViewLink:
                uploadedPhoto.file.webViewLink ||
                `https://drive.google.com/file/d/${uploadedPhoto.file.id}/view`,
              ownerUid: photo.ownerUid,
              updatedByUid: user.uid,
              updatedByLabel: user.email || 'admin',
              alsoUpdateMemberDoc: true,
            });
            uploadedPhotosCount += 1;
          } catch {
            // Non-blocking per photo
          }
        }
      }

      // 4. Create JSON snapshot into BACKUP DATABASE & sync Master Google Sheets
      setMigrationStepIndex(3);
      const snapshot: PortalBackupSnapshot = {
        version: '1.1',
        exportedAt: new Date().toISOString(),
        exportedBy: user.email || targetStorageEmail,
        members: members as unknown as Array<Record<string, unknown>>,
        schools: schools as unknown as Array<Record<string, unknown>>,
        contentItems: allContentItems as unknown as Array<Record<string, unknown>>,
        documents: documents as unknown as Array<Record<string, unknown>>,
        portalSettings: portalSettings as unknown as Record<string, unknown> | null,
      };
      const backupFileName = `rumah-aksara-migration-snapshot-${new Date()
        .toISOString()
        .slice(0, 16)
        .replace(/[:T]/g, '-')}.json`;
      const backupDestId = direktori?.folderBackupDatabaseId || initRes.folders.folder08ArsipId;
      const backupRes = await createDriveBackupSnapshot({
        folderId: backupDestId,
        fileName: backupFileName,
        snapshot,
      });
      await saveWorkspaceBackupRecord({
        backupName: backupRes.file.name,
        driveFileId: backupRes.file.id,
        driveWebViewLink:
          backupRes.file.webViewLink || `https://drive.google.com/file/d/${backupRes.file.id}/view`,
        folderName: direktori?.folderBackupDatabaseId ? 'BACKUP DATABASE' : '08_ARSIP',
        memberCount: members.length,
        schoolCount: schools.length,
        contentCount: allContentItems.length,
        createdBy: user.email || targetStorageEmail,
      });

      const syncRes = await syncMasterSpreadsheet({
        spreadsheetId: initRes.masterSpreadsheetId,
        lastSyncedAt: '',
        forceOverwrite: false,
        payload: buildSyncSnapshotPayload(),
      });

      const migratedAt = new Date().toISOString();
      const prevOldEmail =
        stagedOldEmail ||
        workspaceConfig?.oldConnectedEmail ||
        (workspaceConfig?.connectedEmail &&
        workspaceConfig.connectedEmail.toLowerCase() !== targetStorageEmail.toLowerCase()
          ? workspaceConfig.connectedEmail
          : '');
      const prevOldRootId =
        stagedOldRootId ||
        workspaceConfig?.oldRootFolderId ||
        (workspaceConfig?.rootFolderId && workspaceConfig.rootFolderId !== initRes.rootFolderId
          ? workspaceConfig.rootFolderId
          : '');

      const summaryText = `Migrasi selesai ke ${initRes.connectedEmail || targetStorageEmail}: ${migratedFilesCount} berkas arsip, ${uploadedPhotosCount} foto profil, snapshot BACKUP DATABASE, serta ${syncRes.counts.members} anggota & ${syncRes.counts.schools} sekolah pada 7 tab Sheets.`;

      await saveWorkspaceSyncConfig({
        rootFolderId: initRes.rootFolderId,
        rootFolderName: initRes.rootFolderName,
        rootFolderUrl: initRes.rootFolderUrl,
        ...initRes.folders,
        ...(direktori || {}),
        masterSpreadsheetId: initRes.masterSpreadsheetId,
        masterSpreadsheetUrl: syncRes.spreadsheetUrl || initRes.masterSpreadsheetUrl,
        connectedEmail: initRes.connectedEmail || verifiedDriveEmail || targetStorageEmail,
        targetStorageEmail,
        oldRootFolderId: prevOldRootId,
        oldConnectedEmail: prevOldEmail,
        migrationStatus: 'Selesai',
        lastMigratedAt: migratedAt,
        migrationSummary: summaryText,
        lastSyncedAt: syncRes.syncedAt,
        lastSyncedSummary: `Sinkronisasi pasca-migrasi ${syncRes.counts.members} anggota & ${syncRes.counts.schools} sekolah.`,
        updatedBy: user.email || 'admin',
      });

      if (pendingItems.length > 0) {
        await markQueueItemsStatus(pendingItems, 'synced', '');
      }

      await recordSyncHistory({
        operationType: 'MIGRATE_WORKSPACE',
        status: 'success',
        itemCount:
          migratedFilesCount + uploadedPhotosCount + syncRes.counts.members + syncRes.counts.schools,
        summary: summaryText,
        adminUid: user.uid,
        adminEmail: user.email || targetStorageEmail,
      });

      setMigrationReport(summaryText);
      notify('success', 'Migrasi ke Google Drive resmi baru berhasil diselesaikan.');
    } catch (err) {
      if (err instanceof WorkspaceApiError && err.status === 409 && err.code === 'SYNC_CONFLICT') {
        const details = err.details || {};
        setConflictInfo({
          driveModifiedTime: String(details.driveModifiedTime || ''),
          lastSyncedAt: String(details.lastSyncedAt || ''),
          spreadsheetUrl: String(details.spreadsheetUrl || workspaceConfig?.masterSpreadsheetUrl || ''),
        });
        notify(
          'error',
          'Struktur folder & cadangan selesai, namun sinkronisasi Spreadsheet mendeteksi perubahan baru di Drive. Silakan selesaikan konflik pada bagian Antrean Sinkronisasi.'
        );
      } else {
        notify('error', err instanceof Error ? err.message : 'Migrasi Google Drive gagal.');
      }
    } finally {
      setBusyMigrate(false);
      setMigrationStepIndex(-1);
    }
  };

  return (
    <div className="min-w-0 space-y-6 sm:space-y-8">
      {/* 1. Connection & Session Status */}
      <section className="glass-panel-solid rounded-[1.5rem] p-4 sm:p-6">
        <div className="flex flex-col justify-between gap-4 border-b border-[#E5DEC9] pb-5 lg:flex-row lg:items-center">
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#C66B4E]">
              Integrasi Google Drive &amp; Google Sheets Resmi
            </p>
            <h2 className="mt-1 font-serif text-xl text-[#172B46] sm:text-2xl">
              Pusat Sinkronisasi &amp; Arsip Google Workspace
            </h2>
            <p className="mt-1 text-xs leading-6 text-[#5C6575]">
              Seluruh komunikasi ke Google Drive &amp; Sheets dimediasi oleh server portal dengan
              verifikasi token pengurus. Token OAuth hanya disimpan sementara di memori sesi browser.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => reconnectWorkspace()}
              className="inline-flex h-10 items-center gap-2 rounded-full bg-[#172B46] px-4 text-xs font-bold text-[#F8F5ED] hover:bg-[#C66B4E]"
            >
              <KeyRound className="size-3.5" />
              {driveAccessToken ? 'Perbarui Token Google' : 'Hubungkan Akun Google Drive'}
            </button>
            <button
              type="button"
              onClick={handleManualCheckStatus}
              className="inline-flex h-10 items-center gap-2 rounded-full border border-[#E5DEC9] bg-[#F8F5ED] px-4 text-xs font-semibold text-[#172B46]"
            >
              <RefreshCw className="size-3.5 text-[#536B59]" /> Periksa Koneksi
            </button>
            {driveAccessToken && (
              <button
                type="button"
                onClick={() => setConfirmAction({ kind: 'disconnect' })}
                className="inline-flex h-10 items-center gap-2 rounded-full border border-[#C66B4E]/40 px-4 text-xs font-semibold text-[#8C4A32]"
              >
                Putuskan Sesi
              </button>
            )}
          </div>
        </div>

        <div className="mt-5 grid gap-4 sm:grid-cols-3">
          <div className="rounded-xl border border-[#E5DEC9] bg-[#F8F5ED]/60 p-4 text-xs">
            <p className="font-bold uppercase tracking-wider text-[#8C4A32]">Status Token Sesi</p>
            <p className="mt-1.5 flex items-center gap-1.5 font-semibold text-[#172B46]">
              {driveAccessToken ? (
                <>
                  <CheckCircle2 className="size-4 text-[#536B59]" /> Aktif di Memori Sesi
                </>
              ) : (
                <>
                  <AlertTriangle className="size-4 text-[#C66B4E]" /> Perlu Otorisasi Ulang
                </>
              )}
            </p>
            <p className="mt-1 text-[#5C6575]">
              Akun: {activeDriveEmail || user?.email || '-'}
            </p>
          </div>

          <div className="rounded-xl border border-[#E5DEC9] bg-[#F8F5ED]/60 p-4 text-xs">
            <p className="font-bold uppercase tracking-wider text-[#8C4A32]">
              Struktur Folder Drive
            </p>
            <p className="mt-1.5 font-semibold text-[#172B46]">
              {workspaceConfig?.rootFolderId
                ? 'Terhubung (DIREKTORI ANGGOTA & 02–08)'
                : 'Belum Diinisialisasi'}
            </p>
            <p className="mt-1 truncate text-[#5C6575]">
              {workspaceConfig?.rootFolderName || MASTER_ROOT_FOLDER_NAME}
            </p>
          </div>

          <div className="rounded-xl border border-[#E5DEC9] bg-[#F8F5ED]/60 p-4 text-xs">
            <p className="font-bold uppercase tracking-wider text-[#8C4A32]">
              Sinkronisasi Sheets Terakhir
            </p>
            <p className="mt-1.5 font-semibold text-[#172B46]">
              {workspaceConfig?.lastSyncedAt
                ? formatDateTime(workspaceConfig.lastSyncedAt)
                : 'Belum pernah disinkronkan'}
            </p>
            <p className="mt-1 text-[#5C6575]">
              Antrean tertunda: <strong>{pendingItems.length} perubahan</strong>
            </p>
          </div>
        </div>
      </section>

      {/* 1B. Pemindahan & Migrasi Penyimpanan Google Drive Resmi */}
      <section className="glass-panel-cream rounded-[1.5rem] border-[#C6A46A]/60 p-4 sm:p-6">
        <div className="flex flex-col justify-between gap-4 border-b border-[#E5DEC9] pb-4 lg:flex-row lg:items-center">
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#8C4A32]">
              Pemindahan Akun Penyimpanan Google Drive
            </p>
            <h3 className="mt-1 flex flex-wrap items-center gap-2 break-words font-serif text-xl text-[#172B46]">
              <FolderSync className="size-5 text-[#C66B4E]" />
              Migrasi Aman ke {targetStorageEmail}
            </h3>
            <p className="mt-1 text-xs leading-6 text-[#5C6575]">
              Pindahkan struktur folder <strong>DIREKTORI ANGGOTA</strong>, foto profil anggota,
              arsip dokumen, dan Master Google Sheets ke akun resmi{' '}
              <strong>{targetStorageEmail}</strong>. Berkas pada Google Drive lama tidak pernah
              dihapus.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[11px] font-bold ${
                isTargetEmailActive
                  ? 'bg-[#536B59] text-white'
                  : 'border border-[#C6A46A] bg-white text-[#8C4A32]'
              }`}
            >
              {isTargetEmailActive ? (
                <>
                  <ShieldCheck className="size-3.5" /> Akun Target Terhubung
                </>
              ) : (
                <>
                  <ArrowRightLeft className="size-3.5" /> Menunggu OAuth {targetStorageEmail}
                </>
              )}
            </span>
          </div>
        </div>

        <div className="mt-4 grid gap-3 text-xs sm:grid-cols-3">
          <div className="rounded-xl border border-[#E5DEC9] bg-white p-3.5">
            <p className="text-[10px] font-bold uppercase tracking-wider text-[#8C4A32]">
              Akun Target Resmi
            </p>
            <p className="mt-1 break-all font-semibold text-[#172B46]">{targetStorageEmail}</p>
            <p className="mt-0.5 text-[11px] text-[#5C6575]">
              Aktif saat ini: {activeDriveEmail || 'Belum terhubung'}
            </p>
          </div>
          <div className="rounded-xl border border-[#E5DEC9] bg-white p-3.5">
            <p className="text-[10px] font-bold uppercase tracking-wider text-[#8C4A32]">
              Referensi Drive Lama
            </p>
            <p className="mt-1 break-all font-semibold text-[#172B46]">
              {stagedOldEmail || workspaceConfig?.oldConnectedEmail || 'Belum tercatat'}
            </p>
            <p className="mt-0.5 truncate text-[11px] text-[#5C6575]">
              Root ID: {stagedOldRootId || workspaceConfig?.oldRootFolderId || '-'}
            </p>
          </div>
          <div className="rounded-xl border border-[#E5DEC9] bg-white p-3.5">
            <p className="text-[10px] font-bold uppercase tracking-wider text-[#8C4A32]">
              Status Migrasi
            </p>
            <p className="mt-1 font-semibold text-[#172B46]">
              {workspaceConfig?.migrationStatus || 'Belum dijalankan'}
            </p>
            <p className="mt-0.5 text-[11px] text-[#5C6575]">
              {workspaceConfig?.lastMigratedAt
                ? formatDateTime(workspaceConfig.lastMigratedAt)
                : `${Object.keys(memberPhotos).length} foto profil siap dimigrasikan`}
            </p>
          </div>
        </div>

        <div className="mt-5 grid gap-4 lg:grid-cols-3">
          {/* Langkah 1 */}
          <div className="flex flex-col justify-between rounded-2xl border border-[#E5DEC9] bg-white p-4 text-xs">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#C66B4E]">
                Langkah 1
              </p>
              <h4 className="mt-1 font-serif text-base text-[#172B46]">
                Audit &amp; Cadangkan Drive Lama
              </h4>
              <p className="mt-1 text-[11px] leading-5 text-[#5C6575]">
                Saat masih terhubung ke Drive lama (mis. Ikhwaaaans@gmail.com), periksa folder dan
                unduh cadangan JSON + siapkan bundel berkas untuk dipindahkan.
              </p>
              {sourceAudit && (
                <div className="mt-3 rounded-xl border border-[#E5DEC9] bg-[#F8F5ED] p-3 text-[11px]">
                  <p className="font-bold text-[#172B46]">
                    {sourceAudit.connectedEmail}: {sourceAudit.folderCount} folder ·{' '}
                    {sourceAudit.fileCount} berkas
                  </p>
                  {sourceAudit.subfolders.length > 0 && (
                    <div className="mt-1.5 flex flex-wrap gap-1">
                      {sourceAudit.subfolders.slice(0, 8).map((sf) => (
                        <span
                          key={sf.id}
                          className="rounded border border-[#E5DEC9] bg-white px-1.5 py-0.5 text-[10px]"
                        >
                          {sf.name} ({sf.fileCount})
                        </span>
                      ))}
                    </div>
                  )}
                  {stagedFiles.length > 0 && (
                    <p className="mt-2 font-semibold text-[#536B59]">
                      {stagedFiles.length} berkas siap diunggah ke Drive baru.
                    </p>
                  )}
                </div>
              )}
            </div>
            <div className="mt-4 flex flex-col gap-2">
              <button
                type="button"
                disabled={busyInspect || !driveAccessToken}
                onClick={handleInspectOldDrive}
                className="inline-flex h-9 items-center justify-center gap-1.5 rounded-full border border-[#172B46] px-3 text-xs font-bold text-[#172B46] hover:bg-[#172B46] hover:text-white disabled:opacity-50"
              >
                {busyInspect ? <Loader2 className="size-3.5 animate-spin" /> : <FolderOpen className="size-3.5" />}
                Periksa Drive Saat Ini (Audit)
              </button>
              <button
                type="button"
                disabled={busyStageBundle}
                onClick={handleDownloadAndStageBundle}
                className="inline-flex h-9 items-center justify-center gap-1.5 rounded-full bg-[#EFE9D9] px-3 text-xs font-bold text-[#172B46] hover:bg-[#C6A46A]/40 disabled:opacity-50"
              >
                {busyStageBundle ? (
                  <Loader2 className="size-3.5 animate-spin" />
                ) : (
                  <HardDriveDownload className="size-3.5" />
                )}
                Unduh &amp; Siapkan Bundel Migrasi
              </button>
            </div>
          </div>

          {/* Langkah 2 */}
          <div className="flex flex-col justify-between rounded-2xl border border-[#E5DEC9] bg-white p-4 text-xs">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#C66B4E]">
                Langkah 2
              </p>
              <h4 className="mt-1 font-serif text-base text-[#172B46]">
                Hubungkan Akun Target Baru
              </h4>
              <p className="mt-1 text-[11px] leading-5 text-[#5C6575]">
                Klik tombol di bawah dan pilih akun Google{' '}
                <strong className="text-[#172B46]">{targetStorageEmail}</strong> pada jendela
                otorisasi untuk beralih sesi ke Drive baru.
              </p>
              {driveAccessToken && activeDriveEmail && !isTargetEmailActive && (
                <p className="mt-3 rounded-xl border border-[#C66B4E]/40 bg-[#C66B4E]/10 p-2.5 text-[11px] font-semibold text-[#8C4A32]">
                  Sesi saat ini masih menggunakan {activeDriveEmail}. Silakan masuk dengan{' '}
                  {targetStorageEmail}.
                </p>
              )}
              {isTargetEmailActive && (
                <p className="mt-3 rounded-xl border border-[#536B59]/40 bg-[#536B59]/10 p-2.5 text-[11px] font-semibold text-[#536B59]">
                  Terverifikasi terhubung ke {activeDriveEmail}.
                </p>
              )}
            </div>
            <div className="mt-4">
              <button
                type="button"
                onClick={handleConnectTargetDrive}
                className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-full bg-[#172B46] px-4 text-xs font-bold text-[#F8F5ED] hover:bg-[#C66B4E]"
              >
                <UserCheck className="size-3.5" />
                Hubungkan {targetStorageEmail}
              </button>
            </div>
          </div>

          {/* Langkah 3 */}
          <div className="flex flex-col justify-between rounded-2xl border border-[#E5DEC9] bg-white p-4 text-xs">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#C66B4E]">
                Langkah 3
              </p>
              <h4 className="mt-1 font-serif text-base text-[#172B46]">
                Inisialisasi &amp; Jalankan Migrasi
              </h4>
              <p className="mt-1 text-[11px] leading-5 text-[#5C6575]">
                Membuat struktur <strong>DIREKTORI ANGGOTA</strong>, menyalin{' '}
                <strong>{stagedFiles.length} berkas</strong> bundel, mengunggah{' '}
                <strong>{Object.keys(memberPhotos).length} foto profil</strong>, menyimpan snapshot
                ke <strong>BACKUP DATABASE</strong>, dan menyinkronkan 7 tab Sheets.
              </p>
              {(workspaceConfig?.migrationSummary || migrationReport) && (
                <p className="mt-3 rounded-xl border border-[#536B59]/30 bg-[#536B59]/10 p-2.5 text-[11px] leading-5 text-[#172B46]">
                  {migrationReport || workspaceConfig?.migrationSummary}
                </p>
              )}
            </div>
            <div className="mt-4">
              <button
                type="button"
                disabled={!isTargetEmailActive || busyMigrate}
                onClick={() => setConfirmAction({ kind: 'migrate' })}
                className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-full bg-[#536B59] px-4 text-xs font-bold text-white hover:bg-[#172B46] disabled:opacity-50"
              >
                {busyMigrate ? (
                  <Loader2 className="size-3.5 animate-spin" />
                ) : (
                  <FolderSync className="size-3.5" />
                )}
                {busyMigrate ? 'Memigrasikan ke Drive Baru...' : 'Jalankan Migrasi ke Drive Baru'}
              </button>
            </div>
          </div>
        </div>

        {busyMigrate && migrationStepIndex >= 0 && (
          <div className="mt-4 rounded-xl border border-[#C6A46A]/60 bg-white p-4">
            <p className="text-xs font-bold text-[#172B46]">Progres Migrasi Penyimpanan Drive:</p>
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              {MIGRATION_STEPS.map((label, idx) => (
                <div
                  key={label}
                  className={`flex items-center gap-2 rounded-lg px-3 py-2 text-xs ${
                    idx < migrationStepIndex
                      ? 'bg-[#536B59]/15 font-semibold text-[#536B59]'
                      : idx === migrationStepIndex
                      ? 'bg-[#172B46] font-semibold text-[#F8F5ED]'
                      : 'bg-[#F8F5ED] text-[#5C6575]'
                  }`}
                >
                  {idx === migrationStepIndex ? (
                    <Loader2 className="size-3.5 shrink-0 animate-spin" />
                  ) : idx < migrationStepIndex ? (
                    <CheckCircle2 className="size-3.5 shrink-0" />
                  ) : (
                    <Database className="size-3.5 shrink-0 opacity-40" />
                  )}
                  <span>{label}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* 2. Folder Hierarchy & Master Spreadsheet Setup */}
      <section className="glass-panel rounded-[1.5rem] p-6">
        <div className="flex flex-col justify-between gap-4 border-b border-[#E5DEC9] pb-4 md:flex-row md:items-center">
          <div>
            <h3 className="font-serif text-xl text-[#172B46]">
              Hierarki Folder Google Drive (DIREKTORI ANGGOTA &amp; Arsip) &amp; Master Spreadsheet
            </h3>
            <p className="mt-1 text-xs text-[#5C6575]">
              Root Drive: <strong>{MASTER_ROOT_FOLDER_NAME}</strong> · Spreadsheet:{' '}
              <strong>{MASTER_SPREADSHEET_NAME}</strong>
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={busyInit || !driveAccessToken}
              onClick={() => setConfirmAction({ kind: 'init' })}
              className="inline-flex h-10 items-center gap-2 rounded-full bg-[#172B46] px-4 text-xs font-bold text-[#F8F5ED] disabled:opacity-50"
            >
              {busyInit ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : (
                <FolderOpen className="size-3.5" />
              )}
              {workspaceConfig?.rootFolderId
                ? 'Verifikasi Struktur Folder'
                : 'Inisialisasi Folder & Master Sheets'}
            </button>
            {workspaceConfig?.rootFolderUrl && (
              <a
                href={workspaceConfig.rootFolderUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-10 items-center gap-1.5 rounded-full border border-[#E5DEC9] px-4 text-xs font-semibold text-[#172B46]"
              >
                Buka Root Drive <ExternalLink className="size-3.5" />
              </a>
            )}
            {workspaceConfig?.masterSpreadsheetUrl && (
              <a
                href={workspaceConfig.masterSpreadsheetUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-10 items-center gap-1.5 rounded-full bg-[#536B59] px-4 text-xs font-bold text-white"
              >
                <FileSpreadsheet className="size-3.5" /> Buka Master Sheets{' '}
                <ExternalLink className="size-3.5" />
              </a>
            )}
          </div>
        </div>

        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {WORKSPACE_FOLDERS.map((folder) => {
            const folderId = workspaceConfig?.[folder.configField];
            const isSelected = selectedFolderKey === folder.key;
            return (
              <button
                key={folder.key}
                type="button"
                onClick={() => setSelectedFolderKey(folder.key)}
                className={`rounded-xl border p-3.5 text-left text-xs transition-colors ${
                  isSelected
                    ? 'border-[#172B46] bg-[#172B46] text-[#F8F5ED]'
                    : 'border-[#E5DEC9] bg-[#F8F5ED]/50 text-[#172B46] hover:border-[#C6A46A]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold">{folder.label}</span>
                  <span
                    className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                      folderId
                        ? isSelected
                          ? 'bg-[#C6A46A] text-[#172B46]'
                          : 'bg-[#536B59]/15 text-[#536B59]'
                        : 'bg-[#E5DEC9] text-[#5C6575]'
                    }`}
                  >
                    {folderId ? 'Siap' : 'Belum'}
                  </span>
                </div>
                <p
                  className={`mt-1.5 line-clamp-2 text-[11px] leading-4 ${
                    isSelected ? 'text-[#E5DEC9]' : 'text-[#5C6575]'
                  }`}
                >
                  {folder.description}
                </p>
              </button>
            );
          })}
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2 rounded-xl border border-[#E5DEC9] bg-[#EFE9D9]/60 px-4 py-3 text-[11px] text-[#5C6575]">
          <strong className="text-[#172B46]">7 Tab Master Spreadsheet:</strong>
          {MASTER_TAB_NAMES.map((t) => (
            <span
              key={t}
              className="rounded border border-[#C6A46A]/50 bg-white px-2 py-0.5 font-mono text-[10px] font-semibold text-[#172B46]"
            >
              {t}
            </span>
          ))}
        </div>
      </section>

      {/* 3. Pending Sync Queue & Manual Controlled Sync */}
      <section className="glass-panel-solid rounded-[1.5rem] p-6">
        <div className="flex flex-col justify-between gap-4 border-b border-[#E5DEC9] pb-4 md:flex-row md:items-center">
          <div>
            <h3 className="font-serif text-xl text-[#172B46]">
              Antrean Sinkronisasi Manual ({pendingItems.length} tertunda)
            </h3>
            <p className="mt-1 text-xs text-[#5C6575]">
              Semua perubahan data anggota, pengurus, sekolah, kegiatan, agenda, dokumen, dan
              pengaturan dicatat ke antrean. Anda memegang kendali penuh kapan data dikirim ke
              Master Google Sheets.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {pendingItems.length > 0 && (
              <button
                type="button"
                onClick={() => deleteSyncQueueItems(pendingItems.map((p) => p.id))}
                className="inline-flex h-10 items-center gap-1.5 rounded-full border border-[#E5DEC9] px-4 text-xs font-semibold text-[#5C6575]"
              >
                Bersihkan Antrean
              </button>
            )}
            <button
              type="button"
              disabled={busySync || !driveAccessToken || !workspaceConfig?.masterSpreadsheetId}
              onClick={() => setConfirmAction({ kind: 'sync', forceOverwrite: false })}
              className="inline-flex h-10 items-center gap-2 rounded-full bg-[#C66B4E] px-5 text-xs font-bold text-white hover:bg-[#172B46] disabled:opacity-50"
            >
              {busySync ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : (
                <Cloud className="size-3.5" />
              )}
              Sinkronkan Sekarang ke Google Sheets
            </button>
          </div>
        </div>

        {/* Step-by-step Sync Progress */}
        {busySync && syncStepIndex >= 0 && (
          <div className="mt-4 rounded-xl border border-[#C6A46A]/60 bg-[#F8F5ED] p-4">
            <p className="text-xs font-bold text-[#172B46]">Progres Sinkronisasi Master Sheets:</p>
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              {SYNC_STEPS.map((label, idx) => (
                <div
                  key={label}
                  className={`flex items-center gap-2 rounded-lg px-3 py-2 text-xs ${
                    idx < syncStepIndex
                      ? 'bg-[#536B59]/15 font-semibold text-[#536B59]'
                      : idx === syncStepIndex
                      ? 'bg-[#172B46] font-semibold text-[#F8F5ED]'
                      : 'bg-white text-[#5C6575]'
                  }`}
                >
                  {idx === syncStepIndex ? (
                    <Loader2 className="size-3.5 shrink-0 animate-spin" />
                  ) : idx < syncStepIndex ? (
                    <CheckCircle2 className="size-3.5 shrink-0" />
                  ) : (
                    <Database className="size-3.5 shrink-0 opacity-40" />
                  )}
                  <span>{label}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Conflict Resolution Banner */}
        {conflictInfo && (
          <div className="mt-4 rounded-xl border border-[#C66B4E] bg-[#C66B4E]/10 p-4 text-xs">
            <div className="flex items-start gap-2.5">
              <ShieldAlert className="mt-0.5 size-5 shrink-0 text-[#8C4A32]" />
              <div className="space-y-2">
                <p className="font-bold text-[#8C4A32]">
                  Konflik Terdeteksi — Perubahan Langsung di Google Sheets
                </p>
                <p className="text-[#172B46]">
                  Master Spreadsheet dimodifikasi pada{' '}
                  <strong>{formatDateTime(conflictInfo.driveModifiedTime)}</strong>, lebih baru
                  dari sinkronisasi terakhir (
                  <strong>{formatDateTime(conflictInfo.lastSyncedAt)}</strong>). Untuk melindungi
                  data, sinkronisasi otomatis ditahan.
                </p>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setConflictInfo(null)}
                    className="rounded-full border border-[#E5DEC9] bg-white px-4 py-1.5 font-semibold text-[#172B46]"
                  >
                    Batalkan &amp; Periksa Manual
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmAction({ kind: 'sync', forceOverwrite: true })}
                    className="rounded-full bg-[#8C4A32] px-4 py-1.5 font-bold text-white"
                  >
                    Timpa Sheet Drive dengan Data Portal
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Error + Retry Banner */}
        {syncError && (
          <div className="mt-4 flex flex-col justify-between gap-3 rounded-xl border border-[#C66B4E] bg-white p-4 text-xs sm:flex-row sm:items-center">
            <div className="flex items-start gap-2 text-[#8C4A32]">
              <AlertTriangle className="mt-0.5 size-4 shrink-0" />
              <span>{syncError}</span>
            </div>
            <button
              type="button"
              onClick={() => executeSync(false)}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[#172B46] px-4 py-1.5 font-bold text-white"
            >
              <RotateCcw className="size-3.5" /> Coba Lagi
            </button>
          </div>
        )}

        {pendingItems.length === 0 ? (
          <p className="mt-4 text-xs text-[#5C6575]">
            Tidak ada perubahan tertunda di antrean saat ini. Anda tetap dapat menekan tombol
            sinkronisasi untuk menyegarkan ulang seluruh 7 tab Master Spreadsheet kapan saja.
          </p>
        ) : (
          <div className="mt-4 max-h-60 divide-y divide-[#E5DEC9] overflow-y-auto rounded-xl border border-[#E5DEC9] text-xs">
            {pendingItems.map((item) => (
              <div
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5"
              >
                <div>
                  <span className="font-bold uppercase text-[#C66B4E]">{item.entityType}</span>
                  <span className="mx-2 text-[#C6A46A]">·</span>
                  <strong className="text-[#172B46]">{item.title}</strong>
                  <span className="ml-2 text-[#5C6575]">({item.action})</span>
                </div>
                <span
                  className={`font-semibold ${
                    item.status === 'error' || item.status === 'conflict'
                      ? 'text-[#8C4A32]'
                      : 'text-[#536B59]'
                  }`}
                >
                  {item.status}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 4. Document Upload & Subfolder Explorer */}
      <div className="grid gap-6 lg:grid-cols-[minmax(0,380px)_minmax(0,1fr)]">
        <form
          onSubmit={handleUploadDocument}
          className="glass-panel-solid min-w-0 space-y-3 rounded-[1.5rem] p-4 sm:p-6"
        >
          <div className="flex items-center gap-2">
            <Upload className="size-4 text-[#C66B4E]" />
            <h3 className="font-serif text-xl text-[#172B46]">Unggah Dokumen ke Drive</h3>
          </div>
          <p className="text-xs leading-5 text-[#5C6575]">
            Pilih folder tujuan dan tingkat akses. Dokumen <strong>Internal</strong> hanya terlihat
            oleh Pengurus; dokumen <strong>Publik</strong> dibagikan dan tampil di Pusat Unduhan.
          </p>

          <div>
            <label className="block text-[11px] font-bold text-[#172B46]">Subfolder Tujuan</label>
            <select
              value={uploadFolderKey}
              onChange={(e) => setUploadFolderKey(e.target.value as WorkspaceFolderKey)}
              className="mt-1 h-10 w-full rounded-xl border border-[#E5DEC9] bg-white px-3 text-xs"
            >
              {WORKSPACE_FOLDERS.filter((f) => f.key !== '01_DATABASE').map((f) => (
                <option key={f.key} value={f.key}>
                  {f.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-[#172B46]">Visibilitas Akses</label>
            <div className="mt-1 grid grid-cols-2 gap-2">
              {(['Internal', 'Publik'] as const).map((vis) => (
                <button
                  key={vis}
                  type="button"
                  onClick={() => setUploadVisibility(vis)}
                  className={`flex h-9 items-center justify-center gap-1.5 rounded-xl border text-xs font-semibold ${
                    uploadVisibility === vis
                      ? 'border-[#172B46] bg-[#172B46] text-[#F8F5ED]'
                      : 'border-[#E5DEC9] bg-[#F8F5ED]/60 text-[#5C6575]'
                  }`}
                >
                  {vis === 'Internal' ? <Lock className="size-3.5" /> : <Cloud className="size-3.5" />}
                  {vis}
                </button>
              ))}
            </div>
          </div>

          {uploadVisibility === 'Publik' && (
            <div>
              <label className="block text-[11px] font-bold text-[#172B46]">
                Kategori Pusat Unduhan
              </label>
              <select
                value={uploadCategory}
                onChange={(e) => setUploadCategory(e.target.value as DocumentItem['category'])}
                className="mt-1 h-10 w-full rounded-xl border border-[#E5DEC9] bg-white px-3 text-xs"
              >
                <option value="Administrasi organisasi">Administrasi organisasi</option>
                <option value="Formulir">Formulir</option>
                <option value="Keanggotaan">Keanggotaan</option>
                <option value="Surat">Surat</option>
                <option value="Laporan">Laporan</option>
                <option value="Materi kegiatan">Materi kegiatan</option>
              </select>
            </div>
          )}

          <div>
            <label className="block text-[11px] font-bold text-[#172B46]">Nama Dokumen</label>
            <input
              type="text"
              value={uploadName}
              onChange={(e) => setUploadName(e.target.value)}
              placeholder="Kosongkan untuk memakai nama berkas asli"
              className="mt-1 h-10 w-full rounded-xl border border-[#E5DEC9] px-3 text-xs"
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold text-[#172B46]">Catatan Singkat</label>
            <input
              type="text"
              value={uploadDescription}
              onChange={(e) => setUploadDescription(e.target.value)}
              placeholder="Keterangan singkat arsip..."
              className="mt-1 h-10 w-full rounded-xl border border-[#E5DEC9] px-3 text-xs"
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold text-[#172B46]">
              Pilih Berkas (Maks. 8 MB)
            </label>
            <input
              type="file"
              required
              onChange={(e) => setUploadFile(e.target.files?.[0] || null)}
              className="mt-1 block w-full text-xs text-[#5C6575] file:mr-3 file:rounded-full file:border-0 file:bg-[#EFE9D9] file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-[#172B46]"
            />
          </div>

          <button
            type="submit"
            disabled={busyUpload || !driveAccessToken || !workspaceConfig?.rootFolderId || !uploadFile}
            className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-full bg-[#172B46] text-xs font-bold text-[#F8F5ED] disabled:opacity-50"
          >
            {busyUpload ? <Loader2 className="size-3.5 animate-spin" /> : <Upload className="size-3.5" />}
            {busyUpload ? 'Mengunggah ke Drive...' : 'Unggah ke Google Drive'}
          </button>
        </form>

        {/* Subfolder Live Explorer */}
        <section className="glass-panel-solid rounded-[1.5rem] p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5DEC9] pb-4">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-[#C66B4E]">
                Penjelajah Subfolder Drive
              </p>
              <h3 className="font-serif text-xl text-[#172B46]">{selectedFolderMeta.label}</h3>
            </div>
            <button
              type="button"
              disabled={!activeFolderId || !driveAccessToken || loadingFiles}
              onClick={loadDriveFolderFiles}
              className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#E5DEC9] px-3.5 text-xs font-semibold text-[#172B46] disabled:opacity-50"
            >
              <RefreshCw className={`size-3.5 ${loadingFiles ? 'animate-spin' : ''}`} /> Muat Ulang
            </button>
          </div>

          {!activeFolderId ? (
            <p className="mt-4 text-xs text-[#5C6575]">
              Subfolder ini belum diinisialisasi. Klik &ldquo;Inisialisasi Folder &amp; Master
              Sheets&rdquo; di atas.
            </p>
          ) : !driveAccessToken ? (
            <p className="mt-4 text-xs text-[#5C6575]">
              Hubungkan token Google Drive terlebih dahulu untuk menampilkan berkas langsung dari
              subfolder ini.
            </p>
          ) : filesError ? (
            <p className="mt-4 rounded-xl border border-[#C66B4E]/40 bg-[#C66B4E]/10 p-3 text-xs text-[#8C4A32]">
              {filesError}
            </p>
          ) : driveFiles.length === 0 ? (
            <p className="mt-4 text-xs text-[#5C6575]">Belum ada berkas di subfolder ini.</p>
          ) : (
            <div className="mt-4 divide-y divide-[#E5DEC9] text-xs">
              {driveFiles.map((file) => {
                const tracked = workspaceDocs.find((wd) => wd.driveFileId === file.id);
                return (
                  <div
                    key={file.id}
                    className="flex flex-wrap items-center justify-between gap-3 py-3"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold text-[#172B46]">{file.name}</p>
                      <p className="mt-0.5 text-[11px] text-[#5C6575]">
                        {formatBytes(file.size)} · Diubah {formatDateTime(file.modifiedTime)}
                        {tracked && (
                          <span className="ml-2 font-bold text-[#8C4A32]">
                            · {tracked.visibility}
                          </span>
                        )}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {file.webViewLink && (
                        <a
                          href={file.webViewLink}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded-full border border-[#E5DEC9] px-3 py-1 font-semibold text-[#172B46]"
                        >
                          Buka <ExternalLink className="size-3" />
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          setConfirmAction({
                            kind: 'deleteDriveFile',
                            fileId: file.id,
                            fileName: file.name,
                            linkedDocId: tracked?.id,
                            linkedPublicDocId: tracked?.publicDocumentId,
                          })
                        }
                        aria-label={`Hapus ${file.name}`}
                        className="rounded-full border border-[#C66B4E]/30 p-1.5 text-[#8C4A32] hover:bg-[#C66B4E]/10"
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* 5. Backup & Restore (BACKUP DATABASE / 08_ARSIP) */}
      <section className="glass-panel rounded-[1.5rem] p-6">
        <div className="flex flex-col justify-between gap-4 border-b border-[#E5DEC9] pb-4 md:flex-row md:items-center">
          <div>
            <div className="flex items-center gap-2">
              <Archive className="size-4 text-[#C66B4E]" />
              <h3 className="font-serif text-xl text-[#172B46]">
                Cadangan &amp; Pemulihan Data Portal (BACKUP DATABASE / 08_ARSIP)
              </h3>
            </div>
            <p className="mt-1 text-xs text-[#5C6575]">
              Simpan snapshot JSON lengkap (anggota, sekolah, kegiatan, agenda, dokumen,
              pengaturan) ke folder <strong>BACKUP DATABASE</strong> (atau 08_ARSIP) dan pulihkan
              sewaktu-waktu dengan pratinjau konfirmasi.
            </p>
          </div>
          <button
            type="button"
            disabled={
              busyBackup ||
              !driveAccessToken ||
              !(workspaceConfig?.folderBackupDatabaseId || workspaceConfig?.folder08ArsipId)
            }
            onClick={() => setConfirmAction({ kind: 'backup' })}
            className="inline-flex h-10 shrink-0 items-center gap-2 rounded-full bg-[#172B46] px-5 text-xs font-bold text-[#F8F5ED] disabled:opacity-50"
          >
            {busyBackup ? (
              <Loader2 className="size-3.5 animate-spin" />
            ) : (
              <Archive className="size-3.5" />
            )}
            Buat Cadangan JSON ke Drive
          </button>
        </div>

        {workspaceBackups.length === 0 ? (
          <p className="mt-4 text-xs text-[#5C6575]">
            Belum ada berkas cadangan JSON yang tercatat pada riwayat arsip.
          </p>
        ) : (
          <div className="mt-4 divide-y divide-[#E5DEC9] text-xs">
            {workspaceBackups.map((bak) => (
              <div
                key={bak.id}
                className="flex flex-wrap items-center justify-between gap-3 py-3"
              >
                <div>
                  <p className="font-semibold text-[#172B46]">{bak.backupName}</p>
                  <p className="text-[11px] text-[#5C6575]">
                    {bak.memberCount} anggota · {bak.schoolCount} sekolah · {bak.contentCount} konten
                    · Oleh {bak.createdBy} ({formatDateTime(bak.createdAt)})
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {bak.driveWebViewLink && (
                    <a
                      href={bak.driveWebViewLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-full border border-[#E5DEC9] px-3 py-1.5 font-semibold text-[#172B46]"
                    >
                      Lihat di Drive <ExternalLink className="size-3" />
                    </a>
                  )}
                  <button
                    type="button"
                    disabled={
                      !driveAccessToken || busyRestore || loadingRestoreId === bak.driveFileId
                    }
                    onClick={() => handlePrepareRestore(bak.driveFileId, bak.backupName)}
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#C66B4E] px-3.5 py-1.5 font-bold text-white disabled:opacity-50"
                  >
                    {loadingRestoreId === bak.driveFileId ? (
                      <Loader2 className="size-3 animate-spin" />
                    ) : (
                      <RotateCcw className="size-3" />
                    )}
                    Pulihkan dari Cadangan
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 6. Sync History Audit Trail */}
      <section className="glass-panel-solid rounded-[1.5rem] p-6">
        <div className="flex items-center gap-2 border-b border-[#E5DEC9] pb-3">
          <History className="size-4 text-[#C66B4E]" />
          <h3 className="font-serif text-xl text-[#172B46]">Riwayat Sinkronisasi &amp; Arsip</h3>
        </div>
        {syncHistory.length === 0 ? (
          <p className="mt-4 text-xs text-[#5C6575]">Belum ada riwayat operasi Google Workspace.</p>
        ) : (
          <div className="mt-4 divide-y divide-[#E5DEC9] text-xs">
            {syncHistory.slice(0, 25).map((h) => (
              <div key={h.id} className="py-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-[#172B46]">{h.operationType}</span>
                    <span
                      className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase ${
                        h.status === 'success'
                          ? 'bg-[#536B59]/15 text-[#536B59]'
                          : h.status === 'conflict'
                          ? 'bg-[#C6A46A]/25 text-[#8C4A32]'
                          : 'bg-[#C66B4E]/15 text-[#8C4A32]'
                      }`}
                    >
                      {h.status}
                    </span>
                    <span className="text-[#5C6575]">({h.itemCount} item)</span>
                  </div>
                  <span className="text-[#8C96A3]">
                    {h.adminEmail} · {formatDateTime(h.createdAt)}
                  </span>
                </div>
                <p className="mt-1 text-[#5C6575]">{h.summary}</p>
                {h.errorMessage && (
                  <p className="mt-0.5 text-[11px] text-[#8C4A32]">{h.errorMessage}</p>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Confirmation Modal */}
      {confirmAction && (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-[#172B46]/70 p-3 sm:p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="glass-panel-solid w-full max-w-md rounded-2xl p-4 shadow-2xl sm:p-6">
            <h3 className="font-serif text-xl text-[#172B46]">
              {confirmAction.kind === 'init'
                ? 'Inisialisasi Struktur Google Drive'
                : confirmAction.kind === 'disconnect'
                ? 'Putuskan Koneksi Token Sesi'
                : confirmAction.kind === 'sync'
                ? confirmAction.forceOverwrite
                  ? 'Konfirmasi Timpa Google Sheets'
                  : 'Konfirmasi Sinkronisasi Google Sheets'
                : confirmAction.kind === 'deleteDriveFile'
                ? 'Konfirmasi Hapus Berkas Drive'
                : confirmAction.kind === 'backup'
                ? 'Konfirmasi Buat Cadangan JSON'
                : confirmAction.kind === 'migrate'
                ? 'Konfirmasi Migrasi ke Google Drive Baru'
                : 'Konfirmasi Pemulihan Data Portal'}
            </h3>

            <div className="mt-3 space-y-2 text-xs leading-6 text-[#5C6575]">
              {confirmAction.kind === 'init' && (
                <p>
                  Sistem akan memeriksa atau membuat folder root{' '}
                  <strong>{MASTER_ROOT_FOLDER_NAME}</strong>, struktur{' '}
                  <strong>DIREKTORI ANGGOTA</strong>, subfolder resmi 02–08, dan Master Spreadsheet
                  berisi 7 tab pada Google Drive akun Anda.
                </p>
              )}
              {confirmAction.kind === 'migrate' && (
                <p>
                  Sistem akan menginisialisasi struktur{' '}
                  <strong>DIREKTORI ANGGOTA</strong> &amp; Master Sheets pada akun{' '}
                  <strong>{targetStorageEmail}</strong>, mengunggah{' '}
                  <strong>{stagedFiles.length} berkas</strong> hasil bundel, menyimpan{' '}
                  <strong>{Object.keys(memberPhotos).length} foto profil anggota</strong> ke{' '}
                  <strong>FOTO PROFIL ANGGOTA</strong>, membuat cadangan JSON di{' '}
                  <strong>BACKUP DATABASE</strong>, dan menyinkronkan 7 tab Sheets. Drive lama
                  tetap aman dan tidak dihapus.
                </p>
              )}
              {confirmAction.kind === 'disconnect' && (
                <p>
                  Token akses Google Drive &amp; Sheets pada sesi browser saat ini akan dihapus
                  dari memori. Data yang sudah tersimpan di Drive dan Firestore tidak berubah.
                </p>
              )}
              {confirmAction.kind === 'sync' && (
                <p>
                  {confirmAction.forceOverwrite
                    ? 'Data portal saat ini akan menimpa seluruh isi 7 tab di Master Google Sheets meskipun terdapat perubahan terbaru di Drive.'
                    : `Portal akan menulis ulang 7 tab Master Spreadsheet dengan ${members.length} anggota, ${schools.length} sekolah, serta program, kegiatan, publikasi, dan konfigurasi aktif (${pendingItems.length} antrean tertunda).`}
                </p>
              )}
              {confirmAction.kind === 'deleteDriveFile' && (
                <p>
                  Berkas <strong>{confirmAction.fileName}</strong> akan dihapus permanen dari
                  Google Drive
                  {confirmAction.linkedPublicDocId
                    ? ' beserta tautan publiknya di halaman Unduhan'
                    : ''}
                  . Lanjutkan?
                </p>
              )}
              {confirmAction.kind === 'backup' && (
                <p>
                  Snapshot JSON berisi <strong>{members.length}</strong> anggota,{' '}
                  <strong>{schools.length}</strong> sekolah, dan{' '}
                  <strong>{allContentItems.length}</strong> konten akan diunggah ke folder{' '}
                  <strong>
                    {workspaceConfig?.folderBackupDatabaseId ? 'BACKUP DATABASE' : '08_ARSIP'}
                  </strong>
                  .
                </p>
              )}
              {confirmAction.kind === 'restore' && (
                <>
                  <p>
                    Anda akan memulihkan data portal dari cadangan{' '}
                    <strong>{confirmAction.backupName}</strong> (dibuat{' '}
                    {formatDateTime(confirmAction.snapshot.exportedAt)}):
                  </p>
                  <ul className="list-disc pl-5 text-[#172B46]">
                    <li>{confirmAction.snapshot.members.length} entri anggota</li>
                    <li>{confirmAction.snapshot.schools.length} data sekolah</li>
                    <li>{confirmAction.snapshot.contentItems.length} konten organisasi</li>
                  </ul>
                  <p className="font-semibold text-[#8C4A32]">
                    Catatan: Entri dengan ID yang sama pada Firestore akan diperbarui sesuai
                    cadangan.
                  </p>
                </>
              )}
            </div>

            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmAction(null)}
                className="rounded-full border border-[#E5DEC9] px-4 py-2 text-xs font-semibold text-[#5C6575]"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => {
                  if (confirmAction.kind === 'init') void handleInitStructure();
                  else if (confirmAction.kind === 'migrate') void handleExecuteMigration();
                  else if (confirmAction.kind === 'disconnect') {
                    setConfirmAction(null);
                    disconnectWorkspaceToken();
                  } else if (confirmAction.kind === 'sync') {
                    void executeSync(confirmAction.forceOverwrite);
                  } else if (confirmAction.kind === 'deleteDriveFile') {
                    void handleConfirmDeleteDriveFile();
                  } else if (confirmAction.kind === 'backup') {
                    void handleCreateBackup();
                  } else if (confirmAction.kind === 'restore') {
                    void handleConfirmRestore();
                  }
                }}
                className="rounded-full bg-[#172B46] px-5 py-2 text-xs font-bold text-[#F8F5ED] hover:bg-[#C66B4E]"
              >
                Ya, Lanjutkan
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
