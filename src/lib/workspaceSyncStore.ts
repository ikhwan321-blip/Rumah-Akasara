import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import { resolveSecretariatAddress } from './officialSeedData';
import type {
  SyncHistoryRecord,
  SyncQueueEntityType,
  SyncQueueRecord,
  WorkspaceBackupRecord,
  WorkspaceDocumentRecord,
  WorkspaceFolderKey,
  WorkspaceFolderMeta,
  WorkspaceSyncConfigRecord,
} from '../types/portal';

export const MASTER_ROOT_FOLDER_NAME =
  'RUMAH AKSARA - MGMP BAHASA INDONESIA SMA TANGSEL';
export const MASTER_SPREADSHEET_NAME =
  'RUMAH AKSARA - MASTER DATABASE MGMP TANGSEL';

export const WORKSPACE_FOLDERS: WorkspaceFolderMeta[] = [
  {
    key: '01_DATABASE',
    folderName: '01_DATABASE',
    label: '01 · Database Master Sheets',
    description: 'Menyimpan Google Spreadsheet Master Database MGMP (7 tab otomatis).',
    configField: 'folder01DatabaseId',
  },
  {
    key: '02_PROFIL_ORGANISASI',
    folderName: '02_PROFIL_ORGANISASI',
    label: '02 · Profil & SK Organisasi',
    description: 'SK kepengurusan, AD/ART, dan dokumen legalitas MGMP.',
    configField: 'folder02ProfilId',
  },
  {
    key: '03_PROPOSAL_PROGRAM_KERJA',
    folderName: '03_PROPOSAL_PROGRAM_KERJA',
    label: '03 · Proposal & Program Kerja',
    description: 'Proposal program kerja, roadmap, dan perencanaan kegiatan.',
    configField: 'folder03ProposalId',
  },
  {
    key: '04_KEGIATAN',
    folderName: '04_KEGIATAN',
    label: '04 · Kegiatan & Kehadiran',
    description: 'Notulensi, daftar hadir, undangan, dan dokumentasi kegiatan.',
    configField: 'folder04KegiatanId',
  },
  {
    key: '05_PUBLIKASI',
    folderName: '05_PUBLIKASI',
    label: '05 · Publikasi & Warta',
    description: 'Materi publikasi, artikel, buletin, dan siaran pers resmi.',
    configField: 'folder05PublikasiId',
  },
  {
    key: '06_SURAT_MENYURAT',
    folderName: '06_SURAT_MENYURAT',
    label: '06 · Surat-Menyurat',
    description: 'Surat tugas, surat edaran, formulir sekolah, dan korespondensi.',
    configField: 'folder06SuratId',
  },
  {
    key: '07_PERANGKAT_PEMBELAJARAN',
    folderName: '07_PERANGKAT_PEMBELAJARAN',
    label: '07 · Perangkat Pembelajaran',
    description: 'Modul ajar, bank soal HOTS/TKA/AKM, dan bahan berbagi praktik baik.',
    configField: 'folder07PerangkatId',
  },
  {
    key: '08_ARSIP',
    folderName: '08_ARSIP',
    label: '08 · Arsip & Cadangan Data',
    description: 'Cadangan (backup) snapshot JSON database portal dan arsip tahunan.',
    configField: 'folder08ArsipId',
  },
  {
    key: 'FOTO_PROFIL_ANGGOTA',
    folderName: 'FOTO PROFIL ANGGOTA',
    label: 'Foto Profil Anggota',
    description: 'Menyimpan berkas foto profil anggota berformat WEBP/JPEG berdasarkan ID anggota.',
    configField: 'folderFotoProfilId',
  },
  {
    key: 'DOKUMEN_ANGGOTA',
    folderName: 'DOKUMEN ANGGOTA',
    label: 'Dokumen Anggota',
    description: 'Berkas keanggotaan dan lampiran impor Excel resmi.',
    configField: 'folderDokumenAnggotaId',
  },
  {
    key: 'FORMULIR_RESMI',
    folderName: 'FORMULIR RESMI',
    label: 'Formulir Resmi',
    description: 'Formulir pemutakhiran data dan konfirmasi keaktifan resmi sekolah.',
    configField: 'folderFormulirResmiId',
  },
  {
    key: 'ARSIP_DATA',
    folderName: 'ARSIP DATA',
    label: 'Arsip Data Migrasi',
    description: 'Arsip berkas historis hasil migrasi dari Google Drive sebelumnya.',
    configField: 'folderArsipDataId',
  },
  {
    key: 'BACKUP_DATABASE',
    folderName: 'BACKUP DATABASE',
    label: 'Backup Database',
    description: 'Cadangan snapshot JSON lengkap sebelum dan sesudah sinkronisasi.',
    configField: 'folderBackupDatabaseId',
  },
];

