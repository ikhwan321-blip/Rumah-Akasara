import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { doc, getDoc } from 'firebase/firestore';
import type { User } from 'firebase/auth';
import {
  clearCachedDriveAccessToken,
  db,
  getCachedDriveAccessToken,
  reconnectGoogleWorkspace,
  signInWithGoogle,
  signOutUser,
  subscribeAuth,
  testFirestoreConnection,
} from '../lib/firebase';
import {
  isBootstrapAdminEmail,
  OFFICIAL_ORG_IDENTITY,
  OFFICIAL_SEED_DOCUMENTS,
  OFFICIAL_SEED_MEMBERS,
  OFFICIAL_SEED_SCHOOLS,
} from '../lib/officialSeedData';
import {
  seedInitialOfficialDataIfEmpty,
  subscribeAdminData,
  subscribeMemberPhotos,
  subscribePublicPortalData,
} from '../lib/firestoreStore';
import { subscribeWorkspaceAdminData } from '../lib/workspaceSyncStore';
import type {
  ActivityLogItem,
  AttendanceRecord,
  AttendanceSignatureRecord,
  ConfirmationFormRecord,
  DocumentItem,
  MemberPhotoRecord,
  MemberPrivate,
  MemberPublic,
  MembershipUpdateRecord,
  OrganizationContentItem,
  PortalSettingsRecord,
  SchoolRecord,
  SyncHistoryRecord,
  SyncQueueRecord,
  WorkspaceBackupRecord,
  WorkspaceDocumentRecord,
  WorkspaceSyncConfigRecord,
} from '../types/portal';

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  text: string;
}

interface PortalContextValue {
  user: User | null;
  authReady: boolean;
  isAdmin: boolean;
  driveAccessToken: string | null;
  members: MemberPublic[];
  memberPhotos: Record<string, MemberPhotoRecord>;
  schools: SchoolRecord[];
  contentItems: OrganizationContentItem[];
  allContentItems: OrganizationContentItem[];
  documents: DocumentItem[];
  portalSettings: PortalSettingsRecord | null;
  privateMembers: Record<string, MemberPrivate>;
  membershipUpdates: MembershipUpdateRecord[];
  confirmationForms: ConfirmationFormRecord[];
  attendances: AttendanceRecord[];
  attendanceSignatures: Record<string, AttendanceSignatureRecord>;
  activityLogs: ActivityLogItem[];
  workspaceConfig: WorkspaceSyncConfigRecord | null;
  syncQueue: SyncQueueRecord[];
  syncHistory: SyncHistoryRecord[];
  workspaceDocs: WorkspaceDocumentRecord[];
  workspaceBackups: WorkspaceBackupRecord[];
  pendingSyncCount: number;
  isUsingSeedFallback: boolean;
  loadingData: boolean;
  loginWithGoogle: () => Promise<void>;
  reconnectWorkspace: (loginHint?: string) => Promise<string | null>;
  disconnectWorkspaceToken: () => void;
  logout: () => Promise<void>;
  notify: (type: ToastMessage['type'], text: string) => void;
  toasts: ToastMessage[];
  dismissToast: (id: string) => void;
}

const PortalContext = createContext<PortalContextValue | null>(null);

