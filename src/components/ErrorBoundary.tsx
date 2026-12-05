import React from 'react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message || 'Terjadi kesalahan pada aplikasi.' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="grid min-h-svh place-items-center bg-[#F8F5ED] p-6 text-[#172B46]">
          <div className="max-w-lg rounded-2xl border border-[#E5DEC9] bg-white p-8 shadow-sm">
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#C66B4E]">
              Pemulihan Sistem
            </p>
            <h1 className="mt-2 font-serif text-2xl font-semibold">
              Terjadi kendala saat memuat data portal
            </h1>
            <p className="mt-3 text-sm leading-6 text-[#5C6575]">
              Silakan muat ulang halaman atau periksa hak akses akun pengurus Anda.
            </p>
            <button
              onClick={() => window.location.reload()}
              className="mt-6 rounded-full bg-[#172B46] px-5 py-2.5 text-xs font-bold text-[#F8F5ED]"
            >
              Muat Ulang Halaman
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