function sanitizeId(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
}

export function subscribeWorkspaceAdminData(callbacks: {
  onConfig: (config: WorkspaceSyncConfigRecord | null) => void;
  onQueue: (items: SyncQueueRecord[]) => void;
  onHistory: (items: SyncHistoryRecord[]) => void;
  onWorkspaceDocs: (docs: WorkspaceDocumentRecord[]) => void;
  onBackups: (backups: WorkspaceBackupRecord[]) => void;
}): Unsubscribe {
  const unsubConfig = onSnapshot(
    doc(db, 'workspace_sync_config', 'main'),
    (snap) => {
      if (snap.exists()) {
        callbacks.onConfig({
          id: snap.id,
          ...(snap.data() as Omit<WorkspaceSyncConfigRecord, 'id'>),
        });
      } else {
        callbacks.onConfig(null);
      }
    },
    (error) =>
      handleFirestoreError(error, OperationType.GET, 'workspace_sync_config/main')
  );

  const unsubQueue = onSnapshot(
    query(collection(db, 'sync_queue'), orderBy('updatedAt', 'desc')),
    (snap) => {
      callbacks.onQueue(
        snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<SyncQueueRecord, 'id'>),
        }))
      );
    },
    (error) => handleFirestoreError(error, OperationType.LIST, 'sync_queue')
  );

  const unsubHistory = onSnapshot(
    query(collection(db, 'sync_history'), orderBy('createdAt', 'desc')),
    (snap) => {
      callbacks.onHistory(
        snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<SyncHistoryRecord, 'id'>),
        }))
      );
    },
    (error) => handleFirestoreError(error, OperationType.LIST, 'sync_history')
  );

  const unsubWorkspaceDocs = onSnapshot(
    query(collection(db, 'workspace_documents'), orderBy('createdAt', 'desc')),
    (snap) => {
      callbacks.onWorkspaceDocs(
        snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<WorkspaceDocumentRecord, 'id'>),
        }))
      );
    },
    (error) =>
      handleFirestoreError(error, OperationType.LIST, 'workspace_documents')
  );

  const unsubBackups = onSnapshot(
    query(collection(db, 'workspace_backups'), orderBy('createdAt', 'desc')),
    (snap) => {
      callbacks.onBackups(
        snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<WorkspaceBackupRecord, 'id'>),
        }))
      );
    },
    (error) => handleFirestoreError(error, OperationType.LIST, 'workspace_backups')
  );

  return () => {
    unsubConfig();
    unsubQueue();
    unsubHistory();
    unsubWorkspaceDocs();
    unsubBackups();
  };
}