export function PortalProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [driveAccessToken, setDriveAccessToken] = useState<string | null>(null);

  const [dbMembers, setDbMembers] = useState<MemberPublic[]>([]);
  const [memberPhotos, setMemberPhotos] = useState<Record<string, MemberPhotoRecord>>({});
  const [dbSchools, setDbSchools] = useState<SchoolRecord[]>([]);
  const [dbContent, setDbContent] = useState<OrganizationContentItem[]>([]);
  const [dbDocuments, setDbDocuments] = useState<DocumentItem[]>([]);
  const [portalSettings, setPortalSettings] = useState<PortalSettingsRecord | null>(null);

  const [privateMembers, setPrivateMembers] = useState<Record<string, MemberPrivate>>({});
  const [membershipUpdates, setMembershipUpdates] = useState<MembershipUpdateRecord[]>([]);
  const [confirmationForms, setConfirmationForms] = useState<ConfirmationFormRecord[]>([]);
  const [allContentItems, setAllContentItems] = useState<OrganizationContentItem[]>([]);
  const [attendances, setAttendances] = useState<AttendanceRecord[]>([]);
  const [attendanceSignatures, setAttendanceSignatures] = useState<
    Record<string, AttendanceSignatureRecord>
  >({});
  const [activityLogs, setActivityLogs] = useState<ActivityLogItem[]>([]);
  const [workspaceConfig, setWorkspaceConfig] = useState<WorkspaceSyncConfigRecord | null>(null);
  const [syncQueue, setSyncQueue] = useState<SyncQueueRecord[]>([]);
  const [syncHistory, setSyncHistory] = useState<SyncHistoryRecord[]>([]);
  const [workspaceDocs, setWorkspaceDocs] = useState<WorkspaceDocumentRecord[]>([]);
  const [workspaceBackups, setWorkspaceBackups] = useState<WorkspaceBackupRecord[]>([]);
  const [loadingData, setLoadingData] = useState(true);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const notify = useCallback((type: ToastMessage['type'], text: string) => {
    const id = `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev, { id, type, text }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  useEffect(() => {
    testFirestoreConnection();
  }, []);

  useEffect(() => {
    const unsub = subscribeAuth(async (nextUser) => {
      setUser(nextUser);
      setDriveAccessToken(getCachedDriveAccessToken());

      if (!nextUser) {
        setIsAdmin(false);
        setPrivateMembers({});
        setMembershipUpdates([]);
        setConfirmationForms([]);
        setAllContentItems([]);
        setAttendances([]);
        setAttendanceSignatures({});
        setActivityLogs([]);
        setWorkspaceConfig(null);
        setSyncQueue([]);
        setSyncHistory([]);
        setWorkspaceDocs([]);
        setWorkspaceBackups([]);
        setAuthReady(true);
        return;
      }

      const isBootstrap =
        Boolean(nextUser.emailVerified) && isBootstrapAdminEmail(nextUser.email);

      if (isBootstrap) {
        setIsAdmin(true);
      } else {
        try {
          const adminSnap = await getDoc(doc(db, 'admins', nextUser.uid));
          setIsAdmin(adminSnap.exists());
        } catch {
          setIsAdmin(false);
        }
      }
      setAuthReady(true);
    });

    return () => unsub();
  }, []);

  useEffect(() => {
    let settled = false;
    const timer = window.setTimeout(() => {
      if (!settled) setLoadingData(false);
    }, 2000);

    try {
      const unsub = subscribePublicPortalData({
        onMembers: (m) => {
          setDbMembers(m);
          settled = true;
          setLoadingData(false);
        },
        onSchools: (s) => setDbSchools(s),
        onContent: (c) => setDbContent(c),
        onDocuments: (d) => setDbDocuments(d),
        onSettings: (st) => setPortalSettings(st),
      });
      const unsubPhotos = subscribeMemberPhotos((photos) => {
        setMemberPhotos(photos);
      });
      return () => {
        window.clearTimeout(timer);
        unsub();
        unsubPhotos();
      };
    } catch {
      setLoadingData(false);
      return () => window.clearTimeout(timer);
    }
  }, []);

  useEffect(() => {
    if (!authReady || !user || !isAdmin) return;

    seedInitialOfficialDataIfEmpty(user.uid, user.email || 'admin@rumahaksara').catch((err) =>
      console.error('Seed check error:', err)
    );

    const unsub = subscribeAdminData({
      onPrivateMembers: setPrivateMembers,
      onUpdates: setMembershipUpdates,
      onForms: setConfirmationForms,
      onAllContent: setAllContentItems,
      onAttendances: setAttendances,
      onAttendanceSignatures: setAttendanceSignatures,
      onLogs: setActivityLogs,
    });

    const unsubWorkspace = subscribeWorkspaceAdminData({
      onConfig: setWorkspaceConfig,
      onQueue: setSyncQueue,
      onHistory: setSyncHistory,
      onWorkspaceDocs: setWorkspaceDocs,
      onBackups: setWorkspaceBackups,
    });

    return () => {
      unsub();
      unsubWorkspace();
    };
  }, [authReady, user, isAdmin]);

  const loginWithGoogle = useCallback(async () => {
    try {
      const res = await signInWithGoogle();
      setDriveAccessToken(res.accessToken);
      notify('success', `Berhasil masuk sebagai ${res.user.displayName || res.user.email}`);
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : 'Gagal masuk dengan Google.';
      notify('error', msg);
      throw error;
    }
  }, [notify]);

  const reconnectWorkspace = useCallback(
    async (loginHint?: string) => {
      try {
        const res = await reconnectGoogleWorkspace(loginHint);
        setDriveAccessToken(res.accessToken);
        if (res.accessToken) {
          notify(
            'success',
            `Token Google Drive & Sheets terhubung untuk ${res.user.email || 'pengurus'}.`
          );
        } else {
          notify('info', 'Autentikasi berhasil, namun token akses Google Drive belum diberikan.');
        }
        return res.accessToken;
      } catch (error: unknown) {
        const msg =
          error instanceof Error ? error.message : 'Gagal menghubungkan Google Drive & Sheets.';
        notify('error', msg);
        throw error;
      }
    },
    [notify]
  );

  const disconnectWorkspaceToken = useCallback(() => {
    clearCachedDriveAccessToken();
    setDriveAccessToken(null);
    notify('info', 'Koneksi token Google Drive & Sheets pada sesi ini telah diputuskan.');
  }, [notify]);

  const logout = useCallback(async () => {
    await signOutUser();
    setDriveAccessToken(null);
    notify('info', 'Sesi telah diakhiri.');
  }, [notify]);

  const isUsingSeedFallback = dbMembers.length === 0;
  const members = useMemo(() => {
    const base = dbMembers.length > 0 ? dbMembers : OFFICIAL_SEED_MEMBERS;
    return base.map((m) => ({
      ...m,
      photoUrl: memberPhotos[m.id]?.dataUrl || m.photoUrl,
    }));
  }, [dbMembers, memberPhotos]);
  const schools = useMemo(
    () => (dbSchools.length > 0 ? dbSchools : OFFICIAL_SEED_SCHOOLS),
    [dbSchools]
  );
  const documents = useMemo(
    () => (dbDocuments.length > 0 ? dbDocuments : OFFICIAL_SEED_DOCUMENTS),
    [dbDocuments]
  );

  const pendingSyncCount = useMemo(
    () =>
      syncQueue.filter(
        (q) => q.status === 'pending' || q.status === 'error' || q.status === 'conflict'
      ).length,
    [syncQueue]
  );

  const value: PortalContextValue = {
    user,
    authReady,
    isAdmin,
    driveAccessToken,
    members,
    memberPhotos,
    schools,
    contentItems: dbContent,
    allContentItems,
    documents,
    portalSettings,
    privateMembers,
    membershipUpdates,
    confirmationForms,
    attendances,
    attendanceSignatures,
    activityLogs,
    workspaceConfig,
    syncQueue,
    syncHistory,
    workspaceDocs,
    workspaceBackups,
    pendingSyncCount,
    isUsingSeedFallback,
    loadingData,
    loginWithGoogle,
    reconnectWorkspace,
    disconnectWorkspaceToken,
    logout,
    notify,
    toasts,
    dismissToast,
  };

  return <PortalContext.Provider value={value}>{children}</PortalContext.Provider>;
}

export function usePortal() {
  const ctx = useContext(PortalContext);
  if (!ctx) throw new Error('usePortal must be used inside PortalProvider');
  return ctx;
}
