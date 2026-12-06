import React, { useEffect, useRef, useState } from 'react';
import { Check, ImagePlus, RotateCcw, Upload, X, ZoomIn, ZoomOut } from 'lucide-react';

interface PhotoCropModalProps {
  open: boolean;
  memberName: string;
  onClose: () => void;
  onSave: (result: { dataUrl: string; mimeType: string }) => Promise<void> | void;
}

const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB
const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp']);
const VIEWPORT_SIZE = 280;
const EXPORT_SIZE = 400;

export function PhotoCropModal({
  open,
  memberName,
  onClose,
  onSave,
}: PhotoCropModalProps) {
  const [imageEl, setImageEl] = useState<HTMLImageElement | null>(null);
  const [sourceName, setSourceName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const [saving, setSaving] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string>('');

  const dragStartRef = useRef<{ x: number; y: number; origX: number; origY: number } | null>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) {
      setImageEl(null);
      setSourceName('');
      setError(null);
      setZoom(1);
      setOffset({ x: 0, y: 0 });
      setPreviewUrl('');
      setSaving(false);
    }
  }, [open]);

  // Draw live circular preview whenever zoom/offset/image changes
  useEffect(() => {
    if (!imageEl || !previewCanvasRef.current) return;
    const canvas = previewCanvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const minDim = Math.min(imageEl.naturalWidth, imageEl.naturalHeight);
    const baseScale = VIEWPORT_SIZE / minDim;
    const totalScale = baseScale * zoom;
    const drawW = imageEl.naturalWidth * totalScale;
    const drawH = imageEl.naturalHeight * totalScale;
    const dx = (VIEWPORT_SIZE - drawW) / 2 + offset.x;
    const dy = (VIEWPORT_SIZE - drawH) / 2 + offset.y;

    ctx.clearRect(0, 0, VIEWPORT_SIZE, VIEWPORT_SIZE);
    ctx.fillStyle = '#F8F5ED';
    ctx.fillRect(0, 0, VIEWPORT_SIZE, VIEWPORT_SIZE);
    ctx.drawImage(imageEl, dx, dy, drawW, drawH);

    setPreviewUrl(canvas.toDataURL('image/jpeg', 0.72));
  }, [imageEl, zoom, offset]);

  if (!open) return null;

  const handleFilePicked = (file: File | undefined | null) => {
    if (!file) return;
    setError(null);

    const ext = file.name.split('.').pop()?.toLowerCase() || '';
    const validExt = ['jpg', 'jpeg', 'png', 'webp'].includes(ext);
    if (!ALLOWED_MIME_TYPES.has(file.type.toLowerCase()) && !validExt) {
      setError('Format berkas tidak didukung. Gunakan foto berformat JPG, JPEG, PNG, atau WEBP.');
      return;
    }

    if (file.size > MAX_FILE_SIZE_BYTES) {
      setError('Ukuran berkas melebihi batas maksimal 5 MB. Silakan pilih foto yang lebih kecil.');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        if (img.naturalWidth < 40 || img.naturalHeight < 40) {
          setError('Resolusi gambar terlalu kecil. Pilih foto dengan ukuran minimal 40×40 piksel.');
          return;
        }
        setImageEl(img);
        setSourceName(file.name);
        setZoom(1);
        setOffset({ x: 0, y: 0 });
      };
      img.onerror = () => {
        setError('Berkas gambar rusak atau tidak dapat dibaca.');
      };
      img.src = String(reader.result || '');
    };
    reader.onerror = () => {
      setError('Gagal membaca berkas foto dari perangkat.');
    };
    reader.readAsDataURL(file);
  };

  const clampOffset = (nextX: number, nextY: number, currentZoom: number) => {
    if (!imageEl) return { x: nextX, y: nextY };
    const minDim = Math.min(imageEl.naturalWidth, imageEl.naturalHeight);
    const totalScale = (VIEWPORT_SIZE / minDim) * currentZoom;
    const drawW = imageEl.naturalWidth * totalScale;
    const drawH = imageEl.naturalHeight * totalScale;
    const maxOffsetX = Math.max(0, (drawW - VIEWPORT_SIZE) / 2);
    const maxOffsetY = Math.max(0, (drawH - VIEWPORT_SIZE) / 2);
    return {
      x: Math.min(maxOffsetX, Math.max(-maxOffsetX, nextX)),
      y: Math.min(maxOffsetY, Math.max(-maxOffsetY, nextY)),
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!imageEl) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragging(true);
    dragStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      origX: offset.x,
      origY: offset.y,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging || !dragStartRef.current) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const scale = rect.width > 0 ? VIEWPORT_SIZE / rect.width : 1;
    const dx = (e.clientX - dragStartRef.current.x) * scale;
    const dy = (e.clientY - dragStartRef.current.y) * scale;
    setOffset(clampOffset(dragStartRef.current.origX + dx, dragStartRef.current.origY + dy, zoom));
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging) return;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore if already released
    }
    setDragging(false);
    dragStartRef.current = null;
  };

  const handleZoomChange = (nextZoom: number) => {
    const clampedZoom = Math.min(3, Math.max(1, nextZoom));
    setZoom(clampedZoom);
    setOffset((prev) => clampOffset(prev.x, prev.y, clampedZoom));
  };

  const handleConfirmCrop = async () => {
    if (!imageEl) return;
    setSaving(true);
    setError(null);
    try {
      const outCanvas = document.createElement('canvas');
      outCanvas.width = EXPORT_SIZE;
      outCanvas.height = EXPORT_SIZE;
      const ctx = outCanvas.getContext('2d');
      if (!ctx) {
        throw new Error('Peramban tidak mendukung pemrosesan gambar kanvas.');
      }

      const ratio = EXPORT_SIZE / VIEWPORT_SIZE;
      const minDim = Math.min(imageEl.naturalWidth, imageEl.naturalHeight);
      const totalScale = (VIEWPORT_SIZE / minDim) * zoom * ratio;
      const drawW = imageEl.naturalWidth * totalScale;
      const drawH = imageEl.naturalHeight * totalScale;
      const dx = (EXPORT_SIZE - drawW) / 2 + offset.x * ratio;
      const dy = (EXPORT_SIZE - drawH) / 2 + offset.y * ratio;

      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, EXPORT_SIZE, EXPORT_SIZE);
      ctx.drawImage(imageEl, dx, dy, drawW, drawH);

      let mimeType = 'image/webp';
      let dataUrl = outCanvas.toDataURL('image/webp', 0.84);
      if (!dataUrl.startsWith('data:image/webp')) {
        mimeType = 'image/jpeg';
        dataUrl = outCanvas.toDataURL('image/jpeg', 0.84);
      }

      // Ensure payload stays compact (< 140 KB) for snappy directory & Firestore persistence
      let quality = 0.78;
      while (dataUrl.length > 140000 && quality >= 0.45) {
        dataUrl = outCanvas.toDataURL(mimeType, quality);
        quality -= 0.1;
      }

      if (dataUrl.length > 148000) {
        mimeType = 'image/jpeg';
        dataUrl = outCanvas.toDataURL('image/jpeg', 0.6);
      }

      await onSave({ dataUrl, mimeType });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan foto profil.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-[#172B46]/75 p-3 backdrop-blur-xs sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Unggah dan potong foto profil"
    >
      <div className="w-full max-w-xl overflow-hidden rounded-[1.5rem] border border-[#E5DEC9] bg-[#F8F5ED] shadow-2xl">
        <div className="flex items-center justify-between gap-3 bg-[#172B46] px-4 py-3.5 text-[#F8F5ED] sm:px-6 sm:py-4">
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#E5C895]">
              Foto Profil Anggota
            </p>
            <h3 className="mt-0.5 truncate font-serif text-lg sm:text-xl">{memberName}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup editor foto"
            className="grid size-11 shrink-0 place-items-center rounded-full border border-white/20 hover:bg-white/10"
          >
            <X className="size-4" />
          </button>
        </div>

        <div className="max-h-[82dvh] space-y-5 overflow-y-auto p-4 sm:p-6">
          <input
            ref={fileInputRef}
            type="file"
            accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
            onChange={(e) => handleFilePicked(e.target.files?.[0])}
            className="hidden"
          />

          {error && (
            <div className="rounded-xl border border-[#C66B4E] bg-[#C66B4E]/10 px-4 py-3 text-xs font-medium text-[#8C4A32]">
              {error}
            </div>
          )}

          {!imageEl ? (
            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                handleFilePicked(e.dataTransfer.files?.[0]);
              }}
              className="flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-[#C6A46A] bg-white px-4 py-9 text-center sm:px-6 sm:py-12"
            >
              <div className="grid size-14 place-items-center rounded-full bg-[#EFE9D9] text-[#172B46]">
                <ImagePlus className="size-6 text-[#C66B4E]" />
              </div>
              <p className="mt-4 font-serif text-lg text-[#172B46]">
                Pilih atau seret foto profil Anda ke sini
              </p>
              <p className="mt-1 text-xs text-[#5C6575]">
                Format yang didukung: <strong>JPG, JPEG, PNG, WEBP</strong> · Ukuran maksimal{' '}
                <strong>5 MB</strong>
              </p>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="mt-5 inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#172B46] px-5 text-xs font-bold text-[#F8F5ED] hover:bg-[#C66B4E]"
              >
                <Upload className="size-3.5" /> Pilih Foto dari Perangkat
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-col items-center gap-5 sm:flex-row sm:items-start">
                {/* Interactive Drag & Zoom Canvas */}
                <div className="w-full max-w-[280px] shrink-0">
                  <div
                    onPointerDown={handlePointerDown}
                    onPointerMove={handlePointerMove}
                    onPointerUp={handlePointerUp}
                    onPointerCancel={handlePointerUp}
                    className={`relative aspect-square w-full touch-none overflow-hidden rounded-2xl border border-[#E5DEC9] bg-white shadow-inner ${
                      dragging ? 'cursor-grabbing' : 'cursor-grab'
                    }`}
                    title="Seret foto untuk mengatur posisi wajah"
                  >
                    <canvas
                      ref={previewCanvasRef}
                      width={VIEWPORT_SIZE}
                      height={VIEWPORT_SIZE}
                      className="block h-full w-full"
                    />
                    {/* Circular Crop Guide Mask */}
                    <div
                      className="pointer-events-none absolute inset-0 rounded-full ring-[999px] ring-[#172B46]/45"
                      aria-hidden="true"
                    />
                    <div
                      className="pointer-events-none absolute inset-0 rounded-full border-2 border-[#E5C895]"
                      aria-hidden="true"
                    />
                  </div>
                  <p className="mt-2 text-center text-[11px] text-[#5C6575]">
                    Geser foto dengan jari/tetikus untuk memposisikan wajah.
                  </p>
                </div>

                {/* Controls & Live Avatar Preview */}
                <div className="w-full space-y-4">
                  <div className="rounded-xl border border-[#E5DEC9] bg-white p-4">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-[#8C4A32]">
                      Pratinjau di Direktori
                    </p>
                    <div className="mt-3 flex items-center gap-3">
                      <div className="size-16 overflow-hidden rounded-full border-2 border-[#C6A46A] bg-[#F8F5ED]">
                        {previewUrl && (
                          <img
                            src={previewUrl}
                            alt="Pratinjau avatar bulat"
                            className="h-full w-full object-cover"
                          />
                        )}
                      </div>
                      <div className="min-w-0 text-xs">
                        <p className="truncate font-serif font-semibold text-[#172B46]">
                          {memberName}
                        </p>
                        <p className="mt-0.5 truncate text-[11px] text-[#5C6575]">{sourceName}</p>
                      </div>
                    </div>
                  </div>

                  <div className="rounded-xl border border-[#E5DEC9] bg-white p-4">
                    <div className="flex items-center justify-between text-xs font-semibold text-[#172B46]">
                      <span>Perbesaran (Zoom)</span>
                      <span className="tabular-nums text-[#8C4A32]">{zoom.toFixed(2)}×</span>
                    </div>
                    <div className="mt-2.5 flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleZoomChange(zoom - 0.15)}
                        aria-label="Perkecil"
                        className="grid size-10 shrink-0 place-items-center rounded-lg border border-[#E5DEC9] text-[#172B46] hover:bg-[#F8F5ED]"
                      >
                        <ZoomOut className="size-3.5" />
                      </button>
                      <input
                        type="range"
                        min={1}
                        max={3}
                        step={0.05}
                        value={zoom}
                        onChange={(e) => handleZoomChange(Number(e.target.value))}
                        aria-label="Slider zoom foto"
                        className="w-full accent-[#C66B4E]"
                      />
                      <button
                        type="button"
                        onClick={() => handleZoomChange(zoom + 0.15)}
                        aria-label="Perbesar"
                        className="grid size-10 shrink-0 place-items-center rounded-lg border border-[#E5DEC9] text-[#172B46] hover:bg-[#F8F5ED]"
                      >
                        <ZoomIn className="size-3.5" />
                      </button>
                    </div>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setZoom(1);
                          setOffset({ x: 0, y: 0 });
                        }}
                        className="inline-flex min-h-[40px] items-center gap-1 rounded-full border border-[#E5DEC9] px-3.5 text-[11px] font-semibold text-[#5C6575] hover:text-[#172B46]"
                      >
                        <RotateCcw className="size-3" /> Reset Posisi
                      </button>
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="inline-flex min-h-[40px] items-center gap-1 rounded-full border border-[#E5DEC9] px-3.5 text-[11px] font-semibold text-[#172B46] hover:border-[#C66B4E]"
                      >
                        <Upload className="size-3" /> Pilih Foto Lain
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap justify-end gap-2 border-t border-[#E5DEC9] pt-4">
                <button
                  type="button"
                  onClick={onClose}
                  className="min-h-[44px] rounded-full border border-[#E5DEC9] bg-white px-5 text-xs font-semibold text-[#5C6575]"
                >
                  Batal
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={handleConfirmCrop}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-[#C66B4E] px-6 text-xs font-bold text-white hover:bg-[#8A3D24] disabled:opacity-50"
                >
                  <Check className="size-3.5" />
                  {saving ? 'Menyimpan Foto...' : 'Simpan Foto Profil'}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
