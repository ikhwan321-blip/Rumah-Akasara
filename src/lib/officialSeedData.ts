import type { DocumentItem, MemberPublic, SchoolRecord } from '../types/portal';

const EXACT_SECRETARIAT_ADDRESS =
  'Komplek Pamulang Permai I, Jl. Pamulang Permai Barat 1, Kelurahan Pamulang Barat, Kecamatan Pamulang, Kota Tangerang Selatan, Banten 15417.';

const EXACT_SECRETARIAT_MAPS_QUERY =
  'Komplek Pamulang Permai I, Jl. Pamulang Permai Barat 1, Kelurahan Pamulang Barat, Kecamatan Pamulang, Kota Tangerang Selatan, Banten 15417';

export const OFFICIAL_ORG_IDENTITY = {
  portalName: 'Rumah Aksara',
  provinceGov: 'PEMERINTAH PROVINSI BANTEN',
  department: 'DINAS PENDIDIKAN DAN KEBUDAYAAN',
  organizationFull:
    'MUSYAWARAH GURU MATA PELAJARAN (MGMP) BAHASA INDONESIA SMA KOTA TANGERANG SELATAN',
  organizationShort: 'MGMP Bahasa Indonesia SMA Kota Tangerang Selatan',
  secretariatTitle: 'Sekretariat MGMP Bahasa Indonesia SMA Kota Tangerang Selatan',
  secretariatSchool: 'Sekretariat Resmi MGMP',
  secretariatAddress: EXACT_SECRETARIAT_ADDRESS,
  secretariatStreetOnly: EXACT_SECRETARIAT_ADDRESS,
  secretariatMapsUrl: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    EXACT_SECRETARIAT_MAPS_QUERY
  )}`,
  defaultDocumentDate: '04 Desember 2026',
  defaultChairName: 'Arie Yunitarie, M.Pd.',
  defaultSecretaryName: 'Nurhadi Muhammad, M.Pd.',
  defaultTreasurerName: 'Nurul Assokhowati, M.Pd.',
  bootstrapAdminEmail: 'Ikhwaaaans@gmail.com',
  driveStorageEmail: 'ikhwan321@guru.sma.belajar.id',
  allowedBootstrapAdminEmails: [
    'Ikhwaaaans@gmail.com',
    'ikhwan321@guru.sma.belajar.id',
  ],
  expectedExcelRosterCount: 102,
};

export function resolvePublicAssetUrl(assetPath: string): string {
  if (!assetPath) return assetPath;
  if (/^https?:\/\//i.test(assetPath) || assetPath.startsWith('/api/')) {
    return assetPath;
  }
  const base = import.meta.env.BASE_URL || '/';
  const normalizedBase = base.endsWith('/') ? base : `${base}/`;
  const cleanPath = assetPath.replace(/^\/+/, '');
  return `${normalizedBase}${cleanPath}`;
}

export function isBootstrapAdminEmail(email?: string | null): boolean {
  if (!email) return false;
  const lower = email.trim().toLowerCase();
  return OFFICIAL_ORG_IDENTITY.allowedBootstrapAdminEmails.some(
    (allowed) => allowed.toLowerCase() === lower
  );
}

const LEGACY_SECRETARIAT_PATTERNS = [
  /cireundeu\s+raya\s+5/i,
  /sman\s*6.*pamulang\s+permai/i,
  /^komplek\s+pamulang\s+permai\s+i,\s*jl\.\s*pamulang\s+permai\s+barat\s+1,\s*pamulang\s+barat,/i,
];

export function isLegacySecretariatAddress(storedAddress?: string | null): boolean {
  const trimmed = (storedAddress || '').trim();
  if (!trimmed) return true;
  return LEGACY_SECRETARIAT_PATTERNS.some((re) => re.test(trimmed));
}

export function resolveSecretariatAddress(storedAddress?: string | null): string {
  const trimmed = (storedAddress || '').trim();
  if (isLegacySecretariatAddress(trimmed)) {
    return OFFICIAL_ORG_IDENTITY.secretariatAddress;
  }
  return trimmed;
}

export function buildSecretariatGoogleMapsUrl(storedAddress?: string | null): string {
  const resolved = resolveSecretariatAddress(storedAddress).replace(/\.$/, '').trim();
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(resolved)}`;
}

