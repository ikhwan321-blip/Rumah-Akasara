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
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import {
  isLegacySecretariatAddress,
  OFFICIAL_ORG_IDENTITY,
  OFFICIAL_SEED_DOCUMENTS,
  OFFICIAL_SEED_MEMBERS,
  OFFICIAL_SEED_PRIVATE_NOTES,
  OFFICIAL_SEED_SCHOOLS,
  resolveSecretariatAddress,
} from './officialSeedData';
import { enqueueSyncChange } from './workspaceSyncStore';
import { slugifySchoolId, type ParsedExcelMemberRow } from './documentExport';
import type {
  ActivityLogItem,
  AttendanceRecord,
  AttendanceSignatureRecord,
  AttendanceStatus,
  ConfirmationFormRecord,
  DocumentItem,
  MemberPhotoRecord,
  MemberPrivate,
  MemberPublic,
  MembershipUpdateRecord,
  OrganizationContentItem,
  PortalSettingsRecord,
  SchoolRecord,
} from '../types/portal';

function sanitizeId(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
}

export async function logAdminActivity(params: {
  adminId: string;
  adminEmail: string;
  activityType: string;
  affectedTable: string;
  affectedRecord: string;
  summary: string;
}): Promise<void> {
  const id = sanitizeId(`log_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`);
  try {
    await setDoc(doc(db, 'activity_logs', id), {
      adminId: sanitizeId(params.adminId),
      adminEmail: params.adminEmail.slice(0, 200),
      activityType: params.activityType.slice(0, 80),
      affectedTable: params.affectedTable.slice(0, 80),
      affectedRecord: params.affectedRecord.slice(0, 200),
      summary: params.summary.slice(0, 1000),
      activityTime: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `activity_logs/${id}`);
  }
}

export function deriveDivisionFromPosition(positionName: string): string {
  if (
    positionName === 'Ketua' ||
    positionName === 'Sekretaris' ||
    positionName === 'Bendahara'
  ) {
    return 'Pengurus Inti';
  }
  const match = /(?:Koordinator|Anggota)\s+(Bidang\s+.+)$/i.exec(positionName.trim());
  if (match) {
    return match[1];
  }
  return '';
}

export async function syncOfficialPdfRosterToFirestore(
  adminUid: string,
  adminEmail: string,
  onlyIfMissingOrLegacySeed = false
): Promise<{ syncedMembers: number; syncedSchools: number }> {
  try {
    const [existingMembersSnap, existingSchoolsSnap, existingDocsSnap] = await Promise.all([
      getDocs(collection(db, 'members')),
      getDocs(collection(db, 'schools')),
      getDocs(collection(db, 'documents')),
    ]);

    const existingMemberDataMap = new Map<string, Record<string, unknown>>();
    existingMembersSnap.docs.forEach((d) => existingMemberDataMap.set(d.id, d.data()));

    const existingSchoolCreatedAt = new Map<string, unknown>();
    existingSchoolsSnap.docs.forEach((d) => existingSchoolCreatedAt.set(d.id, d.data().createdAt));

    const existingDocCreatedAt = new Map<string, unknown>();
    existingDocsSnap.docs.forEach((d) => existingDocCreatedAt.set(d.id, d.data().createdAt));

    const isLegacySmallSeed =
      existingMembersSnap.size > 0 &&
      existingMembersSnap.size <= 6 &&
      existingMembersSnap.docs.every((d) => d.id.startsWith('mem_seed_'));

    const arieData = existingMemberDataMap.get('mem_xl_97') as
      | Partial<MemberPublic>
      | undefined;
    const needsSk2026Upgrade =
      existingMembersSnap.size > 0 &&
      !isLegacySmallSeed &&
      (!arieData ||
        arieData.positionName !== 'Ketua' ||
        !arieData.organizationStatus);

    const hasProposalDoc = existingDocCreatedAt.has('doc_pdf_proposal_2026_2029');
    const settingsCheckSnap = await getDoc(doc(db, 'portal_settings', 'main'));
    const existingSettingsData = settingsCheckSnap.exists()
      ? (settingsCheckSnap.data() as Partial<PortalSettingsRecord>)
      : null;
    const needsSecretariatMigration = isLegacySecretariatAddress(
      existingSettingsData?.secretariatAddress
    );

    if (onlyIfMissingOrLegacySeed && !hasProposalDoc) {
      const proposalDoc = OFFICIAL_SEED_DOCUMENTS.find(
        (d) => d.id === 'doc_pdf_proposal_2026_2029'
      );
      if (proposalDoc) {
        await setDoc(doc(db, 'documents', proposalDoc.id), {
          documentName: proposalDoc.documentName.slice(0, 240),
          category: proposalDoc.category,
          description: proposalDoc.description.slice(0, 1000),
          storageUrl: proposalDoc.storageUrl.slice(0, 800),
          fileType: proposalDoc.fileType.slice(0, 20),
          fileSize: proposalDoc.fileSize.slice(0, 40),
          uploadedBy: proposalDoc.uploadedBy.slice(0, 200),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    }

    if (onlyIfMissingOrLegacySeed && needsSecretariatMigration) {
      await setDoc(doc(db, 'portal_settings', 'main'), {
        portalTitle: (existingSettingsData?.portalTitle || OFFICIAL_ORG_IDENTITY.portalName).slice(0, 120),
        organizationName: (
          existingSettingsData?.organizationName || OFFICIAL_ORG_IDENTITY.organizationFull
        ).slice(0, 240),
        secretariatAddress: OFFICIAL_ORG_IDENTITY.secretariatAddress.slice(0, 400),
        chairpersonName: (
          existingSettingsData?.chairpersonName || OFFICIAL_ORG_IDENTITY.defaultChairName
        ).slice(0, 200),
        secretaryName: (
          existingSettingsData?.secretaryName || OFFICIAL_ORG_IDENTITY.defaultSecretaryName
        ).slice(0, 200),
        treasurerName: (
          existingSettingsData?.treasurerName || OFFICIAL_ORG_IDENTITY.defaultTreasurerName
        ).slice(0, 200),
        announcementBanner: (existingSettingsData?.announcementBanner || '').slice(0, 500),
        updatedBy: adminEmail.slice(0, 200),
        updatedAt: serverTimestamp(),
      });
    }

    if (
      onlyIfMissingOrLegacySeed &&
      !existingMembersSnap.empty &&
      !isLegacySmallSeed &&
      !needsSk2026Upgrade
    ) {
      return { syncedMembers: 0, syncedSchools: 0 };
    }

    const chunkSize = 180;

    // Clean up legacy 5-row seed docs if migrating
    if (isLegacySmallSeed) {
      const cleanBatch = writeBatch(db);
      for (const oldDoc of existingMembersSnap.docs) {
        cleanBatch.delete(doc(db, 'members', oldDoc.id));
        cleanBatch.delete(doc(db, 'members_private', oldDoc.id));
      }
      cleanBatch.delete(doc(db, 'schools', 'school_sman_1_tangerang_selatan'));
      await cleanBatch.commit();
      existingMemberDataMap.clear();
    }

    // Write all official schools (preserving createdAt if doc exists)
    for (let i = 0; i < OFFICIAL_SEED_SCHOOLS.length; i += chunkSize) {
      const batch = writeBatch(db);
      for (const school of OFFICIAL_SEED_SCHOOLS.slice(i, i + chunkSize)) {
        const prevCreatedAt = existingSchoolCreatedAt.get(school.id);
        batch.set(doc(db, 'schools', school.id), {
          schoolName: school.schoolName.slice(0, 200),
          province: school.province.slice(0, 100),
          city: school.city.slice(0, 100),
          district: school.district.slice(0, 100),
          verificationStatus: school.verificationStatus.slice(0, 60),
          isUnidentified: school.isUnidentified,
          createdAt: prevCreatedAt ?? serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
    }

    // Write/upgrade all 102 official PDF + SK 2026-2029 members
    let syncedMembers = 0;
    for (let i = 0; i < OFFICIAL_SEED_MEMBERS.length; i += chunkSize) {
      const batch = writeBatch(db);
      let hasOps = false;
      for (const member of OFFICIAL_SEED_MEMBERS.slice(i, i + chunkSize)) {
        const existingData = existingMemberDataMap.get(member.id) as
          | Partial<MemberPublic>
          | undefined;

        if (
          onlyIfMissingOrLegacySeed &&
          !isLegacySmallSeed &&
          !needsSk2026Upgrade &&
          existingData
        ) {
          continue;
        }

        hasOps = true;
        syncedMembers += 1;

        // During automatic SK 2026-2029 upgrade, preserve verified user/admin edits to name/employment/activity
        const preserveExistingEdits = Boolean(onlyIfMissingOrLegacySeed && needsSk2026Upgrade && existingData);
        const resolvedFullName =
          preserveExistingEdits && existingData?.fullName && !existingData.isEmailAsName
            ? existingData.fullName
            : member.fullName;
        const resolvedEmployment =
          preserveExistingEdits &&
          existingData?.employmentStatus &&
          existingData.employmentStatus !== 'Belum tersedia'
            ? existingData.employmentStatus
            : member.employmentStatus;
        const resolvedMembership =
          preserveExistingEdits &&
          existingData?.membershipStatus &&
          existingData.membershipStatus !== 'Belum diperbarui'
            ? existingData.membershipStatus
            : member.membershipStatus;
        const resolvedVerification =
          preserveExistingEdits &&
          existingData?.verificationStatus === 'Disetujui' &&
          !member.hasSourceConflict
            ? 'Disetujui'
            : member.verificationStatus;

        batch.set(doc(db, 'members', member.id), {
          sourceNumber: member.sourceNumber,
          sourceName: member.sourceName.slice(0, 200),
          sourceSchool: member.sourceSchool.slice(0, 200),
          sourcePosition: member.sourcePosition.slice(0, 100),
          fullName: resolvedFullName.slice(0, 200),
          schoolId: member.schoolId,
          schoolName: member.schoolName.slice(0, 200),
          positionName: member.positionName.slice(0, 100),
          divisionName: (member.divisionName || '').slice(0, 150),
          organizationStatus: (member.organizationStatus || 'Anggota MGMP').slice(0, 80),
          skPosition: (member.skPosition || '').slice(0, 150),
          skSchool: (member.skSchool || '').slice(0, 200),
          hasSourceConflict: Boolean(member.hasSourceConflict),
          employmentStatus: resolvedEmployment.slice(0, 50),
          membershipStatus: resolvedMembership.slice(0, 50),
          verificationStatus: resolvedVerification,
          isEmailAsName: member.isEmailAsName,
          isSchoolMissing: member.isSchoolMissing,
          potentialDuplicate: member.potentialDuplicate,
          dataOrigin: member.dataOrigin.slice(0, 80),
          ...(typeof existingData?.photoDriveFileId === 'string' && existingData.photoDriveFileId
            ? { photoDriveFileId: existingData.photoDriveFileId.slice(0, 200) }
            : {}),
          ...(typeof existingData?.ownerUid === 'string' && existingData.ownerUid
            ? { ownerUid: existingData.ownerUid.slice(0, 128) }
            : {}),
          createdAt: existingData?.createdAt ?? serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        const priv = OFFICIAL_SEED_PRIVATE_NOTES[member.id] ?? {
          phone: '',
          email: '',
          notes: '',
        };
        if (!preserveExistingEdits) {
          batch.set(doc(db, 'members_private', member.id), {
            memberId: member.id,
            phone: priv.phone.slice(0, 40),
            email: priv.email.slice(0, 200),
            notes: priv.notes.slice(0, 1000),
            updatedBy: adminEmail.slice(0, 200),
            updatedAt: serverTimestamp(),
          });
        } else if (priv.notes) {
          // Update private notes on SK conflict members without wiping existing phone/email
          const existingPrivSnap = await getDoc(doc(db, 'members_private', member.id));
          const existingPriv = existingPrivSnap.exists()
            ? (existingPrivSnap.data() as Partial<MemberPrivate>)
            : null;
          batch.set(doc(db, 'members_private', member.id), {
            memberId: member.id,
            phone: (existingPriv?.phone ?? priv.phone).slice(0, 40),
            email: (existingPriv?.email ?? priv.email).slice(0, 200),
            notes: priv.notes.slice(0, 1000),
            updatedBy: adminEmail.slice(0, 200),
            updatedAt: serverTimestamp(),
          });
        }
      }
      if (hasOps) {
        await batch.commit();
      }
    }

    // Ensure official source documents exist (preserving createdAt if already present)
    const docBatch = writeBatch(db);
    for (const d of OFFICIAL_SEED_DOCUMENTS) {
      const prevDocCreatedAt = existingDocCreatedAt.get(d.id);
      docBatch.set(doc(db, 'documents', d.id), {
        documentName: d.documentName.slice(0, 240),
        category: d.category,
        description: d.description.slice(0, 1000),
        storageUrl: d.storageUrl.slice(0, 800),
        fileType: d.fileType.slice(0, 20),
        fileSize: d.fileSize.slice(0, 40),
        uploadedBy: d.uploadedBy.slice(0, 200),
        createdAt: prevDocCreatedAt ?? serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await docBatch.commit();

    // Sync portal_settings leadership & secretariat address if needed
    const settingsSnap = await getDoc(doc(db, 'portal_settings', 'main'));
    if (settingsSnap.exists()) {
      const st = settingsSnap.data() as Partial<PortalSettingsRecord>;
      const resolvedAddr = resolveSecretariatAddress(st.secretariatAddress);
      if (
        !st.chairpersonName ||
        st.chairpersonName === 'KHAIRUL AMAL, M.Pd.' ||
        st.secretaryName === 'Sri Widiastuti, M. Pd.' ||
        resolvedAddr !== st.secretariatAddress
      ) {
        await setDoc(doc(db, 'portal_settings', 'main'), {
          portalTitle: (st.portalTitle || OFFICIAL_ORG_IDENTITY.portalName).slice(0, 120),
          organizationName: (st.organizationName || OFFICIAL_ORG_IDENTITY.organizationFull).slice(0, 240),
          secretariatAddress: resolvedAddr.slice(0, 400),
          chairpersonName: OFFICIAL_ORG_IDENTITY.defaultChairName,
          secretaryName: OFFICIAL_ORG_IDENTITY.defaultSecretaryName,
          treasurerName: OFFICIAL_ORG_IDENTITY.defaultTreasurerName,
          announcementBanner: (st.announcementBanner || '').slice(0, 500),
          updatedBy: adminEmail.slice(0, 200),
          updatedAt: serverTimestamp(),
        });
      }
    }

    await logAdminActivity({
      adminId: adminUid,
      adminEmail,
      activityType: needsSk2026Upgrade ? 'PEMBARUAN_SK_2026_2029' : 'SINKRON_PDF_RESMI',
      affectedTable: 'members',
      affectedRecord: `batch_${OFFICIAL_SEED_MEMBERS.length}_entri`,
      summary: `Menyinkronkan ${OFFICIAL_SEED_MEMBERS.length} entri anggota, ${OFFICIAL_SEED_SCHOOLS.length} sekolah, dan struktur SK Pengurus 2026–2029.`,
    });

    return {
      syncedMembers,
      syncedSchools: OFFICIAL_SEED_SCHOOLS.length,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'members');
  }
}

export async function seedInitialOfficialDataIfEmpty(
  adminUid: string,
  adminEmail: string
): Promise<boolean> {
  const res = await syncOfficialPdfRosterToFirestore(adminUid, adminEmail, true);
  return res.syncedMembers > 0;
}

export function subscribePublicPortalData(callbacks: {
  onMembers: (members: MemberPublic[]) => void;
  onSchools: (schools: SchoolRecord[]) => void;
  onContent: (items: OrganizationContentItem[]) => void;
  onDocuments: (docs: DocumentItem[]) => void;
  onSettings: (settings: PortalSettingsRecord | null) => void;
}): Unsubscribe {
  const unsubMembers = onSnapshot(
    query(collection(db, 'members'), orderBy('sourceNumber', 'asc')),
    (snap) => {
      callbacks.onMembers(
        snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<MemberPublic, 'id'>) }))
      );
    },
    (error) => handleFirestoreError(error, OperationType.LIST, 'members')
  );

  const unsubSchools = onSnapshot(
    query(collection(db, 'schools'), orderBy('schoolName', 'asc')),
    (snap) => {
      callbacks.onSchools(
        snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<SchoolRecord, 'id'>) }))
      );
    },
    (error) => handleFirestoreError(error, OperationType.LIST, 'schools')
  );

  const unsubContent = onSnapshot(
    query(
      collection(db, 'organization_content'),
      where('publicationStatus', '==', 'published')
    ),
    (snap) => {
      callbacks.onContent(
        snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<OrganizationContentItem, 'id'>),
        }))
      );
    },
    (error) => handleFirestoreError(error, OperationType.LIST, 'organization_content')
  );

  const unsubDocs = onSnapshot(
    collection(db, 'documents'),
    (snap) => {
      callbacks.onDocuments(
        snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<DocumentItem, 'id'>) }))
      );
    },
    (error) => handleFirestoreError(error, OperationType.LIST, 'documents')
  );

  const unsubSettings = onSnapshot(
    doc(db, 'portal_settings', 'main'),
    (snap) => {
      if (snap.exists()) {
        callbacks.onSettings({
          id: snap.id,
          ...(snap.data() as Omit<PortalSettingsRecord, 'id'>),
        });
      } else {
        callbacks.onSettings(null);
      }
    },
    (error) => handleFirestoreError(error, OperationType.GET, 'portal_settings/main')
  );

  return () => {
    unsubMembers();
    unsubSchools();
    unsubContent();
    unsubDocs();
    unsubSettings();
  };
}

