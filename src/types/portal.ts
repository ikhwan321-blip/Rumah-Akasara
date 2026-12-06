export type VerificationStatus =
  | 'Belum diperbarui'
  | 'Menunggu verifikasi'
  | 'Disetujui'
  | 'Ditolak'
  | 'Perlu perbaikan';

export type PositionType =
  | 'Ketua'
  | 'Sekretaris'
  | 'Bendahara'
  | 'Koordinator Bidang Kurikulum dan Pengembangan Pembelajaran'
  | 'Koordinator Bidang Pengembangan Profesionalisme Guru'
  | 'Koordinator Bidang Pengembangan Media dan Teknologi Pembelajaran'
  | 'Koordinator Bidang Hubungan Masyarakat'
  | 'Anggota Bidang Kurikulum dan Pengembangan Pembelajaran'
  | 'Anggota Bidang Pengembangan Profesionalisme Guru'
  | 'Anggota Bidang Pengembangan Media dan Teknologi Pembelajaran'
  | 'Anggota Bidang Hubungan Masyarakat'
  | 'Anggota MGMP'
  | string;

export type AttendanceStatus =
  | 'Hadir Luring'
  | 'Hadir Daring'
  | 'Izin'
  | 'Sakit'
  | 'Tidak Hadir';

export interface MemberPublic {
  id: string;
  sourceNumber: number;
  sourceName: string;
  sourceSchool: string;
  sourcePosition: string;
  fullName: string;
  schoolId: string;
  schoolName: string;
  positionName: PositionType;
  divisionName?: string;
  organizationStatus?: string;
  skPosition?: string;
  skSchool?: string;
  hasSourceConflict?: boolean;
  employmentStatus: string;
  membershipStatus: string;
  verificationStatus: VerificationStatus;
  isEmailAsName: boolean;
  isSchoolMissing: boolean;
  potentialDuplicate: boolean;
  dataOrigin: string;
  photoUrl?: string;
  photoDriveFileId?: string;
  ownerUid?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface MemberPhotoRecord {
  memberId: string;
  dataUrl: string;
  mimeType: string;
  driveFileId?: string;
  driveWebViewLink?: string;
  ownerUid?: string;
  updatedByUid: string;
  updatedByLabel: string;
  updatedAt?: unknown;
}

export interface MemberPrivate {
  memberId: string;
  phone: string;
  email: string;
  notes: string;
  updatedBy: string;
  updatedAt?: unknown;
}

export interface SchoolRecord {
  id: string;
  schoolName: string;
  province: string;
  city: string;
  district: string;
  verificationStatus: VerificationStatus | string;
  isUnidentified: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface MembershipUpdateRecord {
  id: string;
  submitterUid: string;
  memberId: string;
  memberName: string;
  proposedFullName: string;
  proposedSchoolId: string;
  proposedSchoolName: string;
  proposedPosition: string;
  proposedDivisionName?: string;
  proposedOrganizationStatus?: string;
  proposedEmploymentStatus: string;
  proposedMembershipStatus: string;
  proposedPhone: string;
  proposedEmail: string;
  proposedPhotoDataUrl?: string;
  verificationStatus: VerificationStatus;
  verifiedBy: string;
  notes: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ConfirmationFormRecord {
  id: string;
  schoolId: string;
  schoolName: string;
  formNumber: string;
  documentDate: string;
  signatoryName: string;
  signatoryNip: string;
  secretaryName: string;
  secretaryNip: string;
  rowCount: number;
  status: string;
  driveFileId: string;
  driveWebViewLink: string;
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface OrganizationContentItem {
  id: string;
  contentType: 'profil' | 'program' | 'kegiatan' | 'berita' | 'dokumentasi';
  title: string;
  content: string;
  category: string;
  eventDate: string;
  eventTime?: string;
  location: string;
  picName?: string;
  goalText?: string;
  author: string;
  imageUrl: string;
  attachmentUrl: string;
  statusLabel: string;
  publicationStatus: 'draft' | 'published';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AttendanceRecord {
  id: string;
  activityId: string;
  activityTitle: string;
  activityDate: string;
  memberId: string;
  memberName: string;
  schoolId: string;
  schoolName: string;
  status: AttendanceStatus;
  notes: string;
  submitterUid: string;
  submittedAt?: unknown;
}

export interface AttendanceSignatureRecord {
  id: string;
  attendanceId: string;
  activityId: string;
  memberId: string;
  submitterUid: string;
  signatureDataUrl: string;
  createdAt?: unknown;
}

export interface PortalSettingsRecord {
  id: string;
  portalTitle: string;
  organizationName: string;
  secretariatAddress: string;
  chairpersonName: string;
  secretaryName: string;
  treasurerName: string;
  announcementBanner: string;
  updatedBy: string;
  updatedAt?: unknown;
}

export interface DocumentItem {
  id: string;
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
  uploadedBy: string;
  visibility?: 'publik' | 'internal';
  sourceStorage?: 'google_drive' | 'repo_statis' | 'generator';
  driveFileId?: string;
  downloadCount?: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface BidangRecord {
  id: string;
  kodeBidang: string;
  namaBidang: string;
  deskripsi: string;
  urutan: number;
  periode: string;
  aktif: boolean;
}

export interface JabatanRecord {
  id: string;
  namaJabatan: string;
  tingkat: 'inti' | 'koordinator' | 'anggota_bidang' | 'anggota';
  bidangDefaultId: string | null;
  urutan: number;
}

export interface PortalUserRoleRecord {
  id: string;
  email: string;
  namaLengkap: string;
  peran: 'ketua' | 'admin' | 'pengurus' | 'anggota';
  aktif: boolean;
  anggotaId: string | null;
}

export interface ServerDriveStatus {
  supabaseConfigured: boolean;
  oauthConfigured: boolean;
  driveConnected: boolean;
  driveHealthy?: boolean;
  ownerEmail: string;
  rootFolderId?: string;
  folderPublikId?: string;
  folderInternalId?: string;
  lastConnectedAt?: string | null;
  redirectUri: string;
  quota: { limit?: string; usage?: string } | null;
}

export interface ActivityLogItem {
  id: string;
  adminId: string;
  adminEmail: string;
  activityType: string;
  affectedTable: string;
  affectedRecord: string;
  summary: string;
  activityTime?: unknown;
}

export interface ContactMessageItem {
  id: string;
  userId: string;
  name: string;
  email: string;
  message: string;
  createdAt?: unknown;
}

export interface SearchGroundingResult {
  answer: string;
  sources: Array<{ title: string; uri: string }>;
}

export type WorkspaceFolderKey =
  | '01_DATABASE'
  | '02_PROFIL_ORGANISASI'
  | '03_PROPOSAL_PROGRAM_KERJA'
  | '04_KEGIATAN'
  | '05_PUBLIKASI'
  | '06_SURAT_MENYURAT'
  | '07_PERANGKAT_PEMBELAJARAN'
  | '08_ARSIP'
  | 'FOTO_PROFIL_ANGGOTA'
  | 'DOKUMEN_ANGGOTA'
  | 'FORMULIR_RESMI'
  | 'ARSIP_DATA'
  | 'BACKUP_DATABASE';

export interface WorkspaceFolderMeta {
  key: WorkspaceFolderKey;
  folderName: string;
  label: string;
  description: string;
  configField:
    | 'folder01DatabaseId'
    | 'folder02ProfilId'
    | 'folder03ProposalId'
    | 'folder04KegiatanId'
    | 'folder05PublikasiId'
    | 'folder06SuratId'
    | 'folder07PerangkatId'
    | 'folder08ArsipId'
    | 'folderFotoProfilId'
    | 'folderDokumenAnggotaId'
    | 'folderFormulirResmiId'
    | 'folderArsipDataId'
    | 'folderBackupDatabaseId';
}

export interface WorkspaceSyncConfigRecord {
  id: string;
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
  updatedAt?: unknown;
}

export type SyncQueueEntityType =
  | 'anggota'
  | 'pengurus'
  | 'sekolah'
  | 'kegiatan'
  | 'program'
  | 'publikasi'
  | 'dokumen'
  | 'pengaturan';

export interface SyncQueueRecord {
  id: string;
  entityType: SyncQueueEntityType;
  entityId: string;
  action: 'create' | 'update' | 'delete';
  title: string;
  status: 'pending' | 'synced' | 'conflict' | 'error';
  errorMessage?: string;
  adminUid: string;
  adminEmail: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SyncHistoryRecord {
  id: string;
  operationType: string;
  status: 'success' | 'partial' | 'conflict' | 'error';
  itemCount: number;
  summary: string;
  errorMessage?: string;
  adminUid: string;
  adminEmail: string;
  createdAt?: unknown;
}

export interface WorkspaceDocumentRecord {
  id: string;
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
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface WorkspaceBackupRecord {
  id: string;
  backupName: string;
  driveFileId: string;
  driveWebViewLink?: string;
  folderName: string;
  memberCount: number;
  schoolCount: number;
  contentCount: number;
  createdBy: string;
  createdAt?: unknown;
}

