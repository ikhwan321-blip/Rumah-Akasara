import { useState } from 'react';
import { ExternalLink, Globe, Loader2, Search } from 'lucide-react';
import type { SearchGroundingResult } from '../types/portal';

const SUGGESTED_QUERIES = [
  'Capaian Pembelajaran Bahasa Indonesia SMA Kurikulum Merdeka terbaru Kemendikbudristek',
  'Pedoman EYD Edisi V Badan Bahasa Kemendikbud',
  'Kalender Pendidikan SMA Provinsi Banten tahun ajaran berjalan',
  'Informasi Dinas Pendidikan dan Kebudayaan Provinsi Banten',
];

export function SearchGroundingPanel() {
  const [queryText, setQueryText] = useState('');
  const [topic, setTopic] = useState('Kurikulum & Kebijakan Pendidikan');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<SearchGroundingResult | null>(null);

  const runSearch = async (textToSearch?: string) => {
    const q = (textToSearch ?? queryText).trim();
    if (q.length < 3) {
      setError('Masukkan minimal 3 karakter kata kunci pencarian.');
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/search-grounding', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: q, topic }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Gagal mencari referensi web.');
      }
      setResult(data as SearchGroundingResult);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Terjadi kesalahan saat mencari.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="glass-panel min-w-0 rounded-[1.5rem] p-5 sm:p-6 md:p-8">
      <div className="flex flex-col justify-between gap-4 border-b border-[#E5DEC9] pb-5 md:flex-row md:items-end">
        <div className="min-w-0">
          <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#C66B4E]">
            Referensi Web Resmi · Google Search
          </p>
          <h3 className="mt-2 font-serif text-xl text-[#172B46] sm:text-2xl">
            Penelusuran Kebijakan & Bahan Ajar Bahasa Indonesia
          </h3>
          <p className="mt-1 text-sm text-[#5C6575]">
            Telusuri regulasi Kemendikbudristek, EYD V, dan Dinas Pendidikan Provinsi Banten
            langsung dengan rujukan tautan web terkini.
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2 text-xs text-[#536B59]">
          <Globe className="size-4" />
          <span>Terhubung ke Google Search</span>
        </div>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          runSearch();
        }}
        className="mt-6 grid gap-3 md:grid-cols-[1fr_220px_auto]"
      >
        <div className="relative min-w-0">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-[#8C96A3]" />
          <input
            type="text"
            value={queryText}
            onChange={(e) => setQueryText(e.target.value)}
            placeholder="Cari pedoman EYD V, CP Bahasa Indonesia SMA..."
            className="min-h-[44px] w-full rounded-xl border border-[#E5DEC9] bg-[#F8F5ED]/60 pl-10 pr-4 text-base text-[#172B46] outline-none focus:border-[#C66B4E] focus:bg-white sm:text-sm"
          />
        </div>
        <select
          value={topic}
          onChange={(e) => setTopic(e.target.value)}
          className="min-h-[44px] w-full min-w-0 rounded-xl border border-[#E5DEC9] bg-white px-3 text-sm font-medium text-[#172B46] outline-none focus:border-[#C66B4E] sm:text-xs"
        >
          <option>Kurikulum & Kebijakan Pendidikan</option>
          <option>Kebahasaan & EYD V</option>
          <option>Dinas Pendidikan Banten</option>
          <option>Asesmen & Literasi SMA</option>
        </select>
        <button
          type="submit"
          disabled={loading}
          className="inline-flex min-h-[44px] items-center justify-center gap-2 whitespace-nowrap rounded-full bg-[#172B46] px-6 text-xs font-semibold text-[#F8F5ED] transition-colors hover:bg-[#C66B4E] disabled:opacity-60"
        >
          {loading ? <Loader2 className="size-4 animate-spin" /> : <Search className="size-4" />}
          Telusuri Web
        </button>
      </form>

      <div className="mt-4 flex flex-wrap gap-2">
        {SUGGESTED_QUERIES.map((q) => (
          <button
            key={q}
            type="button"
            onClick={() => {
              setQueryText(q);
              runSearch(q);
            }}
            className="min-h-[40px] max-w-full break-words rounded-lg border border-[#E5DEC9] bg-[#F8F5ED] px-3 py-2 text-left text-xs text-[#5C6575] transition-colors hover:border-[#C66B4E]/50 hover:text-[#172B46]"
          >
            {q}
          </button>
        ))}
      </div>

      {error && (
        <div className="mt-5 rounded-xl border border-[#C66B4E]/40 bg-[#F1E8DE] p-4 text-xs text-[#8C4A32]">
          {error}
        </div>
      )}

      {result && (
        <div className="mt-6 space-y-4 rounded-2xl border border-[#E5DEC9] bg-[#F8F5ED]/60 p-5">
          <div className="whitespace-pre-wrap text-sm leading-7 text-[#30343B]">
            {result.answer}
          </div>
          {result.sources.length > 0 && (
            <div className="border-t border-[#E5DEC9] pt-4">
              <p className="text-[11px] font-bold uppercase tracking-[0.15em] text-[#8C4A32]">
                Sumber Rujukan Web
              </p>
              <div className="mt-2.5 grid gap-2 sm:grid-cols-2">
                {result.sources.map((src) => (
                  <a
                    key={src.uri}
                    href={src.uri}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center justify-between gap-2 rounded-xl border border-[#E5DEC9] bg-white px-3.5 py-2.5 text-xs font-medium text-[#172B46] transition-colors hover:border-[#C66B4E]"
                  >
                    <span className="truncate">{src.title}</span>
                    <ExternalLink className="size-3.5 shrink-0 text-[#C66B4E]" />
                  </a>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