export function subscribeMemberPhotos(
  onPhotos: (photos: Record<string, MemberPhotoRecord>) => void
): Unsubscribe {
  return onSnapshot(
    collection(db, 'member_photos'),
    (snap) => {
      const map: Record<string, MemberPhotoRecord> = {};
      for (const d of snap.docs) {
        map[d.id] = {
          ...(d.data() as MemberPhotoRecord),
          memberId: d.id,
        };
      }
      onPhotos(map);
    },
    (error) => handleFirestoreError(error, OperationType.LIST, 'member_photos')
  );
}

export async function saveMemberPhoto(params: {
  memberId: string;
  dataUrl: string;
  mimeType: string;
  driveFileId?: string;
  driveWebViewLink?: string;
  ownerUid?: string;
  updatedByUid: string;
  updatedByLabel: string;
  alsoUpdateMemberDoc?: boolean;
}): Promise<void> {
  const memberId = sanitizeId(params.memberId);
  try {
    const photoRef = doc(db, 'member_photos', memberId);
    const existingSnap = await getDoc(photoRef);
    const prevOwner = existingSnap.exists()
      ? (existingSnap.data()?.ownerUid as string | undefined)
      : undefined;
    const resolvedOwner = params.ownerUid || prevOwner || '';

    const payload: Record<string, unknown> = {
      memberId,
      dataUrl: params.dataUrl.slice(0, 150000),
      mimeType: params.mimeType.slice(0, 40),
      updatedByUid: sanitizeId(params.updatedByUid),
      updatedByLabel: params.updatedByLabel.slice(0, 80),
      updatedAt: serverTimestamp(),
    };
    if (resolvedOwner) {
      payload.ownerUid = sanitizeId(resolvedOwner);
    }
    if (params.driveFileId !== undefined) {
      payload.driveFileId = params.driveFileId.slice(0, 200);
    } else if (existingSnap.exists() && typeof existingSnap.data()?.driveFileId === 'string') {
      payload.driveFileId = existingSnap.data().driveFileId;
    }
    if (params.driveWebViewLink !== undefined) {
      payload.driveWebViewLink = params.driveWebViewLink.slice(0, 500);
    } else if (existingSnap.exists() && typeof existingSnap.data()?.driveWebViewLink === 'string') {
      payload.driveWebViewLink = existingSnap.data().driveWebViewLink;
    }

    await setDoc(photoRef, payload);

    if (params.alsoUpdateMemberDoc && params.driveFileId !== undefined) {
      await updateDoc(doc(db, 'members', memberId), {
        photoDriveFileId: params.driveFileId.slice(0, 200),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `member_photos/${memberId}`);
  }
}

export async function deleteMemberPhoto(params: {
  memberId: string;
  alsoClearMemberDriveMeta?: boolean;
}): Promise<void> {
  const memberId = sanitizeId(params.memberId);
  try {
    await deleteDoc(doc(db, 'member_photos', memberId));
    if (params.alsoClearMemberDriveMeta) {
      const memSnap = await getDoc(doc(db, 'members', memberId));
      if (memSnap.exists() && memSnap.data()?.photoDriveFileId) {
        await updateDoc(doc(db, 'members', memberId), {
          photoDriveFileId: '',
          updatedAt: serverTimestamp(),
        });
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `member_photos/${memberId}`);
  }
}

export function subscribeAdminData(callbacks: {
  onPrivateMembers: (records: Record<string, MemberPrivate>) => void;
  onUpdates: (updates: MembershipUpdateRecord[]) => void;
  onForms: (forms: ConfirmationFormRecord[]) => void;
  onAllContent: (items: OrganizationContentItem[]) => void;
  onAttendances: (rows: AttendanceRecord[]) => void;
  onAttendanceSignatures: (sigs: Record<string, AttendanceSignatureRecord>) => void;
  onLogs: (logs: ActivityLogItem[]) => void;
}): Unsubscribe {
  const unsubPrivate = onSnapshot(
    collection(db, 'members_private'),
    (snap) => {
      const map: Record<string, MemberPrivate> = {};
      for (const d of snap.docs) {
        map[d.id] = d.data() as MemberPrivate;
      }
      callbacks.onPrivateMembers(map);
    },
    (error) => handleFirestoreError(error, OperationType.LIST, 'members_private')
  );

  const unsubUpdates = onSnapshot(
    collection(db, 'membership_updates'),
    (snap) => {
      callbacks.onUpdates(
        snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<MembershipUpdateRecord, 'id'>),
        }))
      );
    },
    (error) => handleFirestoreError(error, OperationType.LIST, 'membership_updates')
  );

  const unsubForms = onSnapshot(
    collection(db, 'confirmation_forms'),
    (snap) => {
      callbacks.onForms(
        snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<ConfirmationFormRecord, 'id'>),
        }))
      );
    },
    (error) => handleFirestoreError(error, OperationType.LIST, 'confirmation_forms')
  );

  const unsubAllContent = onSnapshot(
    collection(db, 'organization_content'),
    (snap) => {
      callbacks.onAllContent(
        snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<OrganizationContentItem, 'id'>),
        }))
      );
    },
    (error) => handleFirestoreError(error, OperationType.LIST, 'organization_content')
  );

  const unsubAttendances = onSnapshot(
    query(collection(db, 'attendances'), orderBy('submittedAt', 'desc')),
    (snap) => {
      callbacks.onAttendances(
        snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<AttendanceRecord, 'id'>),
        }))
      );
    },
    (error) => handleFirestoreError(error, OperationType.LIST, 'attendances')
  );

  const unsubAttendanceSigs = onSnapshot(
    collection(db, 'attendance_signatures'),
    (snap) => {
      const map: Record<string, AttendanceSignatureRecord> = {};
      for (const d of snap.docs) {
        map[d.id] = {
          id: d.id,
          ...(d.data() as Omit<AttendanceSignatureRecord, 'id'>),
        };
      }
      callbacks.onAttendanceSignatures(map);
    },
    (error) => handleFirestoreError(error, OperationType.LIST, 'attendance_signatures')
  );

  const unsubLogs = onSnapshot(
    query(collection(db, 'activity_logs'), orderBy('activityTime', 'desc')),
    (snap) => {
      callbacks.onLogs(
        snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<ActivityLogItem, 'id'>),
        }))
      );
    },
    (error) => handleFirestoreError(error, OperationType.LIST, 'activity_logs')
  );

  return () => {
    unsubPrivate();
    unsubUpdates();
    unsubForms();
    unsubAllContent();
    unsubAttendances();
    unsubAttendanceSigs();
    unsubLogs();
  };
}

