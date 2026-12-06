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
import { isSupabaseConfigured, getSupabaseClient } from '../lib/supabase';
import {
  fetchAdminDataFromSupabase,
  fetchPublicPortalDataFromSupabase,
} from '../lib/supabaseStore';
import { subscribeWorkspaceAdminData } from '../lib/workspaceSyncStore';
import type {
  ActivityLogItem,
  AttendanceRecord,
  AttendanceSignatureRecord,
  BidangRecord,
  ConfirmationFormRecord,
  DocumentItem,
  JabatanRecord,
  MemberPhotoRecord,
  MemberPrivate,
  MemberPublic,
  MembershipUpdateRecord,
  OrganizationContentItem,
  PortalSettingsRecord,
  PortalUserRoleRecord,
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
  activeBackend: 'supabase' | 'firebase';
  supabaseConfigured: boolean;
  driveAccessToken: string | null;
  members: MemberPublic[];
  memberPhotos: Record<string, MemberPhotoRecord>;
  schools: SchoolRecord[];
  bidangList: BidangRecord[];
  jabatanList: JabatanRecord[];
  contentItems: OrganizationContentItem[];
  allContentItems: OrganizationContentItem[];
  documents: DocumentItem[];
  internalDocuments: DocumentItem[];
  portalSettings: PortalSettingsRecord | null;
  privateMembers: Record<string, MemberPrivate>;
  membershipUpdates: MembershipUpdateRecord[];
  confirmationForms: ConfirmationFormRecord[];
  attendances: AttendanceRecord[];
  attendanceSignatures: Record<string, AttendanceSignatureRecord>;
  activityLogs: ActivityLogItem[];
  userRoles: PortalUserRoleRecord[];
  workspaceConfig: WorkspaceSyncConfigRecord | null;
  syncQueue: SyncQueueRecord[];
  syncHistory: SyncHistoryRecord[];
  workspaceDocs: WorkspaceDocumentRecord[];
  workspaceBackups: WorkspaceBackupRecord[];
  pendingSyncCount: number;
  isUsingSeedFallback: boolean;
  loadingData: boolean;
  refreshPortalData: () => Promise<void>;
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
  const supabaseConfigured = isSupabaseConfigured();
  const activeBackend: 'supabase' | 'firebase' = supabaseConfigured ? 'supabase' : 'firebase';

  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [driveAccessToken, setDriveAccessToken] = useState<string | null>(null);

  const [dbMembers, setDbMembers] = useState<MemberPublic[]>([]);
  const [memberPhotos, setMemberPhotos] = useState<Record<string, MemberPhotoRecord>>({});
  const [dbSchools, setDbSchools] = useState<SchoolRecord[]>([]);
  const [bidangList, setBidangList] = useState<BidangRecord[]>([]);
  const [jabatanList, setJabatanList] = useState<JabatanRecord[]>([]);
  const [dbContent, setDbContent] = useState<OrganizationContentItem[]>([]);
  const [dbDocuments, setDbDocuments] = useState<DocumentItem[]>([]);
  const [internalDocuments, setInternalDocuments] = useState<DocumentItem[]>([]);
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
  const [userRoles, setUserRoles] = useState<PortalUserRoleRecord[]>([]);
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

  const refreshPortalData = useCallback(async () => {
    if (!supabaseConfigured) return;
    try {
      const pub = await fetchPublicPortalDataFromSupabase();
      setDbMembers(pub.members);
      setDbSchools(pub.schools);
      setBidangList(pub.bidangList);
      setJabatanList(pub.jabatanList);
      setDbDocuments(pub.documents);
      setDbContent(pub.contentItems);
      if (pub.portalSettings) setPortalSettings(pub.portalSettings);

      if (isAdmin) {
        const adm = await fetchAdminDataFromSupabase();
        setPrivateMembers(adm.privateMembers);
        setMembershipUpdates(adm.membershipUpdates);
        setAttendances(adm.attendances);
        setAttendanceSignatures(adm.attendanceSignatures);
        setActivityLogs(adm.activityLogs);
        setInternalDocuments(adm.internalDocuments);
        setUserRoles(adm.userRoles);
      }
    } catch (err) {
      console.error('Supabase sync error:', err);
    } finally {
      setLoadingData(false);
    }
  }, [supabaseConfigured, isAdmin]);

  useEffect(() => {
    if (!supabaseConfigured) {
      testFirestoreConnection();
    }
  }, [supabaseConfigured]);

  useEffect(() => {
    if (supabaseConfigured) {
      const client = getSupabaseClient();
      if (!client) {
        setAuthReady(true);
        return;
      }
      const syncSupaSession = async () => {
        const { data } = await client.auth.getSession();
        const sUser = data.session?.user;
        if (!sUser) {
          setUser(null);
          setIsAdmin(false);
          setAuthReady(true);
          return;
        }
        const pseudoUser = {
          uid: sUser.id,
          email: sUser.email || null,
          displayName:
            (sUser.user_metadata?.full_name as string | undefined) || sUser.email || 'Pengguna',
          emailVerified: Boolean(sUser.email_confirmed_at || sUser.email),
        } as User;
        setUser(pseudoUser);
        const isBootstrap = isBootstrapAdminEmail(sUser.email);
        if (isBootstrap) {
          setIsAdmin(true);
        } else {
          const { data: roleRow } = await client
            .from('pengguna_dan_hak_akses')
            .select('peran, aktif')
            .eq('id', sUser.id)
            .maybeSingle();
          setIsAdmin(
            Boolean(
              roleRow?.aktif &&
                (roleRow.peran === 'ketua' || roleRow.peran === 'admin' || roleRow.peran === 'pengurus')
            )
          );
        }
        setAuthReady(true);
      };
      void syncSupaSession();
      const { data: authListener } = client.auth.onAuthStateChange(() => {
        void syncSupaSession();
      });
      return () => authListener.subscription.unsubscribe();
    }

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
  }, [supabaseConfigured]);

  useEffect(() => {
    if (supabaseConfigured) {
      void refreshPortalData();
      return;
    }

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
  }, [supabaseConfigured, refreshPortalData]);

  useEffect(() => {
    if (supabaseConfigured) {
      if (authReady && isAdmin) {
        void refreshPortalData();
      }
      return;
    }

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
  }, [supabaseConfigured, authReady, user, isAdmin, refreshPortalData]);

  const loginWithGoogle = useCallback(async () => {
    try {
      if (supabaseConfigured) {
        const client = getSupabaseClient();
        if (client) {
          const { error } = await client.auth.signInWithOAuth({
            provider: 'google',
            options: { redirectTo: window.location.href },
          });
          if (error) throw new Error(error.message);
          return;
        }
      }
      const res = await signInWithGoogle();
      setDriveAccessToken(res.accessToken);
      notify('success', `Berhasil masuk sebagai ${res.user.displayName || res.user.email}`);
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : 'Gagal masuk dengan Google.';
      notify('error', msg);
      throw error;
    }
  }, [notify, supabaseConfigured]);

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
    if (supabaseConfigured) {
      const client = getSupabaseClient();
      if (client) await client.auth.signOut();
    }
    await signOutUser();
    setDriveAccessToken(null);
    notify('info', 'Sesi telah diakhiri.');
  }, [notify, supabaseConfigured]);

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
    activeBackend,
    supabaseConfigured,
    driveAccessToken,
    members,
    memberPhotos,
    schools,
    bidangList,
    jabatanList,
    contentItems: dbContent,
    allContentItems,
    documents,
    internalDocuments,
    portalSettings,
    privateMembers,
    membershipUpdates,
    confirmationForms,
    attendances,
    attendanceSignatures,
    activityLogs,
    userRoles,
    workspaceConfig,
    syncQueue,
    syncHistory,
    workspaceDocs,
    workspaceBackups,
    pendingSyncCount,
    isUsingSeedFallback,
    loadingData,
    refreshPortalData,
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
