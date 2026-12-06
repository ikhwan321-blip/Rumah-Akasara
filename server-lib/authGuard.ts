import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { getHeader, type ApiRequest } from './httpTypes.ts';
import { getSupabaseAdmin } from './supabaseAdmin.ts';

export const BOOTSTRAP_ADMIN_EMAILS = new Set([
  'ikhwaaaans@gmail.com',
  'ikhwan321@guru.sma.belajar.id',
]);

export interface VerifiedStaffActor {
  uid: string;
  email: string;
  role: 'ketua' | 'admin' | 'pengurus';
  provider: 'supabase' | 'firebase';
}

interface FirebaseAppletConfig {
  projectId: string;
  apiKey: string;
  firestoreDatabaseId?: string;
}

function readFirebaseConfig(): FirebaseAppletConfig | null {
  try {
    const dir = path.dirname(fileURLToPath(import.meta.url));
    const cfgPath = path.resolve(dir, '..', 'firebase-applet-config.json');
    if (!fs.existsSync(cfgPath)) return null;
    return JSON.parse(fs.readFileSync(cfgPath, 'utf8')) as FirebaseAppletConfig;
  } catch {
    return null;
  }
}

export async function verifyStaffBearerToken(req: ApiRequest): Promise<VerifiedStaffActor | null> {
  const authHeader = getHeader(req, 'authorization');
  if (!authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) return null;

  // 1. Try Supabase Auth verification when configured
  const supa = getSupabaseAdmin();
  if (supa) {
    try {
      const { data, error } = await supa.auth.getUser(token);
      const user = data?.user;
      if (!error && user?.email) {
        const normalizedEmail = user.email.toLowerCase();
        if (BOOTSTRAP_ADMIN_EMAILS.has(normalizedEmail)) {
          return {
            uid: user.id,
            email: user.email,
            role: 'admin',
            provider: 'supabase',
          };
        }
        const { data: roleRow } = await supa
          .from('pengguna_dan_hak_akses')
          .select('peran, aktif')
          .eq('id', user.id)
          .maybeSingle();

        if (
          roleRow?.aktif &&
          (roleRow.peran === 'ketua' || roleRow.peran === 'admin' || roleRow.peran === 'pengurus')
        ) {
          return {
            uid: user.id,
            email: user.email,
            role: roleRow.peran,
            provider: 'supabase',
          };
        }
      }
    } catch {
      // Fall through to Firebase check if token is a Firebase ID token
    }
  }

  // 2. Verify Firebase ID Token (active while using Firestore or dual mode)
  const fbConfig = readFirebaseConfig();
  if (!fbConfig?.apiKey) return null;

  try {
    const lookupRes = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(
        fbConfig.apiKey
      )}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken: token }),
      }
    );

    if (!lookupRes.ok) return null;
    const lookupData = (await lookupRes.json()) as {
      users?: Array<{ localId?: string; email?: string; emailVerified?: boolean }>;
    };
    const fbUser = lookupData.users?.[0];
    if (!fbUser?.localId || !fbUser.email || !fbUser.emailVerified) {
      return null;
    }

    const isBootstrap = BOOTSTRAP_ADMIN_EMAILS.has(fbUser.email.toLowerCase());
    if (isBootstrap) {
      return {
        uid: fbUser.localId,
        email: fbUser.email,
        role: 'admin',
        provider: 'firebase',
      };
    }

    const dbId = fbConfig.firestoreDatabaseId || '(default)';
    const adminDocRes = await fetch(
      `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
        fbConfig.projectId
      )}/databases/${encodeURIComponent(dbId)}/documents/admins/${encodeURIComponent(
        fbUser.localId
      )}`,
      {
        headers: { Authorization: `Bearer ${token}` },
      }
    );
    if (!adminDocRes.ok) return null;

    return {
      uid: fbUser.localId,
      email: fbUser.email,
      role: 'pengurus',
      provider: 'firebase',
    };
  } catch {
    return null;
  }
}
