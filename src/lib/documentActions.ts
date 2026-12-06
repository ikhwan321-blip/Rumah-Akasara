import { getFirebaseIdToken } from './firebase';
import { getSupabaseAccessToken } from './supabase';
import { downloadClientGeneratedDocument, isClientGeneratedDocUrl } from './documentExport';
import type { DocumentItem } from '../types/portal';

function isSafeHref(url: string): boolean {
  const trimmed = (url || '').trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/')) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

async function resolveBearerToken(): Promise<string | null> {
  const supaToken = await getSupabaseAccessToken();
  if (supaToken) return supaToken;
  try {
    return await getFirebaseIdToken();
  } catch {
    return null;
  }
}

function saveBlobAsFile(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export async function handlePortalDocumentDownload(
  docItem: DocumentItem,
  secretariatAddress?: string
): Promise<{ ok: boolean; error?: string }> {
  const rawUrl = (docItem.storageUrl || '').trim();

  // 1. Direct client-side generator for standard DOCX & XLSX templates (always works even on static hosting)
  if (isClientGeneratedDocUrl(rawUrl)) {
    const handled = await downloadClientGeneratedDocument(rawUrl, secretariatAddress);
    if (handled) return { ok: true };
  }

  // 2. Internal document download via authenticated proxy
  if (docItem.visibility === 'internal' || rawUrl.startsWith('/api/dokumen/unduh')) {
    if (docItem.visibility === 'internal') {
      const token = await resolveBearerToken();
      if (!token) {
        return {
          ok: false,
          error: 'Dokumen internal hanya dapat diunduh setelah masuk sebagai pengurus.',
        };
      }
      const res = await fetch(rawUrl, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { error?: string };
        return { ok: false, error: err.error || `Gagal mengunduh dokumen (${res.status}).` };
      }
      const blob = await res.blob();
      const disp = res.headers.get('content-disposition') || '';
      const match = /filename="([^"]+)"/i.exec(disp);
      const ext = (docItem.fileType || 'pdf').toLowerCase();
      const fallbackName = `${docItem.documentName.replace(/[^a-zA-Z0-9._-]+/g, '_')}.${ext}`;
      saveBlobAsFile(blob, match?.[1] || fallbackName);
      return { ok: true };
    }
  }

  // 3. Safe public URL / static PDF / Google Drive public link
  if (!isSafeHref(rawUrl)) {
    return { ok: false, error: 'Tautan dokumen tidak valid atau tidak aman.' };
  }

  const anchor = document.createElement('a');
  anchor.href = rawUrl;
  anchor.target = '_blank';
  anchor.rel = 'noopener noreferrer';
  if (rawUrl.startsWith('/assets/')) {
    anchor.download = '';
  }
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  return { ok: true };
}