export function buildSchoolGoogleMapsUrl(rawSchoolName: string): string {
  const stripped = rawSchoolName.replace(/\s*\([^)]*\)\s*$/g, '').trim();
  const parenMatch = /\(([^)]+)\)\s*$/.exec(rawSchoolName);
  const parenText = parenMatch ? parenMatch[1].trim() : '';

  if (!stripped || stripped === '-' || stripped.toLowerCase() === 'belum tersedia') {
    return OFFICIAL_ORG_IDENTITY.secretariatMapsUrl;
  }

  let queryText = stripped;
  const hasRegionInName =
    /tangerang\s+selatan|tangsel|bogor/i.test(stripped);

  if (!hasRegionInName) {
    if (parenText && /kab\.\s*bogor|jawa barat/i.test(parenText)) {
      queryText = `${stripped} ${parenText}`;
    } else {
      queryText = `${stripped} Kota Tangerang Selatan`;
    }
  }

  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(queryText)}`;
}

export const OFFICIAL_SK_2026_2029 = {
  title:
    'Lampiran SK Kepala Cabang Dinas Pendidikan dan Kebudayaan Provinsi Banten Wilayah Kota Tangerang dan Tangerang Selatan',
  heading:
    'SUSUNAN PENGURUS MUSYAWARAH GURU MATA PELAJARAN (MGMP) BAHASA INDONESIA SMA KOTA TANGERANG SELATAN MASA BHAKTI 2026-2029',
  date: '02 November 2026',
  city: 'Tangerang',
  signatoryName: 'Teguh Setiawan, S.Pd., M.Si',
  signatoryTitle: 'Kepala Cabang Dinas Pendidikan dan Kebudayaan Provinsi Banten Wilayah Kota Tangerang dan Tangerang Selatan',
  signatoryNip: '19750416 200112 1 001',
  penanggungJawab: {
    name: 'Teguh Setiawan, S.Pd., M.Si',
    role: 'Kepala KCD Kota Tangerang dan Tangsel',
  },
  penasehat: [
    {
      name: 'Hj. Rr. Niken Indah S, SH, M.Si',
      role: 'Kasi SMA dan Kebudayaan',
    },
    {
      name: 'Joko Tingkir, S.Pd',
      role: 'Ketua MKKS SMA Kota Tangerang Selatan',
    },
  ],
  pembina: {
    name: 'Asmaniar',
    role: 'Pembina MGMP',
  },
  divisions: [
    'Bidang Kurikulum dan Pengembangan Pembelajaran',
    'Bidang Pengembangan Profesionalisme Guru',
    'Bidang Pengembangan Media dan Teknologi Pembelajaran',
    'Bidang Hubungan Masyarakat',
  ] as const,
};

export const POSITION_OPTIONS = [
  'Ketua',
  'Sekretaris',
  'Bendahara',
  'Koordinator Bidang Kurikulum dan Pengembangan Pembelajaran',
  'Anggota Bidang Kurikulum dan Pengembangan Pembelajaran',
  'Koordinator Bidang Pengembangan Profesionalisme Guru',
  'Anggota Bidang Pengembangan Profesionalisme Guru',
  'Koordinator Bidang Pengembangan Media dan Teknologi Pembelajaran',
  'Anggota Bidang Pengembangan Media dan Teknologi Pembelajaran',
  'Koordinator Bidang Hubungan Masyarakat',
  'Anggota Bidang Hubungan Masyarakat',
  'Anggota MGMP',
] as const;

export const DIVISION_OPTIONS = [
  '',
  'Pengurus Inti',
  'Bidang Kurikulum dan Pengembangan Pembelajaran',
  'Bidang Pengembangan Profesionalisme Guru',
  'Bidang Pengembangan Media dan Teknologi Pembelajaran',
  'Bidang Hubungan Masyarakat',
] as const;

export const ORG_STATUS_OPTIONS = [
  'Anggota MGMP',
  'Anggota Luar Wilayah / Non-SMA (Perlu Verifikasi)',
] as const;

export interface PdfValidationReport {
  pdf1Filename: string;
  pdf1Pages: number;
  pdf1ExtractedRows: number;
  pdf1School: string;
  pdf1Date: string;
  pdf1SignatorySecretary: string;
  pdf2Filename: string;
  pdf2Pages: number;
  pdf2ExtractedEntries: number;
  pdf3Filename: string;
  pdf3Pages: number;
  pdf3Date: string;
  pdf3Signatory: string;
  sequentialComplete1To102: boolean;
  missingNumbers: number[];
  duplicateNumbers: number[];
  emailAsNameCount: number;
  missingSchoolDashCount: number;
  potentialDuplicateEntries: number;
  crossDocumentNotes: string[];
  nonSmaOrOutsideRegionSchools: string[];
  failedImportCount: number;
}

interface RawPdfMemberTuple {
  no: number;
  name: string;
  school: string;
  position: 'Ketua' | 'Sekretaris' | 'Bendahara' | 'Anggota';
}

interface SkAssignment {
  positionName: string;
  divisionName: string;
  skPosition: string;
  skSchool: string;
  skNotes: string;
}

// SK Pengurus MGMP Bahasa Indonesia SMA Kota Tangerang Selatan Masa Bakti 2026-2029
// (Tangerang, 02 November 2026 — Kepala KCD Teguh Setiawan, S.Pd., M.Si)
const SK_2026_2029_BY_SOURCE_NUMBER: Record<number, SkAssignment> = {
  97: {
    positionName: 'Ketua',
    divisionName: 'Pengurus Inti',
    skPosition: 'Ketua',
    skSchool: 'SMAN 6 Tangerang Selatan',
    skNotes:
      'SK Pengurus 2026–2029 menetapkan sebagai Ketua (SMAN 6 Tangerang Selatan); PDF Daftar Anggota lama mencatat "Anggota".',
  },
  74: {
    positionName: 'Sekretaris',
    divisionName: 'Pengurus Inti',
    skPosition: 'Sekretaris',
    skSchool: 'SMAN 10 Tangerang Selatan',
    skNotes:
      'SK Pengurus 2026–2029 dan Draft Formulir (04 Des 2026) menetapkan sebagai Sekretaris (SMAN 10 Tangerang Selatan); PDF Daftar Anggota lama mencatat "Anggota".',
  },
  99: {
    positionName: 'Bendahara',
    divisionName: 'Pengurus Inti',
    skPosition: 'Bendahara',
    skSchool: 'SMAN 1 Tangerang Selatan',
    skNotes:
      'SK Pengurus 2026–2029 menetapkan sebagai Bendahara (SMAN 1 Tangerang Selatan); PDF Daftar Anggota lama mencatat "Anggota".',
  },
  101: {
    positionName: 'Koordinator Bidang Kurikulum dan Pengembangan Pembelajaran',
    divisionName: 'Bidang Kurikulum dan Pengembangan Pembelajaran',
    skPosition: 'Koordinator Bidang Kurikulum dan Pengembangan Pembelajaran',
    skSchool: 'SMAN 4 Tangerang Selatan',
    skNotes:
      'SK Pengurus 2026–2029 menetapkan sebagai Koordinator Bidang Kurikulum dan Pengembangan Pembelajaran (SMAN 4 Tangerang Selatan); PDF Daftar Anggota lama mencatat "Anggota".',
  },
  55: {
    positionName: 'Anggota Bidang Kurikulum dan Pengembangan Pembelajaran',
    divisionName: 'Bidang Kurikulum dan Pengembangan Pembelajaran',
    skPosition: 'Anggota Bidang Kurikulum dan Pengembangan Pembelajaran',
    skSchool: 'Global Islamic School 2',
    skNotes:
      'SK Pengurus 2026–2029 menetapkan sebagai Anggota Bidang Kurikulum dan Pengembangan Pembelajaran (Global Islamic School 2); PDF Daftar Anggota mencatat sekolah "-" dan jabatan "Anggota".',
  },
  102: {
    positionName: 'Koordinator Bidang Pengembangan Profesionalisme Guru',
    divisionName: 'Bidang Pengembangan Profesionalisme Guru',
    skPosition: 'Koordinator Bidang Pengembangan Profesionalisme Guru',
    skSchool: 'SMAN 8 Tangerang Selatan',
    skNotes:
      'SK Pengurus 2026–2029 menetapkan sebagai Koordinator Bidang Pengembangan Profesionalisme Guru (SMAN 8 Tangerang Selatan); PDF Daftar Anggota lama mencatat "Ketua".',
  },
  98: {
    positionName: 'Anggota Bidang Pengembangan Profesionalisme Guru',
    divisionName: 'Bidang Pengembangan Profesionalisme Guru',
    skPosition: 'Anggota Bidang Pengembangan Profesionalisme Guru',
    skSchool: 'SMAN 12 Tangerang Selatan',
    skNotes:
      'SK Pengurus 2026–2029 menetapkan sebagai Anggota Bidang Pengembangan Profesionalisme Guru (SMAN 12 Tangerang Selatan); PDF Daftar Anggota lama mencatat "Anggota".',
  },
  83: {
    positionName: 'Koordinator Bidang Pengembangan Media dan Teknologi Pembelajaran',
    divisionName: 'Bidang Pengembangan Media dan Teknologi Pembelajaran',
    skPosition: 'Koordinator Bidang Pengembangan Media dan Teknologi Pembelajaran',
    skSchool: 'SMAN 2 Tangerang Selatan',
    skNotes:
      'SK Pengurus 2026–2029 menetapkan sebagai Koordinator Bidang Pengembangan Media dan Teknologi Pembelajaran (SMAN 2 Tangerang Selatan); PDF Daftar Anggota lama mencatat "Anggota".',
  },
  11: {
    positionName: 'Anggota Bidang Pengembangan Media dan Teknologi Pembelajaran',
    divisionName: 'Bidang Pengembangan Media dan Teknologi Pembelajaran',
    skPosition: 'Anggota Bidang Pengembangan Media dan Teknologi Pembelajaran',
    skSchool: 'SMAS Plus Pembangunan Jaya',
    skNotes:
      'SK Pengurus 2026–2029 menetapkan sebagai Anggota Bidang Pengembangan Media dan Teknologi Pembelajaran (Hartanto Hadi, M.Pd., SMAS Plus Pembangunan Jaya); PDF Daftar Anggota lama mencatat "Anggota".',
  },
  60: {
    positionName: 'Koordinator Bidang Hubungan Masyarakat',
    divisionName: 'Bidang Hubungan Masyarakat',
    skPosition: 'Koordinator Bidang Hubungan Masyarakat',
    skSchool: 'SMAN 11 Tangerang Selatan',
    skNotes:
      'SK Pengurus 2026–2029 menetapkan sebagai Koordinator Bidang Hubungan Masyarakat (SMAN 11 Tangerang Selatan); PDF Daftar Anggota lama mencatat "Anggota".',
  },
  3: {
    positionName: 'Anggota Bidang Hubungan Masyarakat',
    divisionName: 'Bidang Hubungan Masyarakat',
    skPosition: 'Anggota Bidang Hubungan Masyarakat',
    skSchool: 'SMAN 5 Tangerang Selatan',
    skNotes:
      'SK Pengurus 2026–2029 menetapkan sebagai Anggota Bidang Hubungan Masyarakat (Wahyu Widodo, S.Pd., SMAN 5 Tangerang Selatan); PDF Daftar Anggota lama mencatat "Anggota".',
  },
};

const FORMER_OFFICERS_IN_OLD_PDF: Record<number, string> = {
  17: 'Tercatat sebagai "Sekretaris" pada PDF Daftar Anggota lama; pada SK Pengurus 2026–2029 jabatan Sekretaris dijabat oleh Nurhadi Muhammad, M.Pd. Dipertahankan untuk verifikasi administrator.',
  92: 'Tercatat sebagai "Bendahara" pada PDF Daftar Anggota lama; pada SK Pengurus 2026–2029 jabatan Bendahara dijabat oleh Nurul Assokhowati, M.Pd. Dipertahankan untuk verifikasi administrator.',
};

// Verbatim extraction of all 102 rows from:
// Daftar_Anggota_MGMP_Bahasa_Indonesia_Tangsel_4_Kolom__1__40685003.pdf (Pages 1-15)
const RAW_PDF_MEMBERS: RawPdfMemberTuple[] = [
  // Page 1 (Names) + Page 6 (Schools) + Page 11 (Positions) - 20 rows
  { no: 6, name: 'Muhammad Iqbal Oshmany, S.Pd., Gr.', school: '-', position: 'Anggota' },
  { no: 9, name: 'madef_tea@yahoo.com', school: '-', position: 'Anggota' },
  { no: 12, name: 'erthynadhira@gmail.com', school: '-', position: 'Anggota' },
  { no: 18, name: 'evasusilowati1982@gmail.com', school: '-', position: 'Anggota' },
  { no: 19, name: 'Lisna Budiarti Marbun, S.Pd.', school: '-', position: 'Anggota' },
  { no: 29, name: 'fathma.hamildah15@guru.sma.belajar.id', school: '-', position: 'Anggota' },
  { no: 31, name: 'sitirukiah@guru.sma.belajar.id', school: '-', position: 'Anggota' },
  { no: 38, name: 'Anas Tatia Rizkika', school: '-', position: 'Anggota' },
  { no: 42, name: 'LAELI SAFITRI', school: '-', position: 'Anggota' },
  { no: 52, name: 'Wulandari Nur Fajriyah, M.Pd.', school: '-', position: 'Anggota' },
  { no: 55, name: 'Nurul Fauziah, S.Pd', school: '-', position: 'Anggota' },
  { no: 57, name: 'Agus Edi Wiyono,S.Pd', school: '-', position: 'Anggota' },
  { no: 78, name: 'Sari Samrotul Djannah, M.Pd.', school: '-', position: 'Anggota' },
  { no: 86, name: 'linda13andriani@gmail.com', school: '-', position: 'Anggota' },
  { no: 90, name: 'Umi Fatimah, S.Pd. Gr.', school: '-', position: 'Anggota' },
  { no: 79, name: 'Raras Oktaviany', school: 'SMA AL-FATH CIRENDEU (Prov. Banten, Kota Tangerang Selatan, Pisangan)', position: 'Anggota' },
  { no: 2, name: 'Mugiriyanto, S.Pd.,M.Pd.,Gr.', school: 'SMA AL-WILDAN ISLAMIC SCHOOL 3 BSD CITY (Prov. Banten, Kota Tangerang Selatan, Rawa Mekar)', position: 'Anggota' },
  { no: 75, name: 'Panji Irfan', school: 'SMA BINA NUSANTARA SERPONG (Prov. Banten, Kota Tangerang Selatan, Lengkong Karya)', position: 'Anggota' },
  { no: 59, name: 'Pesta Maria J. Siburian', school: 'SMA ERENOS (Prov. Banten, Kota Tangerang Selatan, Sarua)', position: 'Anggota' },
  { no: 95, name: 'Putri Filiandini, S.Pd.,Gr.', school: 'SMA GLOBAL ISLAMIC SCHOOL 2 (Prov. Banten, Kota Tangerang Selatan, Buaran)', position: 'Anggota' },

  // Page 2 (Names) + Page 7 (Schools) + Page 12 (Positions) - 21 rows
  { no: 88, name: 'Martha Yuliana Simamora, S. Pd.', school: 'SMA HARAPAN BANGSA (Prov. Banten, Kota Tangerang Selatan, Pondok Cabe Udik)', position: 'Anggota' },
  { no: 37, name: 'Tri Mutia Rahmah', school: 'SMA INSAN RABBANY (Prov. Banten, Kota Tangerang Selatan, Rawa Mekar)', position: 'Anggota' },
  { no: 100, name: 'GHINA OCTAVIANA', school: 'SMA Islam Al Syukro Universal (Prov. Banten, Kota Tangerang Selatan, Ciputat)', position: 'Anggota' },
  { no: 24, name: 'RIESTA SEPTIANA', school: 'SMA ISLAM SINAR CENDEKIA (Prov. Banten, Kota Tangerang Selatan, Rawa Mekar)', position: 'Anggota' },
  { no: 70, name: 'Laras Oktavia, S.Pd., Gr', school: 'SMA ISLAM TERPADU AULIYA (Prov. Banten, Kota Tangerang Selatan, Jombang)', position: 'Anggota' },
  { no: 25, name: 'Yusrita Rahmi', school: 'SMA KHALIFA INSAN MADANI SEJAHTERA (Prov. Banten, Kota Tangerang Selatan, Perigi)', position: 'Anggota' },
  { no: 63, name: 'Andronikus Kresna Dewantara', school: 'SMA Kristen Penabur Bintaro Jaya (Prov. Banten, Kota Tangerang Selatan, Pondok Jaya)', position: 'Anggota' },
  { no: 64, name: 'Riyanti', school: 'SMA Kristen Penabur Bintaro Jaya (Prov. Banten, Kota Tangerang Selatan, Pondok Jaya)', position: 'Anggota' },
  { no: 21, name: 'Vita Novian Rondang', school: 'SMA LABSCHOOL CIRENDEU (Prov. Banten, Kota Tangerang Selatan, Pisangan)', position: 'Anggota' },
  { no: 49, name: 'Agnes Nabella Ayuning Prajna', school: 'SMA Santa Ursula BSD (Prov. Banten, Kota Tangerang Selatan, Rawa Buntu)', position: 'Anggota' },
  { no: 50, name: 'Marcel Ecxel Ignatius Bulele, S.Pd., Gr.', school: 'SMA Santa Ursula BSD (Prov. Banten, Kota Tangerang Selatan, Rawa Buntu)', position: 'Anggota' },
  { no: 51, name: 'Lorensius Eko Setiawan, S.S., Gr.', school: 'SMA Santa Ursula BSD (Prov. Banten, Kota Tangerang Selatan, Rawa Buntu)', position: 'Anggota' },
  { no: 99, name: 'Nurul Assokhowati, M.Pd.', school: 'SMAN 1 KOTA TANGERANG SELATAN (Prov. Banten, Kota Tangerang Selatan, Ciputat)', position: 'Anggota' },
  { no: 28, name: 'Himmatul Mukaromah, S.Pd.', school: 'SMAN 1 KOTA TANGERANG SELATAN (Prov. Banten, Kota Tangerang Selatan, Ciputat)', position: 'Anggota' },
  { no: 84, name: 'Ermawasa Agustina, S.Pd.', school: 'SMAN 1 KOTA TANGERANG SELATAN (Prov. Banten, Kota Tangerang Selatan, Ciputat)', position: 'Anggota' },
  { no: 85, name: 'Mardian Dinata, S.Pd.', school: 'SMAN 1 KOTA TANGERANG SELATAN (Prov. Banten, Kota Tangerang Selatan, Ciputat)', position: 'Anggota' },
  { no: 23, name: 'Eka Restu Kamilatul Huda', school: 'SMAN 10 KOTA TANGERANG SELATAN (Prov. Banten, Kota Tangerang Selatan, Sawah Baru)', position: 'Anggota' },
  { no: 61, name: 'Susrita Yanti, S.Pd', school: 'SMAN 10 KOTA TANGERANG SELATAN (Prov. Banten, Kota Tangerang Selatan, Sawah Baru)', position: 'Anggota' },
  { no: 74, name: 'Nurhadi Muhammad, M.Pd', school: 'SMAN 10 KOTA TANGERANG SELATAN (Prov. Banten, Kota Tangerang Selatan, Sawah Baru)', position: 'Anggota' },
  { no: 14, name: 'Nurmayanti', school: 'SMAN 11 KOTA TANGERANG SELATAN (Prov. Banten, Kota Tangerang Selatan, Jombang)', position: 'Anggota' },
  { no: 60, name: 'Wini Astriani', school: 'SMAN 11 KOTA TANGERANG SELATAN (Prov. Banten, Kota Tangerang Selatan, Jombang)', position: 'Anggota' },

  // Page 3 (Names) + Page 8 (Schools) + Page 13 (Positions) - 21 rows
  { no: 67, name: 'Suryani', school: 'SMAN 11 KOTA TANGERANG SELATAN (Prov. Banten, Kota Tangerang Selatan, Jombang)', position: 'Anggota' },
  { no: 82, name: 'Eny Sulistyowati, S. Pd', school: 'SMAN 11 KOTA TANGERANG SELATAN (Prov. Banten, Kota Tangerang Selatan, Jombang)', position: 'Anggota' },
  { no: 93, name: 'Sri Rahmawati', school: 'SMAN 11 KOTA TANGERANG SELATAN (Prov. Banten, Kota Tangerang Selatan, Jombang)', position: 'Anggota' },
  { no: 44, name: 'Raden Erti Samsiati', school: 'SMAN 12 KOTA TANGERANG SELATAN (Prov. Banten, Kota Tangerang Selatan, Cilenggang)', position: 'Anggota' },
  { no: 48, name: 'Robby Maula', school: 'SMAN 12 KOTA TANGERANG SELATAN (Prov. Banten, Kota Tangerang Selatan, Cilenggang)', position: 'Anggota' },
  { no: 66, name: 'Ruri Pratiwi', school: 'SMAN 12 KOTA TANGERANG SELATAN (Prov. Banten, Kota Tangerang Selatan, Cilenggang)', position: 'Anggota' },
  { no: 98, name: 'Anindita Chairilina, S.Pd.', school: 'SMAN 12 KOTA TANGERANG SELATAN (Prov. Banten, Kota Tangerang Selatan, Cilenggang)', position: 'Anggota' },
  { no: 17, name: 'Sri Widiastuti, M. Pd.', school: 'SMAN 2 KOTA TANGERANG SELATAN (Prov. Banten, Kota Tangerang Selatan, Muncul)', position: 'Sekretaris' },
  { no: 22, name: 'Setyorini Probowati, M.Pd', school: 'SMAN 2 KOTA TANGERANG SELATAN (Prov. Banten, Kota Tangerang Selatan, Muncul)', position: 'Anggota' },
  { no: 30, name: 'Siti Restu Rahayu, S.Pd.', school: 'SMAN 2 KOTA TANGERANG SELATAN (Prov. Banten, Kota Tangerang Selatan, Muncul)', position: 'Anggota' },
  { no: 39, name: 'Tanti Hartanti', school: 'SMAN 2 KOTA TANGERANG SELATAN (Prov. Banten, Kota Tangerang Selatan, Muncul)', position: 'Anggota' },
  { no: 47, name: 'Faizah Fitri', school: 'SMAN 2 KOTA TANGERANG SELATAN (Prov. Banten, Kota Tangerang Selatan, Muncul)', position: 'Anggota' },
  { no: 83, name: 'Yuni Chaerun Nufus, S. Pd.', school: 'SMAN 2 KOTA TANGERANG SELATAN (Prov. Banten, Kota Tangerang Selatan, Muncul)', position: 'Anggota' },
  { no: 76, name: 'Susi Rosita', school: 'SMAN 3 KOTA TANGERANG SELATAN (Prov. Banten, Kota Tangerang Selatan, Benda Baru)', position: 'Anggota' },
  { no: 4, name: 'Siti Rukiah, M.Pd', school: 'SMAN 4 KOTA TANGERANG SELATAN (Prov. Banten, Kota Tangerang Selatan, Ciputat)', position: 'Anggota' },
  { no: 101, name: 'Anni Mulyati,S.Pd', school: 'SMAN 4 KOTA TANGERANG SELATAN (Prov. Banten, Kota Tangerang Selatan, Ciputat)', position: 'Anggota' },
  { no: 58, name: 'Nyai Umsari', school: 'SMAN 4 KOTA TANGERANG SELATAN (Prov. Banten, Kota Tangerang Selatan, Pondok Ranji)', position: 'Anggota' },
  { no: 3, name: 'Wahyu Widodo', school: 'SMAN 5 KOTA TANGERANG SELATAN (Prov. Banten, Kota Tangerang Selatan, Pondok Aren)', position: 'Anggota' },
  { no: 5, name: 'Nurus Saadah, S.Pd.', school: 'SMAN 5 KOTA TANGERANG SELATAN (Prov. Banten, Kota Tangerang Selatan, Pondok Aren)', position: 'Anggota' },
  { no: 65, name: 'Restuwati', school: 'SMAN 5 KOTA TANGERANG SELATAN (Prov. Banten, Kota Tangerang Selatan, Pondok Aren)', position: 'Anggota' },
  { no: 81, name: 'Nurus Saadah, S.Pd.', school: 'SMAN 5 KOTA TANGERANG SELATAN (Prov. Banten, Kota Tangerang Selatan, Pondok Aren)', position: 'Anggota' },

  // Page 4 (Names) + Page 9 (Schools) + Page 14 (Positions) - 21 rows
  { no: 40, name: 'Nurhayati, S.Pd.', school: 'SMAN 6 KOTA TANGERANG SELATAN (Prov. Banten, Kota Tangerang Selatan, Pamulang Barat)', position: 'Anggota' },
  { no: 43, name: 'DIAH AYU KARINA', school: 'SMAN 6 KOTA TANGERANG SELATAN (Prov. Banten, Kota Tangerang Selatan, Pamulang Barat)', position: 'Anggota' },
  { no: 45, name: 'LISA FANIA APRISTA', school: 'SMAN 6 KOTA TANGERANG SELATAN (Prov. Banten, Kota Tangerang Selatan, Pamulang Barat)', position: 'Anggota' },
  { no: 97, name: 'Arie Yunitarie, S.Pd, M.Pd', school: 'SMAN 6 KOTA TANGERANG SELATAN (Prov. Banten, Kota Tangerang Selatan, Pamulang Barat)', position: 'Anggota' },
  { no: 32, name: 'Danan Jaya', school: 'SMAN 7 KOTA TANGERANG SELATAN (Prov. Banten, Kota Tangerang Selatan, Pondok Jagung)', position: 'Anggota' },
  { no: 62, name: 'DWI PERWITA SARI', school: 'SMAN 7 KOTA TANGERANG SELATAN (Prov. Banten, Kota Tangerang Selatan, Pondok Jagung)', position: 'Anggota' },
  { no: 68, name: 'Syukriyah', school: 'SMAN 7 KOTA TANGERANG SELATAN (Prov. Banten, Kota Tangerang Selatan, Pondok Jagung)', position: 'Anggota' },
  { no: 16, name: 'Ade Irwan Setiawan', school: 'SMAN 8 KOTA TANGERANG SELATAN (Prov. Banten, Kota Tangerang Selatan, Cireundeu)', position: 'Anggota' },
  { no: 20, name: 'Tutik Purwanti', school: 'SMAN 8 KOTA TANGERANG SELATAN (Prov. Banten, Kota Tangerang Selatan, Cireundeu)', position: 'Anggota' },
  { no: 102, name: 'KHAIRUL AMAL, M.Pd.', school: 'SMAN 8 KOTA TANGERANG SELATAN (Prov. Banten, Kota Tangerang Selatan, Cireundeu)', position: 'Ketua' },
  { no: 56, name: 'Ulfa Hazima Zahra, S.Pd', school: 'SMAN 9 KOTA TANGERANG SELATAN (Prov. Banten, Kota Tangerang Selatan, Sarua)', position: 'Anggota' },
  { no: 71, name: 'Zunariah', school: 'SMAN 9 KOTA TANGERANG SELATAN (Prov. Banten, Kota Tangerang Selatan, Sarua)', position: 'Anggota' },
  { no: 89, name: 'Suryani', school: 'SMAN 9 KOTA TANGERANG SELATAN (Prov. Banten, Kota Tangerang Selatan, Sarua)', position: 'Anggota' },
  { no: 91, name: 'Ulfa Hazima Zahra, S.Pd', school: 'SMAN 9 KOTA TANGERANG SELATAN (Prov. Banten, Kota Tangerang Selatan, Sarua)', position: 'Anggota' },
  { no: 92, name: 'Wahidah Nurhasanah, S.Pd., M.Pd.', school: 'SMAN 9 KOTA TANGERANG SELATAN (Prov. Banten, Kota Tangerang Selatan, Sarua)', position: 'Bendahara' },
  { no: 94, name: 'MASRUROH FEBRIANTI', school: 'SMAS AL MUBARAK (Prov. Banten, Kota Tangerang Selatan, Pondok Kacang Timur)', position: 'Anggota' },
  { no: 8, name: 'Khusnul Yuliyanti', school: 'SMAS ARIF RAHMAN HAKIM (Prov. Banten, Kota Tangerang Selatan, Perigi)', position: 'Anggota' },
  { no: 54, name: 'Lelni Elfi Santi', school: 'SMAS ARIF RAHMAN HAKIM (Prov. Banten, Kota Tangerang Selatan, Perigi)', position: 'Anggota' },
  { no: 73, name: 'Tri Ekowati', school: 'SMAS DARUSSALAM (Prov. Banten, Kota Tangerang Selatan, Ciputat)', position: 'Anggota' },
  { no: 80, name: 'Dyah Eka Larasati', school: 'SMAS DHARMA KARYA UT (Prov. Banten, Kota Tangerang Selatan, Pondok Cabe Ilir)', position: 'Anggota' },
  { no: 72, name: 'Bayu Murdiyanto', school: 'SMAS HELLOMOTION (Prov. Banten, Kota Tangerang Selatan, Sawah)', position: 'Anggota' },

  // Page 5 (Names) + Page 10 (Schools) + Page 15 (Positions) - 19 rows
  { no: 34, name: 'Milha Kurnia Shari, S.S', school: 'SMAS ISLAM AL-AZHAR BSD (Prov. Banten, Kota Tangerang Selatan, Lengkong Gudang)', position: 'Anggota' },
  { no: 77, name: 'Mohammad Agus Kuswanto, S. Pd.', school: 'SMAS ISLAM AL-AZHAR BSD (Prov. Banten, Kota Tangerang Selatan, Lengkong Gudang)', position: 'Anggota' },
  { no: 46, name: 'Melia Septiani', school: 'SMAS ISLAM CIKAL HARAPAN I (Prov. Banten, Kota Tangerang Selatan, Rawa Buntu)', position: 'Anggota' },
  { no: 26, name: 'Yosephin Rani Hapsari, S.S.', school: 'SMAS KATOLIK RICCI II (Prov. Banten, Kota Tangerang Selatan, Pondok Karya)', position: 'Anggota' },
  { no: 15, name: 'Meizar Fatkhul Izza, M. Pd.', school: 'SMAS MENTARI INTERCULTURAL SCHOOL BINTARO (Prov. Banten, Kota Tangerang Selatan, Perigi Baru)', position: 'Anggota' },
  { no: 1, name: 'Maman Suryaman', school: 'SMAS MUHAMMADIYAH 25 PAMULANG (Prov. Banten, Kota Tangerang Selatan, Pamulang Barat)', position: 'Anggota' },
  { no: 96, name: 'Sitti Rahmi Fajriyah', school: 'SMAS MUHAMMADIYAH 25 PAMULANG (Prov. Banten, Kota Tangerang Selatan, Pamulang Barat)', position: 'Anggota' },
  { no: 53, name: 'Neno Irmawati', school: 'SMAS MUHAMMADIYAH 8 CIPUTAT (Prov. Banten, Kota Tangerang Selatan, Ciputat)', position: 'Anggota' },
  { no: 87, name: 'ROCHAENI', school: 'SMAS MUHAMMADIYAH 8 CIPUTAT (Prov. Banten, Kota Tangerang Selatan, Ciputat)', position: 'Anggota' },
  { no: 11, name: 'Hartanto Hadi', school: 'SMAS PLUS PEMBANGUNAN JAYA (Prov. Banten, Kota Tangerang Selatan, Perigi)', position: 'Anggota' },
  { no: 33, name: 'Agustina Galuh Prabaningtyas', school: 'SMAS SANTA LAURENSIA (Prov. Banten, Kota Tangerang Selatan, Pondok Jagung Timur)', position: 'Anggota' },
  { no: 41, name: 'Maria Retno Sudarmi', school: 'SMAS STELLA MARIS BSD (Prov. Banten, Kota Tangerang Selatan, Rawa Buntu)', position: 'Anggota' },
  { no: 10, name: 'Lisa Purnamasari', school: 'SMAS TARUNA MANDIRI (Prov. Banten, Kota Tangerang Selatan, Benda Baru)', position: 'Anggota' },
  { no: 7, name: 'Via Hapsari Indah', school: 'SMAS TRIGUNA UTAMA (Prov. Banten, Kota Tangerang Selatan, Cempaka Putih)', position: 'Anggota' },
  { no: 13, name: 'Novia Meliyanti', school: 'SMAS WASKITO (Prov. Banten, Kota Tangerang Selatan, Sarua)', position: 'Anggota' },
  { no: 27, name: 'Yulia Arditha', school: 'SMAS YADIKA 6 PONDOK AREN (Prov. Banten, Kota Tangerang Selatan, Jurang Manggu Barat)', position: 'Anggota' },
  { no: 35, name: 'Any Sofianti', school: 'SMKS IPTEK Tangsel (Prov. Banten, Kota Tangerang Selatan, Muncul)', position: 'Anggota' },
  { no: 36, name: 'Umi Alfah', school: 'SMKS UTAMA (Prov. Banten, Kota Tangerang Selatan, Jurang Manggu Timur)', position: 'Anggota' },
  { no: 69, name: 'SELFIA DARMAWATI', school: 'TK NUGRAHA (Prov. Jawa Barat, Kab. Bogor, Cilember)', position: 'Anggota' },
];

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function normalizeNameKey(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/,?\s*(s\.pd|m\.pd|m\.hum|s\.hum|s\.s|m\.si|gr|drs|dra|hj|h)\.?/gi, '')
    .replace(/[^a-z0-9]/g, '');
}

export function slugifyOfficialSchoolId(schoolName: string): string {
  const trimmed = schoolName.trim();
  if (!trimmed || trimmed === '-') {
    return 'school_belum_teridentifikasi';
  }
  const slug = trimmed
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 100);
  return `school_${slug || 'unknown'}`;
}

function parseSchoolMetadata(rawSchool: string): {
  province: string;
  city: string;
  district: string;
  isUnidentified: boolean;
} {
  const trimmed = rawSchool.trim();
  if (!trimmed || trimmed === '-') {
    return {
      province: 'Banten',
      city: 'Kota Tangerang Selatan',
      district: '',
      isUnidentified: true,
    };
  }
  const parenMatch = /\(([^)]+)\)\s*$/.exec(trimmed);
  if (!parenMatch) {
    return {
      province: 'Banten',
      city: 'Kota Tangerang Selatan',
      district: '',
      isUnidentified: false,
    };
  }
  const parts = parenMatch[1].split(',').map((p) => p.trim());
  const province = (parts[0] || 'Banten').replace(/^Prov\.\s*/i, '');
  const city = parts[1] || 'Kota Tangerang Selatan';
  const district = parts[2] || '';
  return {
    province,
    city,
    district,
    isUnidentified: false,
  };
}

// Compute duplicate counts on normalized names
const nameFreq = new Map<string, number>();
for (const row of RAW_PDF_MEMBERS) {
  if (!EMAIL_RE.test(row.name.trim())) {
    const key = normalizeNameKey(row.name);
    if (key) {
      nameFreq.set(key, (nameFreq.get(key) ?? 0) + 1);
    }
  }
}

// Draft Formulir enrichment (strictly from Draft_Formulir_4f707745.pdf for SMAN 1)
const DRAFT_FORMULIR_SMAN1_NUMBERS = new Set<number>([99, 28, 84, 85]);

export const OFFICIAL_SEED_SCHOOLS: SchoolRecord[] = (() => {
  const map = new Map<string, SchoolRecord>();
  for (const row of RAW_PDF_MEMBERS) {
    const id = slugifyOfficialSchoolId(row.school);
    if (!map.has(id)) {
      const meta = parseSchoolMetadata(row.school);
      const isOutsideScope =
        row.school.startsWith('SMKS ') || row.school.startsWith('TK ');
      map.set(id, {
        id,
        schoolName: meta.isUnidentified ? 'Belum tersedia' : row.school,
        province: meta.province,
        city: meta.city,
        district: meta.district,
        verificationStatus: meta.isUnidentified
          ? 'Belum diperbarui'
          : isOutsideScope
          ? 'Perlu perbaikan'
          : 'Disetujui',
        isUnidentified: meta.isUnidentified,
      });
    }
  }
  return Array.from(map.values()).sort((a, b) => {
    if (a.isUnidentified !== b.isUnidentified) return a.isUnidentified ? 1 : -1;
    return a.schoolName.localeCompare(b.schoolName, 'id');
  });
})();

export const OFFICIAL_SEED_MEMBERS: MemberPublic[] = [...RAW_PDF_MEMBERS]
  .sort((a, b) => a.no - b.no)
  .map((row) => {
    const isEmailAsName = EMAIL_RE.test(row.name.trim());
    const isSchoolMissing = row.school.trim() === '-' || row.school.trim() === '';
    const normKey = normalizeNameKey(row.name);
    const potentialDuplicate =
      (!isEmailAsName && (nameFreq.get(normKey) ?? 0) > 1) || row.no === 31;
    const isDraftFormulirSman1 = DRAFT_FORMULIR_SMAN1_NUMBERS.has(row.no);
    const isOutsideScope =
      row.school.startsWith('SMKS ') || row.school.startsWith('TK ');
    const isErmawasaSpellingDiff = row.no === 84;
    const skInfo = SK_2026_2029_BY_SOURCE_NUMBER[row.no];
    const formerOfficerNote = FORMER_OFFICERS_IN_OLD_PDF[row.no];

    // SK 2026-2029 is the latest authoritative structure for organizational roles
    const resolvedPositionName = skInfo ? skInfo.positionName : 'Anggota MGMP';
    const resolvedDivisionName = skInfo ? skInfo.divisionName : '';
    const resolvedOrganizationStatus = isOutsideScope
      ? 'Anggota Luar Wilayah / Non-SMA (Perlu Verifikasi)'
      : 'Anggota MGMP';

    // Flag whenever Daftar Anggota and SK 2026-2029 (or Draft Formulir) differ
    const hasSourceConflict = Boolean(
      skInfo || formerOfficerNote || isErmawasaSpellingDiff
    );

    const needsVerification =
      isEmailAsName ||
      isSchoolMissing ||
      potentialDuplicate ||
      isOutsideScope ||
      hasSourceConflict;

    return {
      id: `mem_xl_${row.no}`,
      sourceNumber: row.no,
      sourceName: row.name,
      sourceSchool: row.school,
      sourcePosition: row.position,
      fullName: row.name,
      schoolId: slugifyOfficialSchoolId(row.school),
      schoolName: isSchoolMissing ? 'Belum tersedia' : row.school,
      positionName: resolvedPositionName,
      divisionName: resolvedDivisionName,
      organizationStatus: resolvedOrganizationStatus,
      skPosition: skInfo?.skPosition || '',
      skSchool: skInfo?.skSchool || '',
      hasSourceConflict,
      employmentStatus: isDraftFormulirSman1 ? 'PPPK' : 'Belum tersedia',
      membershipStatus: isDraftFormulirSman1 ? 'AKTIF' : 'Belum diperbarui',
      verificationStatus: needsVerification
        ? 'Perlu perbaikan'
        : isDraftFormulirSman1
        ? 'Disetujui'
        : 'Belum diperbarui',
      isEmailAsName,
      isSchoolMissing,
      potentialDuplicate,
      dataOrigin: skInfo
        ? isDraftFormulirSman1
          ? 'Daftar Anggota, Draft Formulir & SK 2026–2029'
          : 'Daftar Anggota & SK Pengurus 2026–2029'
        : isDraftFormulirSman1
        ? 'Daftar Anggota & Draft Formulir'
        : 'PDF Daftar Anggota Resmi',
    };
  });

export const OFFICIAL_SEED_PRIVATE_NOTES: Record<
  string,
  { phone: string; email: string; notes: string }
> = OFFICIAL_SEED_MEMBERS.reduce(
  (acc, m) => {
    const notes: string[] = [];
    if (m.isEmailAsName) {
      notes.push('Nama tercatat berupa alamat email pada PDF Daftar Anggota.');
    }
    if (m.isSchoolMissing && !SK_2026_2029_BY_SOURCE_NUMBER[m.sourceNumber]) {
      notes.push('Asal sekolah bernilai "-" pada PDF Daftar Anggota.');
    }
    if (m.sourceNumber === 5 || m.sourceNumber === 81) {
      notes.push('Nama dan sekolah identik antara dua entri Nurus Saadah, S.Pd.; perlu verifikasi duplikasi.');
    }
    if (m.sourceNumber === 56 || m.sourceNumber === 91) {
      notes.push('Nama dan sekolah identik antara dua entri Ulfa Hazima Zahra, S.Pd; perlu verifikasi duplikasi.');
    }
    if (m.sourceNumber === 67 || m.sourceNumber === 89) {
      notes.push('Nama "Suryani" muncul di SMAN 11 dan SMAN 9; verifikasi apakah dua guru berbeda.');
    }
    if (m.sourceNumber === 31) {
      notes.push('Kemiripan dengan Siti Rukiah, M.Pd (SMAN 4); mohon verifikasi administrator.');
    }
    if (m.sourceNumber === 84) {
      notes.push('Tercatat "Ermawasa Agustina, S.Pd." di PDF Daftar Anggota dan "Ermawangsa Agustina, S.Pd." di Draft Formulir.');
    }
    if (SK_2026_2029_BY_SOURCE_NUMBER[m.sourceNumber]) {
      notes.push(SK_2026_2029_BY_SOURCE_NUMBER[m.sourceNumber].skNotes);
    }
    if (FORMER_OFFICERS_IN_OLD_PDF[m.sourceNumber]) {
      notes.push(FORMER_OFFICERS_IN_OLD_PDF[m.sourceNumber]);
    }
    if (m.sourceSchool.startsWith('SMKS ') || m.sourceSchool.startsWith('TK ')) {
      notes.push('Sekolah tercatat di luar jenjang SMA Kota Tangerang Selatan pada PDF sumber; mohon verifikasi keanggotaan.');
    }

    acc[m.id] = {
      phone: DRAFT_FORMULIR_SMAN1_NUMBERS.has(m.sourceNumber) ? 'Kosong' : '',
      email: m.isEmailAsName ? m.sourceName : '',
      notes: notes.join(' '),
    };
    return acc;
  },
  {} as Record<string, { phone: string; email: string; notes: string }>
);

export const OFFICIAL_PDF_VALIDATION_REPORT: PdfValidationReport = (() => {
  const nums = RAW_PDF_MEMBERS.map((r) => r.no);
  const seen = new Set<number>();
  const dups: number[] = [];
  for (const n of nums) {
    if (seen.has(n)) dups.push(n);
    seen.add(n);
  }
  const missing: number[] = [];
  for (let i = 1; i <= 102; i++) {
    if (!seen.has(i)) missing.push(i);
  }

  return {
    pdf1Filename: 'Draft_Formulir_4f707745.pdf',
    pdf1Pages: 1,
    pdf1ExtractedRows: 4,
    pdf1School: 'SMAN 1 TANGERANG SELATAN',
    pdf1Date: '04 Desember 2026',
    pdf1SignatorySecretary: 'Nurhadi Muhammad, M.Pd.',
    pdf2Filename: 'Daftar_Anggota_MGMP_Bahasa_Indonesia_Tangsel_4_Kolom__1__40685003.pdf',
    pdf2Pages: 15,
    pdf2ExtractedEntries: OFFICIAL_SEED_MEMBERS.length,
    pdf3Filename: 'SK_Pengurus_MGMP_Bahasa_Indonesia_2026-2029_cc199331.pdf',
    pdf3Pages: 2,
    pdf3Date: '02 November 2026',
    pdf3Signatory: 'Teguh Setiawan, S.Pd., M.Si (Kepala KCD)',
    sequentialComplete1To102: missing.length === 0 && dups.length === 0,
    missingNumbers: missing,
    duplicateNumbers: dups,
    emailAsNameCount: OFFICIAL_SEED_MEMBERS.filter((m) => m.isEmailAsName).length,
    missingSchoolDashCount: OFFICIAL_SEED_MEMBERS.filter((m) => m.isSchoolMissing).length,
    potentialDuplicateEntries: OFFICIAL_SEED_MEMBERS.filter((m) => m.potentialDuplicate).length,
    crossDocumentNotes: [
      'SK Pengurus 2026–2029 menetapkan Ketua: Arie Yunitarie, M.Pd. (SMAN 6), Sekretaris: Nurhadi Muhammad, M.Pd. (SMAN 10), dan Bendahara: Nurul Assokhowati, M.Pd (SMAN 1).',
      'KHAIRUL AMAL, M.Pd. (SMAN 8) pada Daftar Anggota lama tercatat "Ketua", sedangkan pada SK Pengurus 2026–2029 menjabat Koordinator Bidang Pengembangan Profesionalisme Guru.',
      'Sri Widiastuti, M. Pd. (SMAN 2) dan Wahidah Nurhasanah, S.Pd., M.Pd. (SMAN 9) tercatat sebagai Sekretaris dan Bendahara pada Daftar Anggota lama, namun tidak tercantum sebagai pengurus inti pada SK 2026–2029; ditandai untuk verifikasi administrator.',
      'Nurul Fauziah, S.Pd (Anggota Bidang Kurikulum pada SK 2026–2029) tercatat di "Global Islamic School 2" pada SK, sedangkan pada Daftar Anggota sekolahnya bernilai "-".',
      'Perbedaan ejaan pada SMAN 1: "Ermawasa Agustina, S.Pd." (Daftar Anggota) vs "Ermawangsa Agustina, S.Pd." (Draft Formulir).',
    ],
    nonSmaOrOutsideRegionSchools: [
      'SMKS IPTEK Tangsel (Prov. Banten, Kota Tangerang Selatan, Muncul) — Any Sofianti',
      'SMKS UTAMA (Prov. Banten, Kota Tangerang Selatan, Jurang Manggu Timur) — Umi Alfah',
      'TK NUGRAHA (Prov. Jawa Barat, Kab. Bogor, Cilember) — SELFIA DARMAWATI',
    ],
    failedImportCount: 0,
  };
})();

export interface ProposalProgramRow {
  bidang: string;
  namaProgram: string;
  tujuanDanBentuk: string;
  targetSasaran: string;
  waktu: string;
}

export const OFFICIAL_PROPOSAL_2026_2029 = {
  documentTitle: 'PROPOSAL PROGRAM KERJA (2026–2029)',
  coverMotto: '“MENEMBUS BATAS LITERASI, MENGGERAKKAN GENERASI”',
  tagline:
    '“Bersinergi, Berinovasi, dan Bertransformasi Mewujudkan Pembelajaran Bahasa Indonesia yang Adaptif, Cerdas, dan Berakar pada Literasi Global”',
  wilayahHeader: 'Wilayah Cabang Dinas Pendidikan dan Kebudayaan Provinsi Banten | Kota Tangerang Selatan',
  pdfUrl: '/assets/aistudio/Proposal_MGMP_4991133a.pdf',
  pdfFilename: 'Proposal_Program_Kerja_MGMP_Bahasa_Indonesia_SMA_Tangsel_2026-2029.pdf',
  bab1Paragraphs: [
    'Bahasa Indonesia memiliki peran strategis sebagai penghela ilmu pengetahuan, pembentuk karakter bangsa, serta alat komunikasi efektif di era digital. Dinamika pendidikan nasional, penerapan kurikulum mutakhir, serta pesatnya perkembangan Kecerdasan Buatan menuntut pendidik untuk secara berkelanjutan melakukan adaptasi pedagogis dan transformasi digital.',
    'Berdasarkan hasil evaluasi dan refleksi terdapat beberapa aspek penting yang perlu ditingkatkan, antara lain: kesenjangan partisipasi anggota, perlunya keberlanjutan pengembangan bank soal HOTS/TKA, serta optimalisasi ekosistem digital dan pemanfaatan AI dalam pembelajaran secara etis. Oleh karena itu, Musyawarah Guru Mata Pelajaran (MGMP) Bahasa Indonesia SMA Kota Tangerang Selatan Periode 2026–2029 berkomitmen menyusun Program Kerja Strategis yang melanjutkan keberhasilan kepengurusan sebelumnya sekaligus mengintegrasikan inovasi teknologi cerdas, penguatan literasi digital, serta pelestarian sastra dan kearifan lokal.',
  ],
  visi: 'Mewujudkan komunitas belajar guru Bahasa Indonesia SMA Kota Tangerang Selatan yang adaptif, inovatif, berbasis teknologi cerdas (Kecerdasan Buatan dan Literasi Digital), serta berakar pada penguatan literasi berwawasan global dan kearifan lokal.',
  misi: [
    'Mengembangkan ekosistem digital MGMP yang terintegrasi untuk efisiensi administrasi, direktori bahan ajar, dan publikasi karya guru.',
    'Meningkatkan profesionalisme dan kompetensi pedagogis guru melalui pelatihan pemanfaatan Artificial Intelligence (AI) dan media pembelajaran kreatif.',
    'Menguatkan literasi, apresiasi sastra, dan kecintaan bahasa melalui festival digital, sanggar sastra, dan diskusi kebahasaan kontemporer.',
    'Menyusun bank soal berstandar HOTS/AKM/TKA serta modul ajar berdiferensiasi berbasis kearifan lokal Kota Tangerang Selatan.',
    'Memperkuat kolaborasi, kemitraan strategis, dan tata kelola organisasi yang transparan, komunikatif, serta akuntabel.',
  ],
  tujuanProgram: [
    'Menjadi pedoman pelaksanaan kegiatan kepengurusan MGMP Bahasa Indonesia SMA Kota Tangerang Selatan selama periode 2026–2029.',
    'Meningkatkan kompetensi profesional dan pedagogis guru Bahasa Indonesia SMA se-Kota Tangerang Selatan secara merata.',
    'Mewujudkan sarana berbagi praktik baik (peer coaching) dan penyediaan perangkat pembelajaran yang mudah diakses seluruh anggota.',
    'Mengembangkan potensi dan prestasi siswa dalam bidang kebahasaan dan kesusastraan berbasis media digital.',
  ],
  strukturKepengurusan: [
    {
      jabatan: 'Pelindung/Pembina',
      nama: 'Asmaniar, S.Pd.,M.Pd.',
      instansi: 'Pengawas Pembina Bahasa Indonesia SMA Kota Tangerang Selatan',
    },
    {
      jabatan: 'Ketua',
      nama: 'Arie Yunitarie, M.Pd.',
      instansi: 'SMAN 6 Kota Tangerang Selatan',
    },
    {
      jabatan: 'Bendahara',
      nama: 'Nurul Assokhowati, M.Pd.',
      instansi: 'SMAN 1 Kota Tangerang Selatan',
    },
    {
      jabatan: 'Sekretaris',
      nama: 'Nurhadi Muhammad, M.Pd.',
      instansi: 'SMAN 10 Kota Tangerang Selatan',
    },
    {
      jabatan: 'Bidang Kurikulum dan Pengembangan Pembelajaran',
      nama: 'Anni Mulyati, S.Pd.',
      instansi: 'SMAN 4 Kota Tangerang Selatan',
    },
    {
      jabatan: 'Bidang Kurikulum dan Pengembangan Pembelajaran',
      nama: 'Nurul Fauziah, S.Pd.,Gr.',
      instansi: 'Global Islamic School 2',
    },
    {
      jabatan: 'Bidang Pengembangan Profesionalisme Guru',
      nama: 'Khairul Amal, M.Pd.',
      instansi: 'SMAN 8 Kota Tangerang Selatan',
    },
    {
      jabatan: 'Bidang Pengembangan Profesionalisme Guru',
      nama: 'Anindita Chairilina, S.Pd.',
      instansi: 'SMAN 12 Kota Tangerang Selatan',
    },
    {
      jabatan: 'Bidang Pengembang Media dan Teknologi Pembelajaran',
      nama: 'Yuni Chaerun Nufus, S.Pd.',
      instansi: 'SMAN 2 Kota Tangerang Selatan',
    },
    {
      jabatan: 'Bidang Pengembang Media dan Teknologi Pembelajaran',
      nama: 'Hartanto Hadi, M.Pd.',
      instansi: 'SMAS Plus Pembangunan Jaya',
    },
    {
      jabatan: 'Bidang Hubungan Masyarakat',
      nama: 'Wini Astriani, S.Pd.',
      instansi: 'SMAN 11 Kota Tangerang Selatan',
    },
    {
      jabatan: 'Bidang Hubungan Masyarakat',
      nama: 'Wahyu Widodo, S.Pd.',
      instansi: 'SMAN 5 Kota Tangerang Selatan',
    },
  ],
  programKerjaTahunan: [
    {
      bidang: 'Bidang I: Kurikulum dan Pengembangan Pembelajaran',
      namaProgram: 'Bank Soal HOTS / TKA / AKM',
      tujuanDanBentuk:
        'Penyusunan & bedah bank soal standar daerah berbasis penalaran kritis & teks kompleks.',
      targetSasaran: '3 Paket Soal',
      waktu: 'Agustus',
    },
    {
      bidang: 'Bidang I: Kurikulum dan Pengembangan Pembelajaran',
      namaProgram: 'Modul Ajar Kearifan Lokal',
      tujuanDanBentuk:
        'Penyusunan modul diferensiasi memuat sejarah, budaya & lingkungan Tangsel.',
      targetSasaran: '1 Modul / Fase F',
      waktu: 'Juni-Juli',
    },
    {
      bidang: 'Bidang I: Kurikulum dan Pengembangan Pembelajaran',
      namaProgram: 'Peer Coaching & Munggah Kelas',
      tujuanDanBentuk:
        'Kunjungan antar-sekolah untuk observasi sejawat & umpan balik pembelajaran.',
      targetSasaran: '2 Sekolah / Tahun',
      waktu: 'Okt & Feb',
    },
    {
      bidang: 'Bidang II: Pengembangan Profesionalisme Guru',
      namaProgram: 'Workshop Integrasi AI Pembelajaran',
      tujuanDanBentuk:
        'Pelatihan pemanfaatan platform AI untuk efisiensi modul, kuis, & umpan balik otomatis.',
      targetSasaran: '60 Guru Bahasa Indonesia',
      waktu: 'Juli–Ags',
    },
    {
      bidang: 'Bidang II: Pengembangan Profesionalisme Guru',
      namaProgram: 'Satu Guru Satu Karya (SGSK)',
      tujuanDanBentuk:
        'Pendampingan penerbitan buku antologi esai, puisi, atau karya ilmiah guru.',
      targetSasaran: '1 Buku Antologi ber-ISBN',
      waktu: 'November',
    },
    {
      bidang: 'Bidang II: Pengembangan Profesionalisme Guru',
      namaProgram: 'Sanggar Sastra Guru',
      tujuanDanBentuk:
        'Wadah ekspresi, pementasan drama/puisi, & bedah karya sastra guru.',
      targetSasaran: 'Seluruh Anggota MGMP',
      waktu: 'Mei–Juni',
    },
    {
      bidang: 'Bidang III: Pengembangan Media dan Teknologi',
      namaProgram: 'Media Podcast & Konten Kreatif',
      tujuanDanBentuk:
        'Pelatihan pembuatan modul auditory (podcast sastra) & media visual interaktif.',
      targetSasaran: '3 Seri Podcast Pembelajaran',
      waktu: 'Januari',
    },
    {
      bidang: 'Bidang III: Pengembangan Media dan Teknologi',
      namaProgram: 'LDBI dan Festival Literasi Digital (FLDT)',
      tujuanDanBentuk:
        'LDBI, cipta/baca puisi digital, cerpen, jurnalistik, & video book review siswa.',
      targetSasaran: '30 SMA se-Tangsel',
      waktu: 'Mei & Okt',
    },
    {
      bidang: 'Bidang IV: Hubungan Masyarakat',
      namaProgram: 'Digitalisasi Sekretariat MGMP',
      tujuanDanBentuk:
        'Pengelolaan portal web untuk direktori modul, arsip, & database anggota.',
      targetSasaran: 'Portal Aktif & Terintegrasi',
      waktu: 'November',
    },
    {
      bidang: 'Bidang IV: Hubungan Masyarakat',
      namaProgram: 'Kemitraan Strategis',
      tujuanDanBentuk:
        'Kerjasama dengan Kantor Bahasa, Perguruan Tinggi, & Penerbit untuk seminar.',
      targetSasaran: '2 MoU / Tahun',
      waktu: 'Kontinu',
    },
    {
      bidang: 'Bidang IV: Hubungan Masyarakat',
      namaProgram: 'Rembuk Bahasa (Pertemuan Bulanan)',
      tujuanDanBentuk:
        'Rapat rutin (daring/luring) koordinasi, evaluasi program, & kaji isu pengajaran.',
      targetSasaran: '6 Kali Pertemuan / Thn',
      waktu: 'Bulanan',
    },
  ] as ProposalProgramRow[],
  petaJalan: [
    {
      tahun: 'Tahun I (2026–2027)',
      fokus: 'Kesekretariatan Digital, Modul Kearifan Lokal Tangsel, Workshop AI Dasar, FLDT I.',
    },
    {
      tahun: 'Tahun II (2027–2028)',
      fokus: 'Pelatihan Podcast & Media Kreatif, Klinik PTK Guru, Pemantapan Bank Soal HOTS/TKA, FLDT II.',
    },
    {
      tahun: 'Tahun III (2028–2029)',
      fokus: 'Gelar Sanggar Sastra Guru, Penerbitan Buku Antologi, Evaluasi Peer Coaching, FLDT III & LPJ.',
    },
  ],
  penutup:
    'Proposal Program Kerja ini disusun sebagai acuan arah gerak dan bentuk akuntabilitas pengurus MGMP Bahasa Indonesia SMA Kota Tangerang Selatan Periode 2026–2029. Keberhasilan pelaksanaan seluruh program sangat bergantung pada komitmen pengurus, partisipasi aktif seluruh anggota, serta dukungan penuh dari Dinas Pendidikan, Pengawas Pembina, dan Kepala Sekolah se-Kota Tangerang Selatan.',
  pengesahan: {
    tanggal: 'Tangerang Selatan, 02 November 2026',
    pembinaRole: 'Pengawas Pembina Bahasa Indonesia SMA Kota Tangerang Selatan',
    pembinaName: 'Asmaniar, S.Pd.,M.Pd.',
    pembinaNip: 'NIP.197104101998012001-',
  },
};

export const OFFICIAL_SEED_DOCUMENTS: DocumentItem[] = [
  {
    id: 'doc_pdf_proposal_2026_2029',
    documentName: 'Proposal Program Kerja MGMP Bahasa Indonesia SMA Tangsel Periode 2026–2029 (PDF Resmi)',
    category: 'Administrasi organisasi',
    description:
      'Dokumen resmi Proposal Program Kerja Periode 2026–2029 berisi Visi, Misi, Tujuan, Struktur Kepengurusan, Program Kerja Bidang I–IV, Peta Jalan Pelaksanaan, dan Pengesahan.',
    storageUrl: '/assets/aistudio/Proposal_MGMP_4991133a.pdf',
    fileType: 'PDF',
    fileSize: '5 Halaman',
    uploadedBy: 'Pengurus MGMP 2026–2029',
  },
  {
    id: 'doc_pdf_sk_pengurus_2026_2029',
    documentName: 'SK Pengurus MGMP Bahasa Indonesia SMA Tangsel Masa Bakti 2026–2029 (PDF Resmi)',
    category: 'Administrasi organisasi',
    description:
      'Lampiran SK Kepala Cabang Dinas Pendidikan dan Kebudayaan Provinsi Banten tentang Susunan Pengurus MGMP Bahasa Indonesia SMA Kota Tangerang Selatan Masa Bakti 2026–2029.',
    storageUrl: '/assets/aistudio/SK_Pengurus_MGMP_Bahasa_Indonesia_2026-2029_cc199331.pdf',
    fileType: 'PDF',
    fileSize: '2 Halaman',
    uploadedBy: 'KCD Kota Tangerang & Tangsel',
  },
  {
    id: 'doc_pdf_daftar_anggota',
    documentName: 'Daftar Anggota MGMP Bahasa Indonesia SMA Tangsel (PDF Sumber Resmi)',
    category: 'Keanggotaan',
    description:
      'Dokumen sumber PDF resmi 15 halaman berisi 102 entri anggota MGMP Bahasa Indonesia SMA Kota Tangerang Selatan (Nama Anggota, Asal Sekolah, Jabatan).',
    storageUrl: '/assets/aistudio/Daftar_Anggota_MGMP_Bahasa_Indonesia_Tangsel_4_Kolom__1__40685003.pdf',
    fileType: 'PDF',
    fileSize: '15 Halaman',
    uploadedBy: 'Sumber Resmi MGMP',
  },
  {
    id: 'doc_pdf_draft_formulir',
    documentName: 'Draft Formulir Pemutakhiran Data dan Konfirmasi Keaktifan (PDF Sumber Resmi)',
    category: 'Formulir',
    description:
      'Dokumen sumber PDF resmi kop Pemerintah Provinsi Banten — Dinas Pendidikan dan Kebudayaan — MGMP Bahasa Indonesia SMA Kota Tangerang Selatan.',
    storageUrl: '/assets/aistudio/Draft_Formulir_4f707745.pdf',
    fileType: 'PDF',
    fileSize: '1 Halaman',
    uploadedBy: 'Sumber Resmi MGMP',
  },
  {
    id: 'doc_draft_formulir',
    documentName: 'Formulir Pemutakhiran Data dan Konfirmasi Keaktifan Anggota (DOCX)',
    category: 'Formulir',
    description:
      'Format dokumen Word siap edit untuk pemutakhiran data dan konfirmasi keaktifan anggota MGMP Bahasa Indonesia SMA Kota Tangerang Selatan.',
    storageUrl: '/api/official-documents/draft-formulir-docx',
    fileType: 'DOCX',
    fileSize: 'Dokumen Resmi',
    uploadedBy: 'Sekretariat MGMP',
  },
  {
    id: 'doc_template_roster_xlsx',
    documentName: 'Template Daftar Anggota MGMP (4 Kolom Standar XLSX)',
    category: 'Keanggotaan',
    description:
      'Template lembar kerja Excel dengan sheet Daftar Anggota dan kolom standar: No., Nama Anggota, Asal Sekolah, dan Jabatan.',
    storageUrl: '/api/official-documents/template-anggota-xlsx',
    fileType: 'XLSX',
    fileSize: 'Template Standar',
    uploadedBy: 'Sekretariat MGMP',
  },
];