export async function enqueueSyncChange(params: {
  entityType: SyncQueueEntityType;
  entityId: string;
  action: 'create' | 'update' | 'delete';
  title: string;
  adminUid: string;
  adminEmail: string;
}): Promise<void> {
  if (!params.adminUid || !params.adminEmail) return;
  const id = sanitizeId(
    `sq_${params.entityType}_${params.entityId}`
  );
  try {
    const queueRef = doc(db, 'sync_queue', id);
    const existingSnap = await getDoc(queueRef);
    if (existingSnap.exists()) {
      await updateDoc(queueRef, {
        action: params.action,
        title: params.title.slice(0, 240) || params.entityId,
        status: 'pending',
        errorMessage: '',
        adminUid: sanitizeId(params.adminUid),
        adminEmail: params.adminEmail.slice(0, 200),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(queueRef, {
        entityType: params.entityType,
        entityId: sanitizeId(params.entityId),
        action: params.action,
        title: params.title.slice(0, 240) || params.entityId,
        status: 'pending',
        errorMessage: '',
        adminUid: sanitizeId(params.adminUid),
        adminEmail: params.adminEmail.slice(0, 200),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    // Non-blocking: primary Firestore mutation succeeds even if queue enqueue encounters an error
    console.warn('enqueueSyncChange warning:', err);
  }
}

export async function saveWorkspaceSyncConfig(params: {
  rootFolderId: string;
  rootFolderName: string;
  rootFolderUrl?: string;
  folder01DatabaseId?: string;
  folder02ProfilId?: string;
  folder03ProposalId?: string;
  folder04KegiatanId?: string;
  folder05PublikasiId?: string;
  folder06SuratId?: string;
  folder07PerangkatId?: string;
  folder08ArsipId?: string;
  folderDirektoriAnggotaId?: string;
  folderDatabaseAnggotaId?: string;
  folderFotoProfilId?: string;
  folderDokumenAnggotaId?: string;
  folderFormulirResmiId?: string;
  folderArsipDataId?: string;
  folderBackupDatabaseId?: string;
  masterSpreadsheetId: string;
  masterSpreadsheetUrl?: string;
  connectedEmail?: string;
  targetStorageEmail?: string;
  oldRootFolderId?: string;
  oldConnectedEmail?: string;
  migrationStatus?: string;
  lastMigratedAt?: string;
  migrationSummary?: string;
  lastSyncedAt?: string;
  lastSyncedSummary?: string;
  updatedBy: string;
}): Promise<void> {
  try {
    await setDoc(doc(db, 'workspace_sync_config', 'main'), {
      rootFolderId: params.rootFolderId.slice(0, 200),
      rootFolderName: params.rootFolderName.slice(0, 200),
      rootFolderUrl: (params.rootFolderUrl || '').slice(0, 500),
      folder01DatabaseId: (params.folder01DatabaseId || '').slice(0, 200),
      folder02ProfilId: (params.folder02ProfilId || '').slice(0, 200),
      folder03ProposalId: (params.folder03ProposalId || '').slice(0, 200),
      folder04KegiatanId: (params.folder04KegiatanId || '').slice(0, 200),
      folder05PublikasiId: (params.folder05PublikasiId || '').slice(0, 200),
      folder06SuratId: (params.folder06SuratId || '').slice(0, 200),
      folder07PerangkatId: (params.folder07PerangkatId || '').slice(0, 200),
      folder08ArsipId: (params.folder08ArsipId || '').slice(0, 200),
      folderDirektoriAnggotaId: (params.folderDirektoriAnggotaId || '').slice(0, 200),
      folderDatabaseAnggotaId: (params.folderDatabaseAnggotaId || '').slice(0, 200),
      folderFotoProfilId: (params.folderFotoProfilId || '').slice(0, 200),
      folderDokumenAnggotaId: (params.folderDokumenAnggotaId || '').slice(0, 200),
      folderFormulirResmiId: (params.folderFormulirResmiId || '').slice(0, 200),
      folderArsipDataId: (params.folderArsipDataId || '').slice(0, 200),
      folderBackupDatabaseId: (params.folderBackupDatabaseId || '').slice(0, 200),
      masterSpreadsheetId: params.masterSpreadsheetId.slice(0, 200),
      masterSpreadsheetUrl: (params.masterSpreadsheetUrl || '').slice(0, 500),
      connectedEmail: (params.connectedEmail || '').slice(0, 200),
      targetStorageEmail: (params.targetStorageEmail || 'ikhwan321@guru.sma.belajar.id').slice(0, 200),
      oldRootFolderId: (params.oldRootFolderId || '').slice(0, 200),
      oldConnectedEmail: (params.oldConnectedEmail || '').slice(0, 200),
      migrationStatus: (params.migrationStatus || '').slice(0, 80),
      lastMigratedAt: (params.lastMigratedAt || '').slice(0, 80),
      migrationSummary: (params.migrationSummary || '').slice(0, 500),
      lastSyncedAt: (params.lastSyncedAt || '').slice(0, 80),
      lastSyncedSummary: (params.lastSyncedSummary || '').slice(0, 500),
      updatedBy: params.updatedBy.slice(0, 200),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'workspace_sync_config/main');
  }
}

export async function markQueueItemsStatus(
  queueItems: SyncQueueRecord[],
  status: 'synced' | 'conflict' | 'error' | 'pending',
  errorMessage = ''
): Promise<void> {
  if (queueItems.length === 0) return;
  try {
    const chunkSize = 180;
    for (let i = 0; i < queueItems.length; i += chunkSize) {
      const batch = writeBatch(db);
      for (const q of queueItems.slice(i, i + chunkSize)) {
        batch.update(doc(db, 'sync_queue', q.id), {
          status,
          errorMessage: errorMessage.slice(0, 500),
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, 'sync_queue');
  }
}

export async function deleteSyncQueueItems(ids: string[]): Promise<void> {
  if (ids.length === 0) return;
  try {
    const chunkSize = 180;
    for (let i = 0; i < ids.length; i += chunkSize) {
      const batch = writeBatch(db);
      for (const id of ids.slice(i, i + chunkSize)) {
        batch.delete(doc(db, 'sync_queue', id));
      }
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, 'sync_queue');
  }
}

export async function recordSyncHistory(params: {
  operationType: string;
  status: 'success' | 'partial' | 'conflict' | 'error';
  itemCount: number;
  summary: string;
  errorMessage?: string;
  adminUid: string;
  adminEmail: string;
}): Promise<void> {
  const id = sanitizeId(
    `sh_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`
  );
  try {
    await setDoc(doc(db, 'sync_history', id), {
      operationType: params.operationType.slice(0, 40),
      status: params.status,
      itemCount: Math.max(0, Math.floor(params.itemCount)),
      summary: params.summary.slice(0, 1000),
      errorMessage: (params.errorMessage || '').slice(0, 1000),
      adminUid: sanitizeId(params.adminUid),
      adminEmail: params.adminEmail.slice(0, 200),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `sync_history/${id}`);
  }
}

export async function saveWorkspaceDocumentRecord(params: {
  documentName: string;
  folderKey: WorkspaceFolderKey;
  folderName: string;
  visibility: 'Internal' | 'Publik';
  description?: string;
  driveFileId: string;
  driveWebViewLink?: string;
  publicDocumentId?: string;
  mimeType?: string;
  fileSize?: string;
  uploadedBy: string;
}): Promise<string> {
  const id = sanitizeId(
    `wdoc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`
  );
  try {
    await setDoc(doc(db, 'workspace_documents', id), {
      documentName: params.documentName.slice(0, 240),
      folderKey: params.folderKey,
      folderName: params.folderName.slice(0, 100),
      visibility: params.visibility,
      description: (params.description || '').slice(0, 1000),
      driveFileId: params.driveFileId.slice(0, 200),
      driveWebViewLink: (params.driveWebViewLink || '').slice(0, 500),
      publicDocumentId: (params.publicDocumentId || '').slice(0, 128),
      mimeType: (params.mimeType || '').slice(0, 160),
      fileSize: (params.fileSize || '').slice(0, 40),
      uploadedBy: params.uploadedBy.slice(0, 200),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.CREATE,
      `workspace_documents/${id}`
    );
  }
}

export async function deleteWorkspaceDocumentRecord(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'workspace_documents', id));
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.DELETE,
      `workspace_documents/${id}`
    );
  }
}

export async function saveWorkspaceBackupRecord(params: {
  backupName: string;
  driveFileId: string;
  driveWebViewLink?: string;
  folderName: string;
  memberCount: number;
  schoolCount: number;
  contentCount: number;
  createdBy: string;
}): Promise<string> {
  const id = sanitizeId(
    `wbak_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`
  );
  try {
    await setDoc(doc(db, 'workspace_backups', id), {
      backupName: params.backupName.slice(0, 240),
      driveFileId: params.driveFileId.slice(0, 200),
      driveWebViewLink: (params.driveWebViewLink || '').slice(0, 500),
      folderName: params.folderName.slice(0, 100),
      memberCount: Math.max(0, Math.floor(params.memberCount)),
      schoolCount: Math.max(0, Math.floor(params.schoolCount)),
      contentCount: Math.max(0, Math.floor(params.contentCount)),
      createdBy: params.createdBy.slice(0, 200),
      createdAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.CREATE,
      `workspace_backups/${id}`
    );
  }
}

export async function deleteWorkspaceBackupRecord(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'workspace_backups', id));
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.DELETE,
      `workspace_backups/${id}`
    );
  }
}

export async function savePublicDocumentWithCustomId(params: {
  id?: string;
  documentName: string;
  category:
    | 'Formulir'
    | 'Administrasi organisasi'
    | 'Keanggotaan'
    | 'Surat'
    | 'Laporan'
    | 'Materi kegiatan';
  description: string;
  storageUrl: string;
  fileType: string;
  fileSize: string;
  adminEmail: string;
}): Promise<string> {
  const id = params.id
    ? sanitizeId(params.id)
    : sanitizeId(`doc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`);
  try {
    const docRef = doc(db, 'documents', id);
    const existingSnap = await getDoc(docRef);
    await setDoc(docRef, {
      documentName: params.documentName.slice(0, 240),
      category: params.category,
      description: params.description.slice(0, 1000),
      storageUrl: params.storageUrl.slice(0, 800),
      fileType: params.fileType.slice(0, 20),
      fileSize: params.fileSize.slice(0, 40),
      uploadedBy: params.adminEmail.slice(0, 200),
      createdAt: existingSnap.exists() ? existingSnap.data().createdAt : serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `documents/${id}`);
  }
}

export interface PortalBackupSnapshot {
  version: string;
  exportedAt: string;
  exportedBy: string;
  members: Array<Record<string, unknown>>;
  schools: Array<Record<string, unknown>>;
  contentItems: Array<Record<string, unknown>>;
  documents?: Array<Record<string, unknown>>;
  portalSettings?: Record<string, unknown> | null;
}

export async function restorePortalFromBackupSnapshot(params: {
  snapshot: PortalBackupSnapshot;
  adminUid: string;
  adminEmail: string;
}): Promise<{ members: number; schools: number; contentItems: number }> {
  const { snapshot, adminUid, adminEmail } = params;
  try {
    const [existingMembersSnap, existingSchoolsSnap, existingContentSnap] = await Promise.all([
      getDocs(collection(db, 'members')),
      getDocs(collection(db, 'schools')),
      getDocs(collection(db, 'organization_content')),
    ]);

    const memberCreatedAt = new Map<string, unknown>();
    existingMembersSnap.docs.forEach((d) => memberCreatedAt.set(d.id, d.data().createdAt));

    const schoolCreatedAt = new Map<string, unknown>();
    existingSchoolsSnap.docs.forEach((d) => schoolCreatedAt.set(d.id, d.data().createdAt));

    const contentCreatedAt = new Map<string, unknown>();
    existingContentSnap.docs.forEach((d) => contentCreatedAt.set(d.id, d.data().createdAt));

    const chunkSize = 180;

    const schoolsList = Array.isArray(snapshot.schools) ? snapshot.schools : [];
    for (let i = 0; i < schoolsList.length; i += chunkSize) {
      const batch = writeBatch(db);
      for (const s of schoolsList.slice(i, i + chunkSize)) {
        const id = sanitizeId(String(s.id || ''));
        if (!id) continue;
        batch.set(doc(db, 'schools', id), {
          schoolName: String(s.schoolName || 'Belum tersedia').slice(0, 200),
          province: String(s.province || 'Banten').slice(0, 100),
          city: String(s.city || 'Kota Tangerang Selatan').slice(0, 100),
          district: String(s.district || '').slice(0, 100),
          verificationStatus: String(s.verificationStatus || 'Disetujui').slice(0, 60),
          isUnidentified: Boolean(s.isUnidentified),
          createdAt: schoolCreatedAt.get(id) ?? serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
    }

    const membersList = Array.isArray(snapshot.members) ? snapshot.members : [];
    for (let i = 0; i < membersList.length; i += chunkSize) {
      const batch = writeBatch(db);
      for (const m of membersList.slice(i, i + chunkSize)) {
        const id = sanitizeId(String(m.id || ''));
        if (!id) continue;
        batch.set(doc(db, 'members', id), {
          sourceNumber: Number.isFinite(Number(m.sourceNumber)) ? Math.max(0, Math.floor(Number(m.sourceNumber))) : 0,
          sourceName: String(m.sourceName || m.fullName || 'Anggota').slice(0, 200),
          sourceSchool: String(m.sourceSchool || m.schoolName || '-').slice(0, 200),
          sourcePosition: String(m.sourcePosition || m.positionName || 'Anggota').slice(0, 100),
          fullName: String(m.fullName || m.sourceName || 'Anggota').slice(0, 200),
          schoolId: sanitizeId(String(m.schoolId || 'school_belum_tersedia')),
          schoolName: String(m.schoolName || 'Belum tersedia').slice(0, 200),
          positionName: String(m.positionName || 'Anggota MGMP').slice(0, 100),
          divisionName: String(m.divisionName || '').slice(0, 150),
          organizationStatus: String(m.organizationStatus || 'Anggota MGMP').slice(0, 80),
          skPosition: String(m.skPosition || '').slice(0, 150),
          skSchool: String(m.skSchool || '').slice(0, 200),
          hasSourceConflict: Boolean(m.hasSourceConflict),
          employmentStatus: String(m.employmentStatus || 'Belum tersedia').slice(0, 50),
          membershipStatus: String(m.membershipStatus || 'Belum diperbarui').slice(0, 50),
          verificationStatus: String(m.verificationStatus || 'Belum diperbarui').slice(0, 60),
          isEmailAsName: Boolean(m.isEmailAsName),
          isSchoolMissing: Boolean(m.isSchoolMissing),
          potentialDuplicate: Boolean(m.potentialDuplicate),
          dataOrigin: String(m.dataOrigin || 'Pemulihan Cadangan Drive').slice(0, 80),
          ...(typeof m.photoDriveFileId === 'string' && m.photoDriveFileId
            ? { photoDriveFileId: m.photoDriveFileId.slice(0, 200) }
            : {}),
          ...(typeof m.ownerUid === 'string' && m.ownerUid
            ? { ownerUid: m.ownerUid.slice(0, 128) }
            : {}),
          createdAt: memberCreatedAt.get(id) ?? serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
    }

    const contentList = Array.isArray(snapshot.contentItems) ? snapshot.contentItems : [];
    for (let i = 0; i < contentList.length; i += chunkSize) {
      const batch = writeBatch(db);
      for (const c of contentList.slice(i, i + chunkSize)) {
        const id = sanitizeId(String(c.id || ''));
        if (!id) continue;
        const cType = ['profil', 'program', 'kegiatan', 'berita', 'dokumentasi'].includes(String(c.contentType))
          ? String(c.contentType)
          : 'berita';
        const pubStatus = c.publicationStatus === 'draft' ? 'draft' : 'published';
        batch.set(doc(db, 'organization_content', id), {
          contentType: cType,
          title: String(c.title || 'Konten').slice(0, 240),
          content: String(c.content || '-').slice(0, 15000),
          category: String(c.category || '').slice(0, 100),
          eventDate: String(c.eventDate || '').slice(0, 60),
          eventTime: String(c.eventTime || '').slice(0, 60),
          location: String(c.location || '').slice(0, 200),
          picName: String(c.picName || '').slice(0, 200),
          goalText: String(c.goalText || '').slice(0, 1000),
          author: String(c.author || 'Pengurus MGMP').slice(0, 150),
          imageUrl: String(c.imageUrl || '').slice(0, 800),
          attachmentUrl: String(c.attachmentUrl || '').slice(0, 800),
          statusLabel: String(c.statusLabel || '').slice(0, 80),
          publicationStatus: pubStatus,
          createdAt: contentCreatedAt.get(id) ?? serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
    }

    if (snapshot.portalSettings) {
      const st = snapshot.portalSettings;
      await setDoc(doc(db, 'portal_settings', 'main'), {
        portalTitle: String(st.portalTitle || 'Rumah Aksara').slice(0, 120),
        organizationName: String(
          st.organizationName || 'MGMP Bahasa Indonesia SMA Kota Tangerang Selatan'
        ).slice(0, 240),
        secretariatAddress: resolveSecretariatAddress(String(st.secretariatAddress || '')).slice(0, 400),
        chairpersonName: String(st.chairpersonName || '').slice(0, 200),
        secretaryName: String(st.secretaryName || '').slice(0, 200),
        treasurerName: String(st.treasurerName || '').slice(0, 200),
        announcementBanner: String(st.announcementBanner || '').slice(0, 500),
        updatedBy: adminEmail.slice(0, 200),
        updatedAt: serverTimestamp(),
      });
    }

    await recordSyncHistory({
      operationType: 'RESTORE_BACKUP',
      status: 'success',
      itemCount: membersList.length + schoolsList.length + contentList.length,
      summary: `Memulihkan ${membersList.length} anggota, ${schoolsList.length} sekolah, dan ${contentList.length} konten dari cadangan Google Drive.`,
      adminUid,
      adminEmail,
    });

    return {
      members: membersList.length,
      schools: schoolsList.length,
      contentItems: contentList.length,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'restore_backup');
  }
}
