import React, { useState } from 'react';
import { MapPin, Send } from 'lucide-react';
import { usePortal } from '../context/PortalContext';
import {
  buildSecretariatGoogleMapsUrl,
  OFFICIAL_ORG_IDENTITY,
  resolveSecretariatAddress,
} from '../lib/officialSeedData';
import { submitContactMessage } from '../lib/firestoreStore';
import { GoogleSignInButton } from '../components/GoogleSignInButton';

export function ContactPage() {
  const { user, portalSettings, loginWithGoogle, notify } = usePortal();
  const [name, setName] = useState(user?.displayName || '');
  const [email, setEmail] = useState(user?.email || '');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);

  const secretariatAddress = resolveSecretariatAddress(portalSettings?.secretariatAddress);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      notify('error', 'Silakan masuk dengan Google terlebih dahulu untuk mengirim pesan.');
      return;
    }
    if (!name.trim() || !email.trim() || !message.trim()) {
      notify('error', 'Lengkapi seluruh kolom pesan terlebih dahulu.');
      return;
    }

    setSending(true);
    try {
      await submitContactMessage({
        userId: user.uid,
        name: name.trim(),
        email: email.trim(),
        message: message.trim(),
      });
      notify('success', 'Pesan Anda telah tercatat untuk ditinjau oleh sekretariat.');
      setMessage('');
    } catch (err: unknown) {
      notify('error', err instanceof Error ? err.message : 'Gagal mengirim pesan.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="px-4 py-10 text-[#F8F5ED] sm:px-5 sm:py-14 lg:px-10">
      <div className="mx-auto grid max-w-[1200px] gap-6 sm:gap-8 lg:grid-cols-[.9fr_1.1fr]">
        <div className="glass-panel-navy min-w-0 rounded-[1.5rem] p-5 sm:p-7 md:p-9">
          <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-[#E5C895]">
            Kontak &amp; Sekretariat
          </p>
          <h1 className="fluid-page-title mt-3 font-serif leading-tight">
            Mari menulis bab berikutnya bersama.
          </h1>
          <p className="mt-5 text-sm leading-7 text-[#D2E0D5]">
            Hubungi sekretariat {OFFICIAL_ORG_IDENTITY.organizationShort} untuk koordinasi data
            anggota, konfirmasi sekolah, maupun pengiriman informasi kegiatan resmi.
          </p>

          <div className="mt-8 space-y-4 border-t border-white/15 pt-6 text-sm text-[#D2E0D5]">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#E5C895]">
                {OFFICIAL_ORG_IDENTITY.secretariatTitle}
              </p>
              <a
                href={buildSecretariatGoogleMapsUrl(portalSettings?.secretariatAddress)}
                target="_blank"
                rel="noopener noreferrer"
                className="group mt-2 inline-flex items-start gap-3 text-[#D2E0D5] transition-colors hover:text-white"
              >
                <MapPin className="mt-0.5 size-4 shrink-0 text-[#C6A46A] transition-transform group-hover:scale-110" />
                <span className="min-w-0 break-words">
                  <span className="decoration-[#C6A46A] underline-offset-4 group-hover:underline">
                    {secretariatAddress}
                  </span>
                  <span className="mt-1 block text-xs font-medium text-[#E5C895]">
                    Buka lokasi Sekretariat di Google Maps →
                  </span>
                </span>
              </a>
            </div>
            <p className="text-xs text-[#D2E0D5]/80">
              Sekretaris Tercatat: {portalSettings?.secretaryName || OFFICIAL_ORG_IDENTITY.defaultSecretaryName}
            </p>
          </div>
        </div>

        <form
          onSubmit={handleSubmit}
          className="glass-panel-cream min-w-0 space-y-4 rounded-[1.5rem] p-5 text-[#30343B] sm:p-6 md:p-8"
        >
          <p className="text-[11px] font-bold uppercase tracking-[0.17em] text-[#C66B4E]">
            Formulir Pesan Sekretariat
          </p>

          {!user && (
            <div className="glass-subcard rounded-xl p-4">
              <p className="mb-3 text-xs text-[#5C6575]">
                Masuk dengan Google agar pesan terverifikasi dapat dikirim:
              </p>
              <GoogleSignInButton onClick={loginWithGoogle} />
            </div>
          )}

          <div>
            <label htmlFor="c-name" className="block text-xs font-bold text-[#172B46]">
              Nama Lengkap
            </label>
            <input
              id="c-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Nama lengkap beserta gelar"
              className="glass-control mt-1.5 h-11 w-full rounded-xl px-3.5 text-sm text-[#172B46] outline-none focus:border-[#C66B4E]"
            />
          </div>

          <div>
            <label htmlFor="c-email" className="block text-xs font-bold text-[#172B46]">
              Email
            </label>
            <input
              id="c-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="email@sekolah.sch.id"
              className="glass-control mt-1.5 h-11 w-full rounded-xl px-3.5 text-sm text-[#172B46] outline-none focus:border-[#C66B4E]"
            />
          </div>

          <div>
            <label htmlFor="c-msg" className="block text-xs font-bold text-[#172B46]">
              Pesan
            </label>
            <textarea
              id="c-msg"
              required
              rows={4}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Tuliskan pesan atau keperluan koordinasi..."
              className="glass-control mt-1.5 w-full rounded-xl p-3.5 text-sm text-[#172B46] outline-none focus:border-[#C66B4E]"
            />
          </div>

          <button
            type="submit"
            disabled={sending || !user}
            className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-[#C66B4E] text-xs font-bold text-white hover:bg-[#8A3D24] disabled:opacity-50"
          >
            <Send className="size-4" />
            {sending ? 'Mengirim...' : 'Kirim Pesan'}
          </button>
        </form>
      </div>
    </div>
  );
}
