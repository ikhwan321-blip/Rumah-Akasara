import { useEffect, useState } from 'react';
import { FileSpreadsheet, FileText, FolderOpen, Search, X } from 'lucide-react';
import { usePortal } from '../context/PortalContext';
import { listDriveFiles, type DriveFileItem } from '../lib/driveApi';
import { GoogleSignInButton } from './GoogleSignInButton';

interface Props {
  open: boolean;
  onClose: () => void;
  onSelectFile: (file: DriveFileItem, accessToken: string) => void;
  title?: string;
}

export function DrivePickerModal({
  open,
  onClose,
  onSelectFile,
  title = 'Pilih Berkas dari Google Drive',
}: Props) {
  const { driveAccessToken, loginWithGoogle, notify } = usePortal();
  const [search, setSearch] = useState('');
  const [files, setFiles] = useState<DriveFileItem[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open || !driveAccessToken) return;
    let cancelled = false;
    setLoading(true);
    listDriveFiles(driveAccessToken, search)
      .then((res) => {
        if (!cancelled) setFiles(res);
      })
      .catch((err) => {
        if (!cancelled) {
          notify('error', err instanceof Error ? err.message : 'Gagal memuat berkas Google Drive.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open, driveAccessToken, search, notify]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-[#172B46]/70 p-3 backdrop-blur-xs sm:p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-2xl overflow-hidden rounded-[1.5rem] border border-[#E5DEC9] bg-[#F8F5ED] shadow-2xl">
        <div className="flex items-center justify-between gap-3 border-b border-[#E5DEC9] bg-[#172B46] px-4 py-3.5 text-[#F8F5ED] sm:px-6 sm:py-4">
          <div className="flex min-w-0 items-center gap-3">
            <FolderOpen className="size-5 shrink-0 text-[#C6A46A]" />
            <h2 className="truncate font-serif text-lg sm:text-xl">{title}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup jendela Google Drive"
            className="grid size-11 shrink-0 place-items-center rounded-full border border-white/20 text-[#F8F5ED] hover:bg-white/10"
          >
            <X className="size-4" />
          </button>
        </div>

        <div className="max-h-[82dvh] overflow-y-auto p-4 sm:p-6">
          {!driveAccessToken ? (
            <div className="rounded-2xl border border-[#E5DEC9] bg-white p-5 text-center sm:p-6">
              <p className="font-serif text-lg text-[#172B46]">
                Hubungkan Akun Google Drive Terlebih Dahulu
              </p>
              <p className="mt-2 text-sm text-[#5C6575]">
                Masuk ulang dengan Google untuk memperoleh izin akses berkas Google Drive Anda pada
                sesi ini.
              </p>
              <div className="mt-5 flex justify-center">
                <GoogleSignInButton onClick={loginWithGoogle} label="Hubungkan Google Drive" />
              </div>
            </div>
          ) : (
            <>
              <div className="relative">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-[#8C96A3]" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Cari nama berkas (mis. Daftar_Anggota, Draft Formulir)..."
                  className="h-11 w-full rounded-xl border border-[#E5DEC9] bg-white pl-10 pr-4 text-sm text-[#172B46] outline-none focus:border-[#C66B4E]"
                />
              </div>

              <div className="mt-4 max-h-80 divide-y divide-[#E5DEC9] overflow-y-auto rounded-2xl border border-[#E5DEC9] bg-white">
                {loading ? (
                  <p className="p-6 text-center text-sm text-[#5C6575]">
                    Memuat daftar berkas Google Drive...
                  </p>
                ) : files.length === 0 ? (
                  <p className="p-6 text-center text-sm text-[#5C6575]">
                    Tidak ada berkas yang cocok ditemukan di Google Drive Anda.
                  </p>
                ) : (
                  files.map((file) => {
                    const isSheet =
                      file.mimeType.includes('spreadsheet') ||
                      file.name.toLowerCase().endsWith('.xlsx');
                    return (
                      <div
                        key={file.id}
                        className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-[#F8F5ED]/60"
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          {isSheet ? (
                            <FileSpreadsheet className="size-5 shrink-0 text-[#536B59]" />
                          ) : (
                            <FileText className="size-5 shrink-0 text-[#C66B4E]" />
                          )}
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-[#172B46]">
                              {file.name}
                            </p>
                            <p className="text-xs text-[#8C96A3]">
                              {file.modifiedTime
                                ? new Date(file.modifiedTime).toLocaleDateString('id-ID')
                                : 'Berkas Drive'}
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => onSelectFile(file, driveAccessToken)}
                          className="inline-flex min-h-[40px] shrink-0 items-center rounded-full bg-[#172B46] px-4 text-xs font-semibold text-[#F8F5ED] hover:bg-[#C66B4E]"
                        >
                          Pilih
                        </button>
                      </div>
                    );
                  })
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
