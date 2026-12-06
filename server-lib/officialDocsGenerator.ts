import * as XLSX from 'xlsx';
import {
  AlignmentType,
  BorderStyle,
  Document,
  Packer,
  Paragraph,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from 'docx';

export const OFFICIAL_SECRETARIAT_ADDRESS =
  'Komplek Pamulang Permai I, Jl. Pamulang Permai Barat 1, Kelurahan Pamulang Barat, Kecamatan Pamulang, Kota Tangerang Selatan, Banten 15417.';

export const OFFICIAL_SECRETARIAT_MAPS_URL = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
  OFFICIAL_SECRETARIAT_ADDRESS.replace(/\.$/, '')
)}`;

export async function buildDraftFormulirDocxBuffer(): Promise<Buffer> {
  const rowsData = [
    ['1', 'Nurul Assokhowati, M.Pd.', 'PPPK', 'AKTIF', 'Kosong'],
    ['2', 'Mardian Dinata, S.Pd.', 'PPPK', 'AKTIF', 'Kosong'],
    ['3', 'Ermawangsa Agustina, S.Pd.', 'PPPK', 'AKTIF', 'Kosong'],
    ['4', 'Himmatul Mukaromah, S.Pd.', 'PPPK', 'AKTIF', 'Kosong'],
  ];

  const tableHeader = ['No.', 'Nama Lengkap Guru', 'Kepegawaian', 'Status Keaktifan', 'Nomor Telepon'];
  const borderStyle = {
    style: BorderStyle.SINGLE,
    size: 6,
    color: '172B46',
  };
  const cellBorders = {
    top: borderStyle,
    bottom: borderStyle,
    left: borderStyle,
    right: borderStyle,
  };

  const doc = new Document({
    sections: [
      {
        properties: {},
        children: [
          new Paragraph({
            alignment: AlignmentType.CENTER,
            children: [new TextRun({ text: 'PEMERINTAH PROVINSI BANTEN', bold: true, size: 24 })],
          }),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            children: [new TextRun({ text: 'DINAS PENDIDIKAN DAN KEBUDAYAAN', bold: true, size: 24 })],
          }),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            children: [
              new TextRun({
                text: 'MUSYAWARAH GURU MATA PELAJARAN (MGMP)',
                bold: true,
                size: 26,
              }),
            ],
          }),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            children: [
              new TextRun({
                text: 'BAHASA INDONESIA SMA KOTA TANGERANG SELATAN',
                bold: true,
                size: 26,
              }),
            ],
          }),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { after: 200 },
            children: [
              new TextRun({
                text: `Sekretariat: ${OFFICIAL_SECRETARIAT_ADDRESS}`,
                size: 18,
              }),
            ],
          }),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { before: 120, after: 120 },
            children: [
              new TextRun({
                text: 'FORMULIR PEMUTAKHIRAN DATA DAN KONFIRMASI KEAKTIFAN ANGGOTA',
                bold: true,
                underline: {},
                size: 22,
              }),
            ],
          }),
          new Paragraph({
            spacing: { after: 160 },
            children: [
              new TextRun({ text: 'Asal Sekolah: ', bold: true, size: 20 }),
              new TextRun({ text: 'SMAN 1 TANGERANG SELATAN', bold: true, size: 20 }),
            ],
          }),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: [
              new TableRow({
                tableHeader: true,
                children: tableHeader.map(
                  (headerText) =>
                    new TableCell({
                      borders: cellBorders,
                      shading: { fill: 'EFE9D9' },
                      children: [
                        new Paragraph({
                          alignment: AlignmentType.CENTER,
                          children: [new TextRun({ text: headerText, bold: true, size: 20 })],
                        }),
                      ],
                    })
                ),
              }),
              ...rowsData.map(
                (row) =>
                  new TableRow({
                    children: row.map(
                      (cellText, idx) =>
                        new TableCell({
                          borders: cellBorders,
                          children: [
                            new Paragraph({
                              alignment: idx === 0 ? AlignmentType.CENTER : AlignmentType.LEFT,
                              children: [new TextRun({ text: cellText, size: 20 })],
                            }),
                          ],
                        })
                    ),
                  })
              ),
            ],
          }),
          new Paragraph({
            alignment: AlignmentType.RIGHT,
            spacing: { before: 400, after: 80 },
            children: [new TextRun({ text: 'Tangerang Selatan, 04 Desember 2026', size: 20 })],
          }),
          new Paragraph({
            alignment: AlignmentType.RIGHT,
            spacing: { after: 600 },
            children: [new TextRun({ text: 'Sekretaris MGMP Bahasa Indonesia SMA Tangsel,', size: 20 })],
          }),
          new Paragraph({
            alignment: AlignmentType.RIGHT,
            children: [
              new TextRun({
                text: 'Nurhadi Muhammad, M.Pd.',
                bold: true,
                underline: {},
                size: 20,
              }),
            ],
          }),
        ],
      },
    ],
  });

  return Packer.toBuffer(doc);
}

export function buildTemplateAnggotaXlsxBuffer(): Buffer {
  const data = [
    ['No.', 'Nama Anggota', 'Asal Sekolah', 'Jabatan'],
    [1, 'Arie Yunitarie, M.Pd.', 'SMAN 6 KOTA TANGERANG SELATAN (Prov. Banten, Kota Tangerang Selatan, Pamulang Barat)', 'Ketua'],
    [2, 'Nurhadi Muhammad, M.Pd.', 'SMAN 10 KOTA TANGERANG SELATAN (Prov. Banten, Kota Tangerang Selatan, Sawah Baru)', 'Sekretaris'],
    [3, 'Nurul Assokhowati, M.Pd.', 'SMAN 1 KOTA TANGERANG SELATAN (Prov. Banten, Kota Tangerang Selatan, Ciputat)', 'Bendahara'],
    [4, 'Anni Mulyati, S.Pd.', 'SMAN 4 KOTA TANGERANG SELATAN (Prov. Banten, Kota Tangerang Selatan, Ciputat)', 'Koordinator Bidang Kurikulum dan Pengembangan Pembelajaran'],
    [5, 'Khairul Amal, M.Pd.', 'SMAN 8 KOTA TANGERANG SELATAN (Prov. Banten, Kota Tangerang Selatan, Cireundeu)', 'Koordinator Bidang Pengembangan Profesionalisme Guru'],
  ];

  const workbook = XLSX.utils.book_new();
  const worksheet = XLSX.utils.aoa_to_sheet(data);
  worksheet['!cols'] = [{ wch: 6 }, { wch: 32 }, { wch: 32 }, { wch: 16 }];
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Daftar Anggota');

  return XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' }) as Buffer;
}
