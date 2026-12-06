import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  Building2,
  Compass,
  FileWarning,
  MapPin,
  ShieldCheck,
  Target,
  Users,
} from 'lucide-react';
import { usePortal } from '../context/PortalContext';
import { MemberAvatar } from '../components/MemberAvatar';
import {
  buildSchoolGoogleMapsUrl,
  buildSecretariatGoogleMapsUrl,
  OFFICIAL_ORG_IDENTITY,
  OFFICIAL_PROPOSAL_2026_2029,
  OFFICIAL_SK_2026_2029,
  resolveSecretariatAddress,
} from '../lib/officialSeedData';

export function ProfilePage() {
  const { contentItems, members, schools, portalSettings } = usePortal();
  const profileItems = useMemo(
    () => contentItems.filter((c) => c.contentType === 'profil'),
    [contentItems]
  );

  const portalName = portalSettings?.portalTitle || OFFICIAL_ORG_IDENTITY.portalName;
  const organizationFull =
    portalSettings?.organizationName || OFFICIAL_ORG_IDENTITY.organizationFull;
  const secretariatAddress = resolveSecretariatAddress(portalSettings?.secretariatAddress);
  const secretaryDisplay =
    portalSettings?.secretaryName || OFFICIAL_ORG_IDENTITY.defaultSecretaryName;

  return (
    <div className="mx-auto max-w-[1360px] px-4 py-10 sm:px-5 sm:py-14 lg:px-10">
      <div className="glass-panel-cream rounded-[1.5rem] p-5 sm:p-6 md:p-8">
        <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-[#C66B4E]">
          Profil Organisasi
        </p>
        <h1 className="fluid-page-title mt-3 font-serif font-semibold text-[#172B46]">
          {OFFICIAL_ORG_IDENTITY.organizationShort}
        </h1>
        <p className="mt-4 max-w-3xl text-sm leading-7 text-[#5C6575] sm:text-base sm:leading-8">
          {OFFICIAL_ORG_IDENTITY.provinceGov} · {OFFICIAL_ORG_IDENTITY.department}
        </p>
      </div>

      <div className="mt-8 grid gap-6 sm:mt-10 sm:gap-8 lg:grid-cols-[1.1fr_.9fr]">
        <div className="glass-panel-solid min-w-0 space-y-6 rounded-[1.5rem] p-5 sm:p-7 md:p-9">
          <div>
            <h2 className="font-serif text-2xl text-[#172B46]">Identitas &amp; Ruang Lingkup</h2>
            <dl className="mt-5 divide-y divide-[#E5DEC9] text-sm">
              <div className="py-3.5 sm:grid sm:grid-cols-3 sm:gap-4">
                <dt className="font-semibold text-[#5C6575]">Nama Portal</dt>
                <dd className="mt-1 font-semibold text-[#172B46] sm:col-span-2 sm:mt-0">
                  {portalName}
                </dd>
              </div>
              <div className="py-3.5 sm:grid sm:grid-cols-3 sm:gap-4">
                <dt className="font-semibold text-[#5C6575]">Nama Organisasi</dt>
                <dd className="mt-1 text-[#172B46] sm:col-span-2 sm:mt-0">
                  {organizationFull}
                </dd>
              </div>
              <div className="py-3.5 sm:grid sm:grid-cols-3 sm:gap-4">
                <dt className="font-semibold text-[#5C6575]">Ruang Lingkup</dt>
                <dd className="mt-1 text-[#172B46] sm:col-span-2 sm:mt-0">
                  Guru mata pelajaran Bahasa Indonesia jenjang SMA se-Kota Tangerang Selatan,
                  Provinsi Banten.
                </dd>
              </div>
              <div className="py-3.5 sm:grid sm:grid-cols-3 sm:gap-4">
                <dt className="font-semibold text-[#5C6575]">Alamat Sekretariat</dt>
                <dd className="mt-1 sm:col-span-2 sm:mt-0">
                  <a
                    href={buildSecretariatGoogleMapsUrl(portalSettings?.secretariatAddress)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group inline-flex items-start gap-2 text-[#172B46] transition-colors hover:text-[#C66B4E]"
                  >
                    <MapPin className="mt-0.5 size-4 shrink-0 text-[#C66B4E] transition-transform group-hover:scale-110" />
                    <span>
                      <span className="decoration-[#C6A46A] underline-offset-4 group-hover:underline">
                        {secretariatAddress}
                      </span>
                      <span className="mt-1 block text-xs font-medium text-[#8C4A32] transition-colors group-hover:text-[#C66B4E]">
                        Lihat lokasi Sekretariat di Google Maps
                      </span>
                    </span>
                  </a>
                </dd>
              </div>
              <div className="py-3.5 sm:grid sm:grid-cols-3 sm:gap-4">
                <dt className="font-semibold text-[#5C6575]">Penanggung Jawab &amp; SK</dt>
                <dd className="mt-1 text-[#172B46] sm:col-span-2 sm:mt-0">
                  SK Kepala KCD Banten Wilayah Kota Tangerang &amp; Tangsel tanggal{' '}
                  {OFFICIAL_SK_2026_2029.date} · Sekretaris: {secretaryDisplay} (Draft Formulir{' '}
                  {OFFICIAL_ORG_IDENTITY.defaultDocumentDate})
                </dd>
              </div>
            </dl>
          </div>

          <div className="border-t border-[#E5DEC9] pt-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-serif text-2xl text-[#172B46]">Visi, Misi &amp; Tujuan Resmi</h2>
                <p className="mt-1 text-xs text-[#5C6575]">
                  Bersumber dari {OFFICIAL_PROPOSAL_2026_2029.documentTitle}
                </p>
              </div>
              <Link
                to="/program"
                className="inline-flex items-center gap-1.5 text-xs font-bold text-[#C66B4E] transition-colors hover:text-[#8C4A32]"
              >
                Lihat Program Kerja Lengkap <ArrowRight className="size-3.5" />
              </Link>
            </div>

            <div className="mt-5 space-y-5">
              {/* Visi Organisasi */}
              <div className="glass-panel-navy rounded-2xl p-6 text-[#F8F5ED]">
                <p className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.18em] text-[#E5C895]">
                  <Compass className="size-4 text-[#C6A46A]" /> Visi Organisasi
                </p>
                <p className="mt-3 font-serif text-lg leading-relaxed text-[#F8F5ED] md:text-xl">
                  {OFFICIAL_PROPOSAL_2026_2029.visi}
                </p>
                <p className="mt-4 border-t border-white/15 pt-3 text-xs italic text-[#E5C895]">
                  {OFFICIAL_PROPOSAL_2026_2029.coverMotto}
                </p>
              </div>

              {/* Misi Strategis */}
              <div className="rounded-2xl border border-[#E5DEC9] bg-[#F8F5ED] p-6">
                <p className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.18em] text-[#C66B4E]">
                  <BookOpen className="size-4" /> Misi Strategis
                </p>
                <ol className="mt-4 space-y-3 text-sm leading-6 text-[#30343B]">
                  {OFFICIAL_PROPOSAL_2026_2029.misi.map((item, idx) => (
                    <li key={idx} className="flex items-start gap-3">
                      <span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full bg-[#172B46] text-[11px] font-bold text-[#E5C895]">
                        {idx + 1}
                      </span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ol>
              </div>

              {/* Tujuan Program */}
              <div className="rounded-2xl border border-[#E5DEC9] bg-[#EFE9D9]/45 p-6">
                <p className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.18em] text-[#536B59]">
                  <Target className="size-4" /> Tujuan Organisasi &amp; Program
                </p>
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  {OFFICIAL_PROPOSAL_2026_2029.tujuanProgram.map((goal, idx) => (
                    <div
                      key={idx}
                      className="flex items-start gap-3 rounded-xl border border-[#E5DEC9] bg-white p-4 text-xs leading-6 text-[#30343B]"
                    >
                      <span className="font-serif text-base font-bold text-[#C66B4E]">
                        0{idx + 1}
                      </span>
                      <span>{goal}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Naskah Profil Tambahan dari Panel Administrator (jika ada) */}
              {profileItems.length > 0 && (
                <div className="space-y-4 pt-2">
                  {profileItems.map((item) => (
                    <div key={item.id} className="rounded-xl bg-[#F8F5ED] p-5">
                      <h3 className="font-serif text-xl text-[#172B46]">{item.title}</h3>
                      <p className="mt-2 whitespace-pre-wrap text-sm leading-7 text-[#30343B]">
                        {item.content}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="space-y-6">
          <div className="glass-panel-navy rounded-[1.5rem] p-7 text-[#F8F5ED]">
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#E5C895]">
              Ringkasan Basis Data Saat Ini
            </p>
            <div className="mt-6 grid grid-cols-2 gap-4">
              <div className="rounded-xl bg-white/10 p-4">
                <Users className="size-5 text-[#C6A46A]" />
                <p className="mt-3 font-serif text-3xl tabular-nums">{members.length}</p>
                <p className="mt-1 text-xs text-[#D9E2EC]">Entri Anggota</p>
              </div>
              <div className="rounded-xl bg-white/10 p-4">
                <Building2 className="size-5 text-[#C6A46A]" />
                <p className="mt-3 font-serif text-3xl tabular-nums">
                  {schools.filter((s) => !s.isUnidentified).length}
                </p>
                <p className="mt-1 text-xs text-[#D9E2EC]">Sekolah Teridentifikasi</p>
              </div>
            </div>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link
                to="/struktur"
                className="inline-flex items-center gap-2 rounded-full bg-[#F8F5ED] px-5 py-2.5 text-xs font-bold text-[#172B46]"
              >
                Lihat Struktur Organisasi <ArrowRight className="size-3.5" />
              </Link>
              <Link
                to="/direktori"
                className="inline-flex items-center gap-2 rounded-full border border-white/25 px-5 py-2.5 text-xs font-bold text-[#F8F5ED]"
              >
                Buka Direktori
              </Link>
            </div>
          </div>

          <div className="glass-panel overflow-hidden rounded-[1.5rem]">
            <img
              src="/src/assets/images/aksara_literasi_archive_1795830838765.jpg"
              alt="Ilustrasi arsip kepustakaan Rumah Aksara"
              referrerPolicy="no-referrer"
              className="h-56 w-full object-cover"
            />
            <div className="p-5">
              <p className="text-xs font-semibold text-[#172B46]">
                Pengelolaan Konten Terpusat
              </p>
              <p className="mt-1 text-xs leading-6 text-[#5C6575]">
                Pengurus terverifikasi dapat memperbarui informasi profil organisasi dan identitas
                portal kapan saja dari Panel Administrator tanpa menyentuh kode sumber.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

const CORE_OFFICER_ROLES = ['Ketua', 'Sekretaris', 'Bendahara'] as const;

export function StructurePage() {
  const { members, portalSettings } = usePortal();

  const coreGroups = useMemo(() => {
    return CORE_OFFICER_ROLES.map((role) => ({
      role,
      items: members.filter((m) => m.positionName === role),
    }));
  }, [members]);

  const divisionGroups = useMemo(() => {
    return OFFICIAL_SK_2026_2029.divisions.map((division) => {
      const coordinators = members.filter(
        (m) =>
          (m.divisionName === division || m.positionName.includes(division)) &&
          m.positionName.toLowerCase().startsWith('koordinator')
      );
      const divisionMembers = members.filter(
        (m) =>
          (m.divisionName === division || m.positionName.includes(division)) &&
          !m.positionName.toLowerCase().startsWith('koordinator')
      );
      return {
        division,
        coordinators,
        divisionMembers,
      };
    });
  }, [members]);

  const regularMembersCount = useMemo(
    () =>
      members.filter(
        (m) => m.positionName === 'Anggota MGMP' || m.positionName === 'Anggota'
      ).length,
    [members]
  );

  const settingsOverrides = [
    { role: 'Ketua', name: portalSettings?.chairpersonName || OFFICIAL_ORG_IDENTITY.defaultChairName },
    {
      role: 'Sekretaris',
      name: portalSettings?.secretaryName || OFFICIAL_ORG_IDENTITY.defaultSecretaryName,
    },
    {
      role: 'Bendahara',
      name: portalSettings?.treasurerName || OFFICIAL_ORG_IDENTITY.defaultTreasurerName,
    },
  ];

  return (
    <div className="mx-auto max-w-[1360px] px-4 py-10 sm:px-5 sm:py-14 lg:px-10">
      <div className="glass-panel-cream flex flex-col justify-between gap-4 rounded-[1.5rem] p-5 sm:p-6 md:flex-row md:items-end md:p-8">
        <div className="min-w-0">
          <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-[#C66B4E]">
            Struktur Organisasi
          </p>
          <h1 className="fluid-page-title mt-3 font-serif font-semibold text-[#172B46]">
            Susunan Pengurus &amp; Keanggotaan
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-7 text-[#5C6575] sm:text-base">
            Disusun berdasarkan Lampiran SK Kepala KCD Pendidikan dan Kebudayaan Provinsi Banten
            Masa Bakti 2026–2029 ({OFFICIAL_SK_2026_2029.date}) dan daftar anggota resmi MGMP
            Bahasa Indonesia SMA Kota Tangerang Selatan.
          </p>
        </div>
        <Link
          to="/direktori"
          className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-full bg-[#172B46] px-5 text-xs font-semibold text-[#F8F5ED]"
        >
          Lihat Seluruh Anggota ({members.length}) <ArrowRight className="size-3.5" />
        </Link>
      </div>

      {/* SK Header Strip: Penanggung Jawab, Penasehat, Pembina */}
      <section className="glass-panel-cream mt-8 rounded-[1.5rem] border-[#C6A46A]/50 p-6 text-xs text-[#172B46]">
        <div className="flex flex-col justify-between gap-2 border-b border-[#C6A46A]/40 pb-4 md:flex-row md:items-center">
          <div>
            <p className="font-bold uppercase tracking-[0.16em] text-[#8C4A32]">
              Dasar Penetapan SK Pengurus Masa Bakti 2026–2029
            </p>
            <p className="mt-1 text-sm font-semibold text-[#172B46]">
              {OFFICIAL_SK_2026_2029.title}
            </p>
          </div>
          <span className="shrink-0 font-semibold text-[#8C4A32]">
            {OFFICIAL_SK_2026_2029.city}, {OFFICIAL_SK_2026_2029.date}
          </span>
        </div>

        <div className="mt-4 grid gap-4 md:grid-cols-3">
          <div className="rounded-xl bg-white/80 p-4">
            <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#C66B4E]">
              Penanggung Jawab
            </p>
            <p className="mt-1 font-serif text-base font-semibold text-[#172B46]">
              {OFFICIAL_SK_2026_2029.penanggungJawab.name}
            </p>
            <p className="mt-0.5 text-[#5C6575]">{OFFICIAL_SK_2026_2029.penanggungJawab.role}</p>
          </div>
          <div className="rounded-xl bg-white/80 p-4">
            <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#C66B4E]">
              Penasehat
            </p>
            <div className="mt-1 space-y-1.5">
              {OFFICIAL_SK_2026_2029.penasehat.map((p) => (
                <div key={p.name}>
                  <p className="font-serif text-sm font-semibold text-[#172B46]">{p.name}</p>
                  <p className="text-[#5C6575]">{p.role}</p>
                </div>
              ))}
            </div>
          </div>
          <div className="rounded-xl bg-white/80 p-4">
            <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#C66B4E]">
              Pembina &amp; Pimpinan Aktif Portal
            </p>
            <p className="mt-1 font-serif text-base font-semibold text-[#172B46]">
              {OFFICIAL_SK_2026_2029.pembina.name}
            </p>
            <p className="mt-0.5 text-[#5C6575]">{OFFICIAL_SK_2026_2029.pembina.role}</p>
            <div className="mt-2 border-t border-[#E5DEC9] pt-2 text-[11px] text-[#5C6575]">
              {settingsOverrides.map((ov) => (
                <span key={ov.role} className="mr-3 inline-block">
                  {ov.role}: <strong className="text-[#172B46]">{ov.name}</strong>
                </span>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* A. Pengurus Inti */}
      <div className="glass-panel-cream mt-10 rounded-[1.25rem] px-6 py-4">
        <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#C66B4E]">
          A · Pengurus Inti
        </p>
        <h2 className="mt-1 font-serif text-3xl text-[#172B46]">
          Ketua, Sekretaris &amp; Bendahara
        </h2>
      </div>

      <div className="mt-5 grid gap-6 lg:grid-cols-3">
        {coreGroups.map((group) => (
          <section
            key={group.role}
            className="glass-panel rounded-[1.5rem] p-6"
          >
            <div className="flex items-center justify-between border-b border-[#E5DEC9] pb-4">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#C66B4E]">
                  Pengurus Inti
                </p>
                <h3 className="mt-1 font-serif text-2xl text-[#172B46]">{group.role}</h3>
              </div>
              <ShieldCheck className="size-5 text-[#536B59]" />
            </div>

            {group.items.length === 0 ? (
              <p className="mt-5 rounded-xl bg-[#F8F5ED] p-4 text-xs leading-6 text-[#5C6575]">
                Belum tersedia entri terverifikasi untuk jabatan {group.role} pada basis data saat
                ini.
              </p>
            ) : (
              <div className="mt-5 space-y-4">
                {group.items.map((person) => (
                  <div
                    key={person.id}
                    className="flex items-start gap-3.5 rounded-xl border border-[#E5DEC9] bg-[#F8F5ED]/50 p-4"
                  >
                    <MemberAvatar
                      memberId={person.id}
                      fullName={person.fullName}
                      photoUrl={person.photoUrl}
                      size="md"
                    />
                    <div className="min-w-0">
                      <p className="font-serif text-lg font-semibold text-[#172B46]">
                        {person.fullName}
                      </p>
                      {(() => {
                        const displaySchool = person.isSchoolMissing
                          ? person.skSchool || 'Sekolah belum tersedia'
                          : person.schoolName;
                        const canMap = Boolean(
                          displaySchool &&
                            displaySchool !== 'Sekolah belum tersedia' &&
                            displaySchool !== 'Belum tersedia' &&
                            displaySchool !== '-'
                        );
                        return canMap ? (
                          <a
                            href={buildSchoolGoogleMapsUrl(displaySchool)}
                            target="_blank"
                            rel="noopener noreferrer"
                            title={`Buka lokasi ${displaySchool} di Google Maps`}
                            className="mt-0.5 inline-flex items-start gap-1 text-xs text-[#5C6575] underline decoration-[#C6A46A]/60 underline-offset-2 transition-colors hover:text-[#C66B4E]"
                          >
                            <MapPin className="mt-0.5 size-3 shrink-0 text-[#C66B4E]" />
                            <span>{displaySchool}</span>
                          </a>
                        ) : (
                          <p className="mt-0.5 text-xs text-[#5C6575]">{displaySchool}</p>
                        );
                      })()}
                      <p className="mt-1.5 text-[11px] font-medium text-[#536B59]">
                        {person.organizationStatus || 'Anggota MGMP'} · Status:{' '}
                        {person.verificationStatus}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        ))}
      </div>

      {/* B. Bidang Organisasi */}
      <div className="glass-panel-cream mt-12 rounded-[1.25rem] px-6 py-4">
        <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#C66B4E]">
          B · Bidang Organisasi
        </p>
        <h2 className="mt-1 font-serif text-3xl text-[#172B46]">
          Koordinator &amp; Anggota Bidang
        </h2>
      </div>

      <div className="mt-5 grid gap-6 md:grid-cols-2">
        {divisionGroups.map((group) => (
          <section
            key={group.division}
            className="glass-panel rounded-[1.5rem] p-6"
          >
            <div className="flex items-start justify-between gap-3 border-b border-[#E5DEC9] pb-4">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#C66B4E]">
                  Bidang Kepengurusan
                </p>
                <h3 className="mt-1 font-serif text-xl text-[#172B46]">{group.division}</h3>
              </div>
              <Users className="mt-1 size-5 shrink-0 text-[#536B59]" />
            </div>

            <div className="mt-5 space-y-4">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#8C4A32]">
                  Koordinator Bidang
                </p>
                {group.coordinators.length === 0 ? (
                  <p className="mt-2 rounded-xl bg-[#F8F5ED] p-3 text-xs text-[#5C6575]">
                    Belum tercatat.
                  </p>
                ) : (
                  <div className="mt-2 space-y-2.5">
                    {group.coordinators.map((person) => (
                      <div
                        key={person.id}
                        className="flex items-start gap-3 rounded-xl border border-[#C6A46A]/50 bg-[#F8F5ED] p-3.5"
                      >
                        <MemberAvatar
                          memberId={person.id}
                          fullName={person.fullName}
                          photoUrl={person.photoUrl}
                          size="sm"
                        />
                        <div className="min-w-0">
                          <p className="font-serif text-base font-semibold text-[#172B46]">
                            {person.fullName}
                          </p>
                          {(() => {
                            const displaySchool = person.isSchoolMissing
                              ? person.skSchool || 'Sekolah belum tersedia'
                              : person.schoolName;
                            const canMap = Boolean(
                              displaySchool &&
                                displaySchool !== 'Sekolah belum tersedia' &&
                                displaySchool !== 'Belum tersedia' &&
                                displaySchool !== '-'
                            );
                            return canMap ? (
                              <a
                                href={buildSchoolGoogleMapsUrl(displaySchool)}
                                target="_blank"
                                rel="noopener noreferrer"
                                title={`Buka lokasi ${displaySchool} di Google Maps`}
                                className="mt-0.5 inline-flex items-start gap-1 text-xs text-[#5C6575] underline decoration-[#C6A46A]/60 underline-offset-2 transition-colors hover:text-[#C66B4E]"
                              >
                                <MapPin className="mt-0.5 size-3 shrink-0 text-[#C66B4E]" />
                                <span>{displaySchool}</span>
                              </a>
                            ) : (
                              <p className="text-xs text-[#5C6575]">{displaySchool}</p>
                            );
                          })()}
                          <p className="mt-1 text-[11px] font-medium text-[#8C4A32]">
                            {person.positionName}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#536B59]">
                  Anggota Bidang
                </p>
                {group.divisionMembers.length === 0 ? (
                  <p className="mt-2 rounded-xl bg-[#F8F5ED] p-3 text-xs text-[#5C6575]">
                    Belum tercatat.
                  </p>
                ) : (
                  <div className="mt-2 space-y-2.5">
                    {group.divisionMembers.map((person) => (
                      <div
                        key={person.id}
                        className="flex items-start gap-3 rounded-xl border border-[#E5DEC9] bg-white p-3.5"
                      >
                        <MemberAvatar
                          memberId={person.id}
                          fullName={person.fullName}
                          photoUrl={person.photoUrl}
                          size="sm"
                        />
                        <div className="min-w-0">
                          <p className="font-serif text-base font-semibold text-[#172B46]">
                            {person.fullName}
                          </p>
                          {person.isSchoolMissing ? (
                            <p className="text-xs text-[#5C6575]">
                              Daftar Anggota: Belum tersedia · SK:{' '}
                              {person.skSchool && person.skSchool !== '-' ? (
                                <a
                                  href={buildSchoolGoogleMapsUrl(person.skSchool)}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 underline decoration-[#C6A46A]/60 underline-offset-2 hover:text-[#C66B4E]"
                                >
                                  <MapPin className="size-3 shrink-0 text-[#C66B4E]" />
                                  <span>{person.skSchool}</span>
                                </a>
                              ) : (
                                '-'
                              )}
                            </p>
                          ) : (
                            <a
                              href={buildSchoolGoogleMapsUrl(person.schoolName)}
                              target="_blank"
                              rel="noopener noreferrer"
                              title={`Buka lokasi ${person.schoolName} di Google Maps`}
                              className="mt-0.5 inline-flex items-start gap-1 text-xs text-[#5C6575] underline decoration-[#C6A46A]/60 underline-offset-2 transition-colors hover:text-[#C66B4E]"
                            >
                              <MapPin className="mt-0.5 size-3 shrink-0 text-[#C66B4E]" />
                              <span>{person.schoolName}</span>
                            </a>
                          )}
                          <p className="mt-1 text-[11px] font-medium text-[#536B59]">
                            {person.positionName}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </section>
        ))}
      </div>

      {/* Transparent Cross-Document Verification Note (zero source numbers) */}
      <div className="glass-panel-solid mt-8 rounded-[1.5rem] border-[#C6A46A]/60 p-6">
        <div className="flex items-start gap-3">
          <FileWarning className="mt-0.5 size-5 shrink-0 text-[#C66B4E]" />
          <div className="space-y-1.5 text-xs leading-6 text-[#5C6575]">
            <p className="font-bold uppercase tracking-[0.14em] text-[#8C4A32]">
              Catatan Verifikasi Lintas Dokumen Resmi
            </p>
            <p>
              <strong className="text-[#172B46]">SK Pengurus Masa Bakti 2026–2029</strong>{' '}
              ({OFFICIAL_SK_2026_2029.date}) menetapkan pengurus inti:{' '}
              <strong className="text-[#172B46]">Arie Yunitarie, M.Pd.</strong> (Ketua, SMAN 6
              Tangerang Selatan),{' '}
              <strong className="text-[#172B46]">Nurhadi Muhammad, M.Pd.</strong> (Sekretaris,
              SMAN 10 Tangerang Selatan), dan{' '}
              <strong className="text-[#172B46]">Nurul Assokhowati, M.Pd.</strong> (Bendahara,
              SMAN 1 Tangerang Selatan).
            </p>
            <p>
              Pada PDF Daftar Anggota sebelumnya tercatat{' '}
              <strong className="text-[#172B46]">KHAIRUL AMAL, M.Pd.</strong> (SMAN 8) sebagai
              Ketua (pada SK 2026–2029 menjabat Koordinator Bidang Pengembangan Profesionalisme
              Guru), <strong className="text-[#172B46]">Sri Widiastuti, M. Pd.</strong> (SMAN 2)
              sebagai Sekretaris, serta{' '}
              <strong className="text-[#172B46]">Wahidah Nurhasanah, S.Pd., M.Pd.</strong> (SMAN 9)
              sebagai Bendahara. Selain itu,{' '}
              <strong className="text-[#172B46]">Nurul Fauziah, S.Pd</strong> tercatat berasal dari
              Global Islamic School 2 pada SK 2026–2029 sedangkan pada Daftar Anggota sekolahnya
              bernilai tanda hubung (-). Seluruh perbedaan antar dokumen tersebut ditandai untuk
              verifikasi administrator tanpa penghapusan data sumber.
            </p>
          </div>
        </div>
      </div>

      {/* C. Keanggotaan Umum */}
      <div className="glass-panel-cream mt-8 rounded-[1.5rem] p-6 md:flex md:items-center md:justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#8C4A32]">
            C · Keanggotaan Umum
          </p>
          <h3 className="mt-1 font-serif text-2xl text-[#172B46]">
            {regularMembersCount} Anggota MGMP Tercatat
          </h3>
          <p className="mt-1 text-sm text-[#5C6575]">
            Seluruh guru Bahasa Indonesia SMA anggota MGMP Kota Tangerang Selatan terdata pada
            Direktori Anggota dengan pemisahan jabatan, bidang, status keanggotaan, dan keaktifan.
          </p>
        </div>
        <Link
          to="/direktori"
          className="mt-4 inline-flex h-11 items-center gap-2 rounded-full bg-[#C66B4E] px-6 text-xs font-bold text-white md:mt-0"
        >
          Telusuri Direktori Anggota <ArrowRight className="size-4" />
        </Link>
      </div>
    </div>
  );
}