export async function checkDuplicateAttendance(
  activityId: string,
  memberId: string
): Promise<boolean> {
  const attendanceId = sanitizeId(`${activityId}__${memberId}`);
  try {
    const snap = await getDoc(doc(db, 'attendances', attendanceId));
    return snap.exists();
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `attendances/${attendanceId}`);
  }
}

export async function submitAttendanceWithSignature(params: {
  activityId: string;
  activityTitle: string;
  activityDate: string;
  memberId: string;
  memberName: string;
  schoolId: string;
  schoolName: string;
  status: AttendanceStatus;
  notes: string;
  signatureDataUrl: string;
  submitterUid: string;
}): Promise<string> {
  const attendanceId = sanitizeId(`${params.activityId}__${params.memberId}`);
  try {
    const existing = await getDoc(doc(db, 'attendances', attendanceId));
    if (existing.exists()) {
      throw new Error(
        `Kehadiran untuk ${params.memberName} pada kegiatan ini sudah tercatat sebelumnya (duplikat ditolak).`
      );
    }

    const batch = writeBatch(db);
    batch.set(doc(db, 'attendances', attendanceId), {
      activityId: sanitizeId(params.activityId),
      activityTitle: params.activityTitle.slice(0, 240),
      activityDate: (params.activityDate || '').slice(0, 60),
      memberId: sanitizeId(params.memberId),
      memberName: params.memberName.slice(0, 200),
      schoolId: sanitizeId(params.schoolId),
      schoolName: params.schoolName.slice(0, 200),
      status: params.status,
      notes: params.notes.slice(0, 500),
      submitterUid: sanitizeId(params.submitterUid),
      submittedAt: serverTimestamp(),
    });

    batch.set(doc(db, 'attendance_signatures', attendanceId), {
      attendanceId,
      activityId: sanitizeId(params.activityId),
      memberId: sanitizeId(params.memberId),
      submitterUid: sanitizeId(params.submitterUid),
      signatureDataUrl: params.signatureDataUrl.slice(0, 150000),
      createdAt: serverTimestamp(),
    });

    await batch.commit();
    return attendanceId;
  } catch (error) {
    if (error instanceof Error && error.message.includes('duplikat ditolak')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.CREATE, `attendances/${attendanceId}`);
  }
}

