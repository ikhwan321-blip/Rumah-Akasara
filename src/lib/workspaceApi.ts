import { auth, getCachedDriveAccessToken, getFirebaseIdToken } from './firebase';
import type { PortalBackupSnapshot } from './workspaceSyncStore';
import {
  executeWorkspaceClientFallback,
  WorkspaceApiError,
  type WorkspaceDriveFile,
  type WorkspaceInitResponse,
  type WorkspaceInspectEntry,
  type WorkspaceInspectResponse,
  type WorkspaceSyncResponse,
} from './workspaceClientFallback';

export {
  WorkspaceApiError,
  type WorkspaceDriveFile,
  type WorkspaceInitResponse,
  type WorkspaceInspectEntry,
  type WorkspaceInspectResponse,
  type WorkspaceSyncResponse,
};

async function workspaceRequest<T>(
  path: string,
  options: RequestInit & { requireGoogleToken?: boolean } = {}
): Promise<T> {
  const { requireGoogleToken = true, ...fetchOptions } = options;
  const firebaseToken = await getFirebaseIdToken();
  const googleToken = getCachedDriveAccessToken();

  if (requireGoogleToken && !googleToken) {
    throw new WorkspaceApiError(
      'Token akses Google Drive & Sheets belum aktif pada sesi ini. Klik "Hubungkan / Perbarui Token" untuk melanjutkan.',
      401,
      'TOKEN_EXPIRED'
    );
  }

  const headers = new Headers(fetchOptions.headers);
  headers.set('Authorization', `Bearer ${firebaseToken}`);
  if (googleToken) {
    headers.set('X-Google-Access-Token', googleToken);
  }
  if (fetchOptions.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  let parsedBody: Record<string, unknown> | undefined;
  if (typeof fetchOptions.body === 'string' && fetchOptions.body.trim()) {
    try {
      parsedBody = JSON.parse(fetchOptions.body) as Record<string, unknown>;
    } catch {
      parsedBody = undefined;
    }
  }

  try {
    const res = await fetch(path, {
      ...fetchOptions,
      headers,
    });

    const contentType = res.headers.get('content-type') || '';
    const isJson = contentType.includes('application/json');

    // On free static hosting (Firebase Spark, Vercel static, Netlify, Cloudflare Pages),
    // /api/* returns 404/405 or SPA index.html (text/html). Automatically run direct Google API client mode.
    if (res.status === 404 || res.status === 405 || !isJson) {
      if (googleToken) {
        return await executeWorkspaceClientFallback<T>(
          path,
          fetchOptions.method || 'GET',
          parsedBody,
          googleToken,
          auth.currentUser?.email || ''
        );
      }
    }

    const data = (await res.json().catch(() => ({}))) as {
      error?: string;
      code?: string;
      details?: Record<string, unknown>;
    };

    if (!res.ok) {
      throw new WorkspaceApiError(
        data.error || `Permintaan gagal (${res.status}).`,
        res.status,
        data.code || 'WORKSPACE_ERROR',
        data.details
      );
    }

    return data as T;
  } catch (err) {
    if (err instanceof WorkspaceApiError) {
      throw err;
    }
    if (googleToken) {
      return executeWorkspaceClientFallback<T>(
        path,
        fetchOptions.method || 'GET',
        parsedBody,
        googleToken,
        auth.currentUser?.email || ''
      );
    }
    throw new WorkspaceApiError(
      err instanceof Error ? err.message : 'Gagal menghubungi layanan Workspace.',
      500,
      'WORKSPACE_NETWORK_ERROR'
    );
  }
}

export function checkWorkspaceStatus() {
  return workspaceRequest<{ connected: boolean; displayName: string; email: string }>(
    '/api/admin/workspace/status'
  );
}

export function initWorkspaceFolders() {
  return workspaceRequest<WorkspaceInitResponse>('/api/admin/workspace/init', {
    method: 'POST',
    body: JSON.stringify({}),
  });
}

export function inspectWorkspaceSource(rootFolderId?: string) {
  return workspaceRequest<WorkspaceInspectResponse>('/api/admin/workspace/inspect-source', {
    method: 'POST',
    body: JSON.stringify(rootFolderId ? { rootFolderId } : {}),
  });
}

export function exportDriveFileContent(fileId: string) {
  return workspaceRequest<{
    fileId: string;
    fileName: string;
    mimeType: string;
    base64Content: string;
    size: number;
  }>('/api/admin/workspace/export-file-content', {
    method: 'POST',
    body: JSON.stringify({ fileId }),
  });
}

export function uploadMemberPhotoToDrive(params: {
  folderId: string;
  memberId: string;
  memberName: string;
  dataUrl: string;
}) {
  return workspaceRequest<{ file: WorkspaceDriveFile }>('/api/admin/workspace/upload-member-photo', {
    method: 'POST',
    body: JSON.stringify(params),
  });
}

export function listWorkspaceFolderFiles(folderId: string) {
  return workspaceRequest<{ files: WorkspaceDriveFile[] }>(
    `/api/admin/workspace/files?folderId=${encodeURIComponent(folderId)}`
  );
}

export function syncMasterSpreadsheet(params: {
  spreadsheetId: string;
  lastSyncedAt?: string;
  forceOverwrite?: boolean;
  payload: {
    members: Array<Record<string, unknown>>;
    officers: Array<Record<string, unknown>>;
    schools: Array<Record<string, unknown>>;
    activities: Array<Record<string, unknown>>;
    programs: Array<Record<string, unknown>>;
    publications: Array<Record<string, unknown>>;
    settings: Record<string, unknown>;
  };
}) {
  return workspaceRequest<WorkspaceSyncResponse>('/api/admin/workspace/sync', {
    method: 'POST',
    body: JSON.stringify(params),
  });
}

export function uploadWorkspaceDriveFile(params: {
  folderId: string;
  fileName: string;
  mimeType: string;
  base64Content: string;
  visibility: 'Internal' | 'Publik';
}) {
  return workspaceRequest<{ file: WorkspaceDriveFile }>('/api/admin/workspace/upload', {
    method: 'POST',
    body: JSON.stringify(params),
  });
}

export function deleteWorkspaceDriveFile(fileId: string) {
  return workspaceRequest<{ deleted: boolean; fileId: string }>(
    `/api/admin/workspace/files/${encodeURIComponent(fileId)}`,
    { method: 'DELETE' }
  );
}

export function createDriveBackupSnapshot(params: {
  folderId: string;
  fileName: string;
  snapshot: PortalBackupSnapshot;
}) {
  return workspaceRequest<{ file: WorkspaceDriveFile }>('/api/admin/workspace/backup', {
    method: 'POST',
    body: JSON.stringify(params),
  });
}

export function fetchDriveBackupSnapshot(fileId: string) {
  return workspaceRequest<{ snapshot: PortalBackupSnapshot }>(
    `/api/admin/workspace/backup/${encodeURIComponent(fileId)}`
  );
}
