import { Link } from 'react-router-dom';
import { ArrowLeft, MessageCircle } from 'lucide-react';
import { resolvePublicAssetUrl } from '../lib/officialSeedData';

const DEVELOPER_BANNER_SRC = '/assets/aistudio/Gemini_Generated_Image_t9o78ut9o78ut9o7_dbf8cde7.jpg';
const WHATSAPP_URL =
  'https://wa.me/6289629714895?text=Halo%20Ikhwan%20Suhardi%2C%20saya%20tertarik%20untuk%20konsultasi%20pembuatan%20website%20profesional.';

export function DeveloperProfilePage() {
  return (
    <div className="mx-auto max-w-[1100px] px-4 py-8 sm:px-5 sm:py-12 lg:px-10">
      <div className="glass-panel-solid overflow-hidden rounded-[1.5rem] p-3 sm:p-5">
        <div className="relative overflow-hidden rounded-2xl border border-[#E5DEC9] bg-[#F1F3F6] shadow-sm">
          <img
            src={resolvePublicAssetUrl(DEVELOPER_BANNER_SRC)}
            alt="I'm Website Developer Ikhwan Suhardi — Hubungi via WhatsApp +62 896-2971-4895"
            className="block h-auto w-full select-none object-cover"
          />
          <a
            href={WHATSAPP_URL}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Hubungi Sekarang (Chat WhatsApp +62 896-2971-4895)"
            className="absolute bottom-[10%] left-[4.5%] h-[15%] w-[36%] rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#172B46]"
          />
        </div>

        <div className="mt-4 flex flex-col items-stretch justify-between gap-3 px-1 pb-1 sm:flex-row sm:items-center">
          <Link
            to="/"
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full border border-[#E5DEC9] bg-white px-5 text-xs font-semibold text-[#172B46] transition-colors hover:border-[#C66B4E] hover:text-[#C66B4E]"
          >
            <ArrowLeft className="size-4" />
            Kembali ke Portal Rumah Aksara
          </Link>

          <a
            href={WHATSAPP_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full bg-[#EF4444] px-6 text-xs font-bold text-white shadow-sm transition-colors hover:bg-[#DC2626]"
          >
            <MessageCircle className="size-4" />
            Hubungi Sekarang (Chat WA) · +62 896-2971-4895
          </a>
        </div>
      </div>
    </div>
  );
}