export async function deleteAttendanceByAdmin(
  attendanceId: string,
  memberName: string,
  adminUid: string,
  adminEmail: string
): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'attendances', attendanceId));
    batch.delete(doc(db, 'attendance_signatures', attendanceId));
    await batch.commit();

    await logAdminActivity({
      adminId: adminUid,
      adminEmail,
      activityType: 'HAPUS_KEHADIRAN',
      affectedTable: 'attendances',
      affectedRecord: attendanceId,
      summary: `Menghapus catatan kehadiran atas nama ${memberName}.`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `attendances/${attendanceId}`);
  }
}

export async function savePortalSettings(params: {
  portalTitle: string;
  organizationName: string;
  secretariatAddress: string;
  chairpersonName: string;
  secretaryName: string;
  treasurerName: string;
  announcementBanner: string;
  adminUid: string;
  adminEmail: string;
}): Promise<void> {
  try {
    await setDoc(doc(db, 'portal_settings', 'main'), {
      portalTitle: params.portalTitle.slice(0, 120),
      organizationName: params.organizationName.slice(0, 240),
      secretariatAddress: params.secretariatAddress.slice(0, 400),
      chairpersonName: params.chairpersonName.slice(0, 200),
      secretaryName: params.secretaryName.slice(0, 200),
      treasurerName: params.treasurerName.slice(0, 200),
      announcementBanner: params.announcementBanner.slice(0, 500),
      updatedBy: params.adminEmail.slice(0, 200),
      updatedAt: serverTimestamp(),
    });

    await logAdminActivity({
      adminId: params.adminUid,
      adminEmail: params.adminEmail,
      activityType: 'UBAH_PENGATURAN_WEBSITE',
      affectedTable: 'portal_settings',
      affectedRecord: 'main',
      summary: `Memperbarui pengaturan identitas dan pengumuman portal ${params.portalTitle}.`,
    });

    await enqueueSyncChange({
      entityType: 'pengaturan',
      entityId: 'main',
      action: 'update',
      title: `Pengaturan Portal (${params.portalTitle})`,
      adminUid: params.adminUid,
      adminEmail: params.adminEmail,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'portal_settings/main');
  }
}

export async function importExcelMembersBatch(
  rows: ParsedExcelMemberRow[],
  adminUid: string,
  adminEmail: string
): Promise<number> {
  try {
    const [existingSchoolsSnap, existingMembersSnap] = await Promise.all([
      getDocs(collection(db, 'schools')),
      getDocs(collection(db, 'members')),
    ]);
    const existingSchoolCreatedAt = new Map<string, unknown>();
    existingSchoolsSnap.docs.forEach((d) => existingSchoolCreatedAt.set(d.id, d.data().createdAt));

    const existingMemberDataMap = new Map<string, Record<string, unknown>>();
    existingMembersSnap.docs.forEach((d) => existingMemberDataMap.set(d.id, d.data()));

    const schoolMap = new Map<string, { id: string; name: string; isUnidentified: boolean }>();
    for (const r of rows) {
      const id = slugifySchoolId(r.sourceSchool);
      if (!schoolMap.has(id)) {
        schoolMap.set(id, {
          id,
          name: r.isSchoolMissing ? 'Belum tersedia' : r.sourceSchool.trim(),
          isUnidentified: r.isSchoolMissing,
        });
      }
    }

    const schoolEntries = Array.from(schoolMap.values());
    const chunkSize = 180;

    for (let i = 0; i < schoolEntries.length; i += chunkSize) {
      const batch = writeBatch(db);
      for (const s of schoolEntries.slice(i, i + chunkSize)) {
        const prevCreatedAt = existingSchoolCreatedAt.get(s.id);
        batch.set(
          doc(db, 'schools', s.id),
          {
            schoolName: s.name.slice(0, 200),
            province: 'Banten',
            city: 'Kota Tangerang Selatan',
            district: '',
            verificationStatus: s.isUnidentified ? 'Belum diperbarui' : 'Menunggu verifikasi',
            isUnidentified: s.isUnidentified,
            createdAt: prevCreatedAt ?? serverTimestamp(),
            updatedAt: serverTimestamp(),
          },
          { merge: false }
        );
      }
      await batch.commit();
    }

    for (let i = 0; i < rows.length; i += chunkSize) {
      const batch = writeBatch(db);
      for (const r of rows.slice(i, i + chunkSize)) {
        const memberId = sanitizeId(`mem_xl_${r.sourceNumber}`);
        const prevData = existingMemberDataMap.get(memberId);
        const schoolId = slugifySchoolId(r.sourceSchool);
        const needsReview = r.isEmailAsName || r.isSchoolMissing || r.potentialDuplicate;
        const normalizedPos =
          r.sourcePosition.trim() === 'Anggota' ? 'Anggota MGMP' : r.sourcePosition.trim();
        const derivedDivision = deriveDivisionFromPosition(normalizedPos);

        batch.set(doc(db, 'members', memberId), {
          sourceNumber: r.sourceNumber,
          sourceName: r.sourceName.slice(0, 200),
          sourceSchool: r.sourceSchool.slice(0, 200),
          sourcePosition: r.sourcePosition.slice(0, 100),
          fullName: r.sourceName.slice(0, 200),
          schoolId,
          schoolName: r.isSchoolMissing ? 'Belum tersedia' : r.sourceSchool.slice(0, 200),
          positionName: normalizedPos.slice(0, 100),
          divisionName: derivedDivision.slice(0, 150),
          organizationStatus: 'Anggota MGMP',
          skPosition: (typeof prevData?.skPosition === 'string' ? prevData.skPosition : '').slice(0, 150),
          skSchool: (typeof prevData?.skSchool === 'string' ? prevData.skSchool : '').slice(0, 200),
          hasSourceConflict: Boolean(prevData?.hasSourceConflict),
          employmentStatus: 'Belum tersedia',
          membershipStatus: 'Belum diperbarui',
          verificationStatus: needsReview ? 'Perlu perbaikan' : 'Belum diperbarui',
          isEmailAsName: r.isEmailAsName,
          isSchoolMissing: r.isSchoolMissing,
          potentialDuplicate: r.potentialDuplicate,
          dataOrigin: 'Excel Resmi (Daftar Anggota)',
          ...(typeof prevData?.photoDriveFileId === 'string' && prevData.photoDriveFileId
            ? { photoDriveFileId: prevData.photoDriveFileId.slice(0, 200) }
            : {}),
          ...(typeof prevData?.ownerUid === 'string' && prevData.ownerUid
            ? { ownerUid: prevData.ownerUid.slice(0, 128) }
            : {}),
          createdAt: prevData?.createdAt ?? serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        batch.set(doc(db, 'members_private', memberId), {
          memberId,
          phone: '',
          email: r.isEmailAsName ? r.sourceName.slice(0, 200) : '',
          notes: needsReview
            ? [
                r.isEmailAsName ? 'Nama tercatat sebagai email pada sumber Excel.' : '',
                r.isSchoolMissing ? 'Asal sekolah bernilai "-" pada sumber Excel.' : '',
                r.potentialDuplicate ? 'Berpotensi duplikat; periksa sebelum penggabungan.' : '',
              ]
                .filter(Boolean)
                .join(' ')
            : '',
          updatedBy: adminEmail,
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
    }

    await logAdminActivity({
      adminId: adminUid,
      adminEmail,
      activityType: 'IMPOR_EXCEL',
      affectedTable: 'members',
      affectedRecord: `batch_${rows.length}_entri`,
      summary: `Mengimpor ${rows.length} entri anggota dan ${schoolEntries.length} sekolah dari file Excel resmi.`,
    });

    await enqueueSyncChange({
      entityType: 'anggota',
      entityId: `batch_${rows.length}`,
      action: 'update',
      title: `Impor Excel (${rows.length} anggota, ${schoolEntries.length} sekolah)`,
      adminUid,
      adminEmail,
    });

    return rows.length;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'members');
  }
}

export async function submitMembershipUpdateRequest(params: {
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
}): Promise<string> {
  const id = sanitizeId(`upd_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`);
  try {
    await setDoc(doc(db, 'membership_updates', id), {
      submitterUid: sanitizeId(params.submitterUid),
      memberId: sanitizeId(params.memberId),
      memberName: params.memberName.slice(0, 200),
      proposedFullName: params.proposedFullName.slice(0, 200),
      proposedSchoolId: sanitizeId(params.proposedSchoolId),
      proposedSchoolName: params.proposedSchoolName.slice(0, 200),
      proposedPosition: params.proposedPosition.slice(0, 100),
      proposedDivisionName: (params.proposedDivisionName || '').slice(0, 150),
      proposedOrganizationStatus: (params.proposedOrganizationStatus || 'Anggota MGMP').slice(0, 80),
      proposedEmploymentStatus: params.proposedEmploymentStatus.slice(0, 50),
      proposedMembershipStatus: params.proposedMembershipStatus.slice(0, 50),
      proposedPhone: params.proposedPhone.slice(0, 40),
      proposedEmail: params.proposedEmail.slice(0, 200),
      ...(params.proposedPhotoDataUrl
        ? { proposedPhotoDataUrl: params.proposedPhotoDataUrl.slice(0, 150000) }
        : {}),
      verificationStatus: 'Menunggu verifikasi',
      verifiedBy: '',
      notes: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `membership_updates/${id}`);
  }
}

export async function resubmitMembershipUpdateRequest(params: {
  updateId: string;
  proposedFullName: string;
  proposedSchoolId: string;
  proposedSchoolName: string;
  proposedEmploymentStatus: string;
  proposedMembershipStatus: string;
  proposedPhone: string;
  proposedEmail: string;
  proposedPhotoDataUrl?: string;
}): Promise<void> {
  try {
    await updateDoc(doc(db, 'membership_updates', params.updateId), {
      proposedFullName: params.proposedFullName.slice(0, 200),
      proposedSchoolId: sanitizeId(params.proposedSchoolId),
      proposedSchoolName: params.proposedSchoolName.slice(0, 200),
      proposedEmploymentStatus: params.proposedEmploymentStatus.slice(0, 50),
      proposedMembershipStatus: params.proposedMembershipStatus.slice(0, 50),
      proposedPhone: params.proposedPhone.slice(0, 40),
      proposedEmail: params.proposedEmail.slice(0, 200),
      ...(params.proposedPhotoDataUrl !== undefined
        ? { proposedPhotoDataUrl: params.proposedPhotoDataUrl.slice(0, 150000) }
        : {}),
      verificationStatus: 'Menunggu verifikasi',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `membership_updates/${params.updateId}`);
  }
}

export async function reviewMembershipUpdate(params: {
  update: MembershipUpdateRecord;
  decision: 'Disetujui' | 'Ditolak' | 'Perlu perbaikan';
  notes: string;
  adminUid: string;
  adminEmail: string;
}): Promise<void> {
  const { update, decision, notes, adminUid, adminEmail } = params;
  try {
    await updateDoc(doc(db, 'membership_updates', update.id), {
      verificationStatus: decision,
      verifiedBy: adminEmail.slice(0, 200),
      notes: notes.slice(0, 1000),
      updatedAt: serverTimestamp(),
    });

    if (decision === 'Disetujui') {
      const targetSchoolId = update.proposedSchoolId || slugifySchoolId(update.proposedSchoolName);
      const memberPatch: Record<string, unknown> = {
        fullName: update.proposedFullName.slice(0, 200),
        schoolId: targetSchoolId,
        schoolName: update.proposedSchoolName.slice(0, 200),
        employmentStatus: update.proposedEmploymentStatus.slice(0, 50),
        membershipStatus: update.proposedMembershipStatus.slice(0, 50),
        verificationStatus: 'Disetujui',
        isEmailAsName: false,
        isSchoolMissing: update.proposedSchoolName === 'Belum tersedia',
        ownerUid: sanitizeId(update.submitterUid),
        updatedAt: serverTimestamp(),
      };
      if (update.proposedOrganizationStatus) {
        memberPatch.organizationStatus = update.proposedOrganizationStatus.slice(0, 80);
      }
      await updateDoc(doc(db, 'members', update.memberId), memberPatch);

      if (update.proposedPhotoDataUrl && update.proposedPhotoDataUrl.startsWith('data:image/')) {
        const mimeMatch = /^data:(image\/(?:webp|jpeg|png));base64,/.exec(update.proposedPhotoDataUrl);
        await saveMemberPhoto({
          memberId: update.memberId,
          dataUrl: update.proposedPhotoDataUrl,
          mimeType: mimeMatch?.[1] || 'image/webp',
          ownerUid: sanitizeId(update.submitterUid),
          updatedByUid: sanitizeId(adminUid),
          updatedByLabel: 'Pengurus (Verifikasi)',
        });
      }

      await setDoc(
        doc(db, 'members_private', update.memberId),
        {
          memberId: update.memberId,
          phone: update.proposedPhone.slice(0, 40),
          email: update.proposedEmail.slice(0, 200),
          notes: notes.slice(0, 1000),
          updatedBy: adminEmail.slice(0, 200),
          updatedAt: serverTimestamp(),
        },
        { merge: false }
      );
    }

    await logAdminActivity({
      adminId: adminUid,
      adminEmail,
      activityType: `VERIFIKASI_${decision.toUpperCase().replace(/\s+/g, '_')}`,
      affectedTable: 'membership_updates',
      affectedRecord: update.memberId,
      summary: `Pengajuan ${update.memberName} ditandai "${decision}"${notes ? ` — ${notes}` : ''}.`,
    });

    if (decision === 'Disetujui') {
      await enqueueSyncChange({
        entityType: 'anggota',
        entityId: update.memberId,
        action: 'update',
        title: `Verifikasi Anggota: ${update.proposedFullName}`,
        adminUid,
        adminEmail,
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `membership_updates/${update.id}`);
  }
}

export async function saveMemberByAdmin(params: {
  memberId?: string;
  sourceNumber: number;
  fullName: string;
  schoolName: string;
  positionName: string;
  divisionName?: string;
  organizationStatus?: string;
  employmentStatus: string;
  membershipStatus: string;
  verificationStatus: MemberPublic['verificationStatus'];
  phone: string;
  email: string;
  notes: string;
  adminUid: string;
  adminEmail: string;
}): Promise<void> {
  const id = params.memberId
    ? sanitizeId(params.memberId)
    : sanitizeId(`mem_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`);
  const schoolId = slugifySchoolId(params.schoolName);
  const isMissing = params.schoolName.trim() === '-' || !params.schoolName.trim();
  const displaySchool = isMissing ? 'Belum tersedia' : params.schoolName.trim();
  const resolvedDivision =
    params.divisionName !== undefined
      ? params.divisionName
      : deriveDivisionFromPosition(params.positionName);
  const resolvedOrgStatus = params.organizationStatus || 'Anggota MGMP';

  try {
    const schoolRef = doc(db, 'schools', schoolId);
    const existingSchoolSnap = await getDoc(schoolRef);
    if (existingSchoolSnap.exists()) {
      await updateDoc(schoolRef, {
        schoolName: displaySchool.slice(0, 200),
        verificationStatus: isMissing ? 'Belum diperbarui' : 'Disetujui',
        isUnidentified: isMissing,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(schoolRef, {
        schoolName: displaySchool.slice(0, 200),
        province: 'Banten',
        city: 'Kota Tangerang Selatan',
        district: '',
        verificationStatus: isMissing ? 'Belum diperbarui' : 'Disetujui',
        isUnidentified: isMissing,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    if (params.memberId) {
      await updateDoc(doc(db, 'members', id), {
        fullName: params.fullName.slice(0, 200),
        schoolId,
        schoolName: displaySchool.slice(0, 200),
        positionName: params.positionName.slice(0, 100),
        divisionName: resolvedDivision.slice(0, 150),
        organizationStatus: resolvedOrgStatus.slice(0, 80),
        employmentStatus: params.employmentStatus.slice(0, 50),
        membershipStatus: params.membershipStatus.slice(0, 50),
        verificationStatus: params.verificationStatus,
        isEmailAsName: /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(params.fullName.trim()),
        isSchoolMissing: isMissing,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, 'members', id), {
        sourceNumber: params.sourceNumber,
        sourceName: params.fullName.slice(0, 200),
        sourceSchool: isMissing ? '-' : displaySchool.slice(0, 200),
        sourcePosition: params.positionName.slice(0, 100),
        fullName: params.fullName.slice(0, 200),
        schoolId,
        schoolName: displaySchool.slice(0, 200),
        positionName: params.positionName.slice(0, 100),
        divisionName: resolvedDivision.slice(0, 150),
        organizationStatus: resolvedOrgStatus.slice(0, 80),
        skPosition: '',
        skSchool: '',
        hasSourceConflict: false,
        employmentStatus: params.employmentStatus.slice(0, 50),
        membershipStatus: params.membershipStatus.slice(0, 50),
        verificationStatus: params.verificationStatus,
        isEmailAsName: /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(params.fullName.trim()),
        isSchoolMissing: isMissing,
        potentialDuplicate: false,
        dataOrigin: 'Input Pengurus',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    await setDoc(doc(db, 'members_private', id), {
      memberId: id,
      phone: params.phone.slice(0, 40),
      email: params.email.slice(0, 200),
      notes: params.notes.slice(0, 1000),
      updatedBy: params.adminEmail.slice(0, 200),
      updatedAt: serverTimestamp(),
    });

    await logAdminActivity({
      adminId: params.adminUid,
      adminEmail: params.adminEmail,
      activityType: params.memberId ? 'UBAH_ANGGOTA' : 'TAMBAH_ANGGOTA',
      affectedTable: 'members',
      affectedRecord: id,
      summary: `${params.memberId ? 'Memperbarui' : 'Menambahkan'} data anggota ${params.fullName} (${displaySchool}).`,
    });

    await enqueueSyncChange({
      entityType: params.positionName !== 'Anggota MGMP' ? 'pengurus' : 'anggota',
      entityId: id,
      action: params.memberId ? 'update' : 'create',
      title: `${params.fullName} (${params.positionName})`,
      adminUid: params.adminUid,
      adminEmail: params.adminEmail,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `members/${id}`);
  }
}

export async function deleteMemberByAdmin(
  memberId: string,
  memberName: string,
  adminUid: string,
  adminEmail: string
): Promise<void> {
  try {
    await deleteDoc(doc(db, 'members', memberId));
    await deleteDoc(doc(db, 'members_private', memberId));
    await logAdminActivity({
      adminId: adminUid,
      adminEmail,
      activityType: 'HAPUS_ANGGOTA',
      affectedTable: 'members',
      affectedRecord: memberId,
      summary: `Menghapus entri anggota ${memberName}.`,
    });

    await enqueueSyncChange({
      entityType: 'anggota',
      entityId: memberId,
      action: 'delete',
      title: memberName,
      adminUid,
      adminEmail,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `members/${memberId}`);
  }
}

export async function archiveConfirmationForm(params: {
  schoolId: string;
  schoolName: string;
  formNumber: string;
  documentDate: string;
  signatoryName: string;
  signatoryNip: string;
  secretaryName: string;
  secretaryNip: string;
  rowCount: number;
  driveFileId?: string;
  driveWebViewLink?: string;
  adminUid: string;
  adminEmail: string;
}): Promise<string> {
  const id = sanitizeId(`form_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`);
  try {
    await setDoc(doc(db, 'confirmation_forms', id), {
      schoolId: sanitizeId(params.schoolId),
      schoolName: params.schoolName.slice(0, 200),
      formNumber: params.formNumber.slice(0, 100),
      documentDate: params.documentDate.slice(0, 80),
      signatoryName: params.signatoryName.slice(0, 200),
      signatoryNip: params.signatoryNip.slice(0, 60),
      secretaryName: (params.secretaryName || OFFICIAL_ORG_IDENTITY.defaultSecretaryName).slice(0, 200),
      secretaryNip: params.secretaryNip.slice(0, 60),
      rowCount: params.rowCount,
      status: 'Diarsipkan',
      driveFileId: (params.driveFileId || '').slice(0, 200),
      driveWebViewLink: (params.driveWebViewLink || '').slice(0, 500),
      createdBy: sanitizeId(params.adminUid),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    await logAdminActivity({
      adminId: params.adminUid,
      adminEmail: params.adminEmail,
      activityType: 'ARSIP_FORMULIR',
      affectedTable: 'confirmation_forms',
      affectedRecord: id,
      summary: `Mengarsipkan formulir konfirmasi ${params.schoolName} (${params.formNumber}).`,
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `confirmation_forms/${id}`);
  }
}

export async function saveOrganizationContent(params: {
  id?: string;
  contentType: OrganizationContentItem['contentType'];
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
  adminUid: string;
  adminEmail: string;
}): Promise<void> {
  const id = params.id
    ? sanitizeId(params.id)
    : sanitizeId(`cnt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`);

  const payload = {
    contentType: params.contentType,
    title: params.title.slice(0, 240),
    content: params.content.slice(0, 15000),
    category: params.category.slice(0, 100),
    eventDate: params.eventDate.slice(0, 60),
    eventTime: (params.eventTime || '').slice(0, 60),
    location: params.location.slice(0, 200),
    picName: (params.picName || '').slice(0, 200),
    goalText: (params.goalText || '').slice(0, 1000),
    author: params.author.slice(0, 150),
    imageUrl: params.imageUrl.slice(0, 800),
    attachmentUrl: params.attachmentUrl.slice(0, 800),
    statusLabel: params.statusLabel.slice(0, 80),
    publicationStatus: params.publicationStatus,
  };

  try {
    if (params.id) {
      await updateDoc(doc(db, 'organization_content', id), {
        ...payload,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, 'organization_content', id), {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    await logAdminActivity({
      adminId: params.adminUid,
      adminEmail: params.adminEmail,
      activityType: params.id ? 'UBAH_KONTEN' : 'TAMBAH_KONTEN',
      affectedTable: 'organization_content',
      affectedRecord: id,
      summary: `${params.id ? 'Memperbarui' : 'Membuat'} konten ${params.contentType}: "${params.title}" (${params.publicationStatus}).`,
    });

    await enqueueSyncChange({
      entityType:
        params.contentType === 'kegiatan'
          ? 'kegiatan'
          : params.contentType === 'program'
          ? 'program'
          : 'publikasi',
      entityId: id,
      action: params.id ? 'update' : 'create',
      title: params.title,
      adminUid: params.adminUid,
      adminEmail: params.adminEmail,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `organization_content/${id}`);
  }
}

export async function deleteOrganizationContent(
  id: string,
  title: string,
  adminUid: string,
  adminEmail: string
): Promise<void> {
  try {
    await deleteDoc(doc(db, 'organization_content', id));
    await logAdminActivity({
      adminId: adminUid,
      adminEmail,
      activityType: 'HAPUS_KONTEN',
      affectedTable: 'organization_content',
      affectedRecord: id,
      summary: `Menghapus konten "${title}".`,
    });

    await enqueueSyncChange({
      entityType: 'publikasi',
      entityId: id,
      action: 'delete',
      title,
      adminUid,
      adminEmail,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `organization_content/${id}`);
  }
}

export async function saveDocumentRecord(params: {
  documentName: string;
  category: DocumentItem['category'];
  description: string;
  storageUrl: string;
  fileType: string;
  fileSize: string;
  adminUid: string;
  adminEmail: string;
}): Promise<void> {
  const id = sanitizeId(`doc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`);
  try {
    await setDoc(doc(db, 'documents', id), {
      documentName: params.documentName.slice(0, 240),
      category: params.category,
      description: params.description.slice(0, 1000),
      storageUrl: params.storageUrl.slice(0, 800),
      fileType: params.fileType.slice(0, 20),
      fileSize: params.fileSize.slice(0, 40),
      uploadedBy: params.adminEmail.slice(0, 200),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await logAdminActivity({
      adminId: params.adminUid,
      adminEmail: params.adminEmail,
      activityType: 'TAMBAH_DOKUMEN',
      affectedTable: 'documents',
      affectedRecord: id,
      summary: `Menambahkan dokumen "${params.documentName}" (${params.category}).`,
    });

    await enqueueSyncChange({
      entityType: 'dokumen',
      entityId: id,
      action: 'create',
      title: params.documentName,
      adminUid: params.adminUid,
      adminEmail: params.adminEmail,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `documents/${id}`);
  }
}

export async function deleteDocumentRecord(
  id: string,
  documentName: string,
  adminUid: string,
  adminEmail: string
): Promise<void> {
  try {
    await deleteDoc(doc(db, 'documents', id));
    await logAdminActivity({
      adminId: adminUid,
      adminEmail,
      activityType: 'HAPUS_DOKUMEN',
      affectedTable: 'documents',
      affectedRecord: id,
      summary: `Menghapus dokumen "${documentName}".`,
    });

    await enqueueSyncChange({
      entityType: 'dokumen',
      entityId: id,
      action: 'delete',
      title: documentName,
      adminUid,
      adminEmail,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `documents/${id}`);
  }
}

export async function updateSchoolByAdmin(params: {
  schoolId: string;
  schoolName: string;
  district: string;
  verificationStatus: string;
  isUnidentified: boolean;
  adminUid: string;
  adminEmail: string;
}): Promise<void> {
  try {
    await updateDoc(doc(db, 'schools', params.schoolId), {
      schoolName: params.schoolName.slice(0, 200),
      district: params.district.slice(0, 100),
      verificationStatus: params.verificationStatus.slice(0, 60),
      isUnidentified: params.isUnidentified,
      updatedAt: serverTimestamp(),
    });
    await logAdminActivity({
      adminId: params.adminUid,
      adminEmail: params.adminEmail,
      activityType: 'VERIFIKASI_SEKOLAH',
      affectedTable: 'schools',
      affectedRecord: params.schoolId,
      summary: `Memperbarui sekolah "${params.schoolName}" (${params.verificationStatus}).`,
    });

    await enqueueSyncChange({
      entityType: 'sekolah',
      entityId: params.schoolId,
      action: 'update',
      title: params.schoolName,
      adminUid: params.adminUid,
      adminEmail: params.adminEmail,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `schools/${params.schoolId}`);
  }
}

export async function submitContactMessage(params: {
  userId: string;
  name: string;
  email: string;
  message: string;
}): Promise<void> {
  const id = sanitizeId(`msg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`);
  try {
    await setDoc(doc(db, 'contact_messages', id), {
      userId: sanitizeId(params.userId),
      name: params.name.slice(0, 160),
      email: params.email.slice(0, 200),
      message: params.message.slice(0, 3000),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `contact_messages/${id}`);
  }
}
