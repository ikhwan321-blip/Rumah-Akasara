import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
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
import { OFFICIAL_ORG_IDENTITY } from './officialSeedData';
import type { MemberPublic } from '../types/portal';

export interface ParsedExcelMemberRow {
  sourceNumber: number;
  sourceName: string;
  sourceSchool: string;
  sourcePosition: string;
  isEmailAsName: boolean;
  isSchoolMissing: boolean;
  potentialDuplicate: boolean;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function normalizeNameForDupCheck(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/,?\s*(s\.pd|m\.pd|m\.hum|s\.hum|s\.s|m\.si|drs|dra|hj|h)\.?/gi, '')
    .replace(/[^a-z0-9]/g, '');
}

export function slugifySchoolId(schoolName: string): string {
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

export function parseMembersExcelBuffer(buffer: ArrayBuffer): {
  sheetName: string;
  rows: ParsedExcelMemberRow[];
  stats: {
    totalRows: number;
    emailAsNameCount: number;
    missingSchoolCount: number;
    potentialDuplicateCount: number;
  };
} {
  const workbook = XLSX.read(buffer, { type: 'array' });
  const targetSheetName =
    workbook.SheetNames.find((s) => s.toLowerCase().includes('daftar anggota')) ||
    workbook.SheetNames[0];

  if (!targetSheetName) {
    throw new Error('Berkas Excel tidak memiliki sheet yang dapat dibaca.');
  }

  const sheet = workbook.Sheets[targetSheetName];
  const rawObjects = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, {
    defval: '',
    raw: false,
  });

  if (rawObjects.length === 0) {
    throw new Error(`Sheet "${targetSheetName}" tidak berisi baris data anggota.`);
  }

  const interim = rawObjects.map((row, index) => {
    const keys = Object.keys(row);
    const findCol = (candidates: string[], fallbackIndex: number) => {
      const matched = keys.find((k) =>
        candidates.some((c) => k.trim().toLowerCase() === c.toLowerCase())
      );
      if (matched) return String(row[matched] ?? '').trim();
      if (keys[fallbackIndex]) return String(row[keys[fallbackIndex]] ?? '').trim();
      return '';
    };

    const rawNo = findCol(['No.', 'No', 'Nomor'], 0);
    const parsedNo = Number.parseInt(rawNo, 10);
    const sourceNumber = Number.isFinite(parsedNo) ? parsedNo : index + 1;
    const sourceName = findCol(['Nama Anggota', 'Nama Lengkap', 'Nama'], 1) || `Entri #${sourceNumber}`;
    const sourceSchool = findCol(['Asal Sekolah', 'Sekolah'], 2) || '-';
    const sourcePosition = findCol(['Jabatan'], 3) || 'Anggota';

    const isEmailAsName = EMAIL_RE.test(sourceName.trim());
    const isSchoolMissing = sourceSchool.trim() === '-' || sourceSchool.trim() === '';

    return {
      sourceNumber,
      sourceName,
      sourceSchool,
      sourcePosition,
      isEmailAsName,
      isSchoolMissing,
      normKey: normalizeNameForDupCheck(sourceName),
    };
  });

  const freqMap = new Map<string, number>();
  for (const item of interim) {
    if (item.normKey && !item.isEmailAsName) {
      freqMap.set(item.normKey, (freqMap.get(item.normKey) ?? 0) + 1);
    }
  }

  const rows: ParsedExcelMemberRow[] = interim.map((item) => ({
    sourceNumber: item.sourceNumber,
    sourceName: item.sourceName,
    sourceSchool: item.sourceSchool,
    sourcePosition: item.sourcePosition,
    isEmailAsName: item.isEmailAsName,
    isSchoolMissing: item.isSchoolMissing,
    potentialDuplicate: !item.isEmailAsName && (freqMap.get(item.normKey) ?? 0) > 1,
  }));

  return {
    sheetName: targetSheetName,
    rows,
    stats: {
      totalRows: rows.length,
      emailAsNameCount: rows.filter((r) => r.isEmailAsName).length,
      missingSchoolCount: rows.filter((r) => r.isSchoolMissing).length,
      potentialDuplicateCount: rows.filter((r) => r.potentialDuplicate).length,
    },
  };
}

export function exportMembersToCsv(members: MemberPublic[], filename = 'direktori-anggota-rumah-aksara.csv'): void {
  const header = [
    'No.',
    'Nama Lengkap',
    'Asal Sekolah',
    'Jabatan Organisasi',
    'Bidang Kepengurusan',
    'Status Keanggotaan',
    'Status Kepegawaian',
    'Status Keaktifan',
    'Status Verifikasi',
  ];
  const lines = [
    header.join(','),
    ...members.map((m, idx) =>
      [
        idx + 1,
        m.fullName,
        m.isSchoolMissing ? 'Belum tersedia' : m.schoolName,
        m.positionName,
        m.divisionName || '-',
        m.organizationStatus || 'Anggota MGMP',
        m.employmentStatus || 'Belum tersedia',
        m.membershipStatus || 'Belum tersedia',
        m.verificationStatus,
      ]
        .map((v) => `"${String(v).replace(/"/g, '""')}"`)
        .join(',')
    ),
  ];

  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export interface ConfirmationFormExportInput {
  schoolName: string;
  formNumber: string;
  documentDate: string;
  chairName: string;
  chairNip: string;
  secretaryName: string;
  secretaryNip: string;
  secretariatAddress?: string;
  rows: Array<{
    no: number;
    fullName: string;
    employmentStatus: string;
    membershipStatus: string;
    phone: string;
  }>;
}

export function generateConfirmationPdfBlob(input: ConfirmationFormExportInput): Blob {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const centerX = pageWidth / 2;

  doc.setFont('times', 'bold');
  doc.setFontSize(11);
  doc.text(OFFICIAL_ORG_IDENTITY.provinceGov, centerX, 18, { align: 'center' });
  doc.text(OFFICIAL_ORG_IDENTITY.department, centerX, 23.5, { align: 'center' });
  doc.setFontSize(12);
  doc.text('MUSYAWARAH GURU MATA PELAJARAN (MGMP)', centerX, 29.5, { align: 'center' });
  doc.text('BAHASA INDONESIA SMA KOTA TANGERANG SELATAN', centerX, 35, { align: 'center' });

  doc.setFont('times', 'normal');
  doc.setFontSize(9.5);
  doc.text(
    `Sekretariat: ${input.secretariatAddress || OFFICIAL_ORG_IDENTITY.secretariatAddress}`,
    centerX,
    41,
    {
      align: 'center',
      maxWidth: 165,
    }
  );

  doc.setLineWidth(0.7);
  doc.line(18, 48, pageWidth - 18, 48);
  doc.setLineWidth(0.2);
  doc.line(18, 49.2, pageWidth - 18, 49.2);

  doc.setFont('times', 'bold');
  doc.setFontSize(11);
  doc.text(
    'FORMULIR PEMUTAKHIRAN DATA DAN KONFIRMASI KEAKTIFAN ANGGOTA',
    centerX,
    58,
    { align: 'center' }
  );

  doc.setFont('times', 'normal');
  doc.setFontSize(10);
  doc.text(`Nomor Dokumen : ${input.formNumber || '-'}`, 18, 66);
  doc.text(`Asal Sekolah   : ${input.schoolName}`, 18, 72);

  autoTable(doc, {
    startY: 78,
    margin: { left: 18, right: 18 },
    head: [['No.', 'Nama Lengkap Guru', 'Kepegawaian', 'Status Keaktifan', 'Nomor Telepon']],
    body: input.rows.map((r) => [
      String(r.no),
      r.fullName,
      r.employmentStatus || 'Belum tersedia',
      r.membershipStatus || 'Belum tersedia',
      r.phone || 'Kosong',
    ]),
    styles: {
      font: 'times',
      fontSize: 9.5,
      textColor: [23, 43, 70],
      cellPadding: 3,
      lineColor: [23, 43, 70],
      lineWidth: 0.2,
    },
    headStyles: {
      fillColor: [239, 233, 217],
      textColor: [23, 43, 70],
      fontStyle: 'bold',
      halign: 'center',
    },
    columnStyles: {
      0: { halign: 'center', cellWidth: 12 },
      2: { halign: 'center', cellWidth: 28 },
      3: { halign: 'center', cellWidth: 32 },
      4: { halign: 'center', cellWidth: 34 },
    },
  });

  const finalY = ((doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY ?? 140) + 14;
  const sigY = finalY > 235 ? (doc.addPage(), 25) : finalY;

  doc.setFont('times', 'normal');
  doc.setFontSize(10);
  doc.text(`Tangerang Selatan, ${input.documentDate}`, pageWidth - 18, sigY, { align: 'right' });

  doc.text('Mengetahui,', 22, sigY + 7);
  doc.text('Ketua MGMPS Bahasa Indonesia', 22, sigY + 12);
  doc.text('Sekretaris MGMP Bahasa Indonesia', pageWidth - 72, sigY + 12);

  doc.setFont('times', 'bold');
  doc.text(input.chairName.trim() || '…………………………………..', 22, sigY + 34);
  doc.text(input.secretaryName || OFFICIAL_ORG_IDENTITY.defaultSecretaryName, pageWidth - 72, sigY + 34);

  doc.setFont('times', 'normal');
  doc.setFontSize(9);
  doc.text(
    input.chairNip.trim() ? `NIP. ${input.chairNip.trim()}` : 'NIP',
    22,
    sigY + 39
  );
  doc.text(
    input.secretaryNip.trim() ? `NIP. ${input.secretaryNip.trim()}` : 'NIP',
    pageWidth - 72,
    sigY + 39
  );

  return doc.output('blob');
}

export async function generateConfirmationDocxBlob(
  input: ConfirmationFormExportInput
): Promise<Blob> {
  const borderStyle = {
    style: BorderStyle.SINGLE,
    size: 6,
    color: '172B46',
  };
  const borders = {
    top: borderStyle,
    bottom: borderStyle,
    left: borderStyle,
    right: borderStyle,
  };

  const doc = new Document({
    sections: [
      {
        children: [
          new Paragraph({
            alignment: AlignmentType.CENTER,
            children: [new TextRun({ text: OFFICIAL_ORG_IDENTITY.provinceGov, bold: true, size: 22 })],
          }),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            children: [new TextRun({ text: OFFICIAL_ORG_IDENTITY.department, bold: true, size: 22 })],
          }),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            children: [
              new TextRun({
                text: 'MUSYAWARAH GURU MATA PELAJARAN (MGMP)',
                bold: true,
                size: 24,
              }),
            ],
          }),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            children: [
              new TextRun({
                text: 'BAHASA INDONESIA SMA KOTA TANGERANG SELATAN',
                bold: true,
                size: 24,
              }),
            ],
          }),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { after: 180 },
            children: [
              new TextRun({
                text: `Sekretariat: ${input.secretariatAddress || OFFICIAL_ORG_IDENTITY.secretariatAddress}`,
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
            children: [
              new TextRun({ text: 'Nomor Dokumen: ', bold: true, size: 20 }),
              new TextRun({ text: input.formNumber || '-', size: 20 }),
            ],
          }),
          new Paragraph({
            spacing: { after: 160 },
            children: [
              new TextRun({ text: 'Asal Sekolah: ', bold: true, size: 20 }),
              new TextRun({ text: input.schoolName, bold: true, size: 20 }),
            ],
          }),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: [
              new TableRow({
                tableHeader: true,
                children: ['No.', 'Nama Lengkap Guru', 'Kepegawaian', 'Status Keaktifan', 'Nomor Telepon'].map(
                  (h) =>
                    new TableCell({
                      borders,
                      shading: { fill: 'EFE9D9' },
                      children: [
                        new Paragraph({
                          alignment: AlignmentType.CENTER,
                          children: [new TextRun({ text: h, bold: true, size: 20 })],
                        }),
                      ],
                    })
                ),
              }),
              ...input.rows.map(
                (row) =>
                  new TableRow({
                    children: [
                      String(row.no),
                      row.fullName,
                      row.employmentStatus || 'Belum tersedia',
                      row.membershipStatus || 'Belum tersedia',
                      row.phone || '',
                    ].map(
                      (cellVal, idx) =>
                        new TableCell({
                          borders,
                          children: [
                            new Paragraph({
                              alignment: idx === 0 ? AlignmentType.CENTER : AlignmentType.LEFT,
                              children: [new TextRun({ text: cellVal, size: 20 })],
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
            spacing: { before: 320, after: 60 },
            children: [new TextRun({ text: `Tangerang Selatan, ${input.documentDate}`, size: 20 })],
          }),
          new Paragraph({
            alignment: AlignmentType.RIGHT,
            spacing: { after: 560 },
            children: [
              new TextRun({
                text: `Ketua MGMPS: ${input.chairName.trim() || '…………………………………'}   |   Sekretaris MGMP:`,
                size: 20,
              }),
            ],
          }),
          new Paragraph({
            alignment: AlignmentType.RIGHT,
            children: [
              new TextRun({
                text: input.secretaryName || OFFICIAL_ORG_IDENTITY.defaultSecretaryName,
                bold: true,
                underline: {},
                size: 20,
              }),
            ],
          }),
          ...(input.secretaryNip.trim()
            ? [
                new Paragraph({
                  alignment: AlignmentType.RIGHT,
                  children: [new TextRun({ text: `NIP. ${input.secretaryNip.trim()}`, size: 18 })],
                }),
              ]
            : []),
        ],
      },
    ],
  });

  return Packer.toBlob(doc);
}

export interface AttendanceExportRow {
  activityTitle: string;
  activityDate: string;
  memberName: string;
  schoolName: string;
  status: string;
  submittedAtText: string;
  hasSignature: boolean;
  signatureDataUrl?: string;
}

export function exportAttendanceToExcel(
  rows: AttendanceExportRow[],
  filename = 'rekap-kehadiran-mgmp-tangsel.xlsx'
): void {
  const sheetData = [
    ['No.', 'Nama Kegiatan', 'Tanggal', 'Nama Guru', 'Asal Sekolah', 'Status Kehadiran', 'Waktu Pengiriman', 'Tanda Tangan Digital'],
    ...rows.map((r, i) => [
      i + 1,
      r.activityTitle,
      r.activityDate || '-',
      r.memberName,
      r.schoolName,
      r.status,
      r.submittedAtText,
      r.hasSignature ? 'Tersimpan' : 'Belum tersedia',
    ]),
  ];
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.aoa_to_sheet(sheetData);
  ws['!cols'] = [
    { wch: 6 },
    { wch: 30 },
    { wch: 16 },
    { wch: 28 },
    { wch: 36 },
    { wch: 16 },
    { wch: 22 },
    { wch: 18 },
  ];
  XLSX.utils.book_append_sheet(wb, ws, 'Rekap Kehadiran');
  XLSX.writeFile(wb, filename);
}

export function generateAttendanceRecapPdfBlob(
  rows: AttendanceExportRow[],
  filterLabel?: string,
  secretariatAddress?: string
): Blob {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const centerX = pageWidth / 2;

  doc.setFont('times', 'bold');
  doc.setFontSize(11);
  doc.text(OFFICIAL_ORG_IDENTITY.provinceGov, centerX, 14, { align: 'center' });
  doc.text(OFFICIAL_ORG_IDENTITY.department, centerX, 19, { align: 'center' });
  doc.setFontSize(12);
  doc.text(OFFICIAL_ORG_IDENTITY.organizationFull, centerX, 24.5, { align: 'center' });

  doc.setFont('times', 'normal');
  doc.setFontSize(9);
  doc.text(
    `Sekretariat: ${secretariatAddress || OFFICIAL_ORG_IDENTITY.secretariatAddress}`,
    centerX,
    29.5,
    { align: 'center' }
  );

  doc.setLineWidth(0.6);
  doc.line(15, 33, pageWidth - 15, 33);

  doc.setFont('times', 'bold');
  doc.setFontSize(11);
  doc.text('REKAPITULASI KEHADIRAN DIGITAL ANGGOTA', centerX, 40, { align: 'center' });

  if (filterLabel) {
    doc.setFont('times', 'normal');
    doc.setFontSize(9);
    doc.text(filterLabel, 15, 46);
  }

  autoTable(doc, {
    startY: filterLabel ? 49 : 44,
    margin: { left: 15, right: 15 },
    head: [['No.', 'Kegiatan', 'Tanggal', 'Nama Guru', 'Asal Sekolah', 'Status', 'Waktu Kirim', 'Tanda Tangan']],
    body: rows.map((r, i) => [
      String(i + 1),
      r.activityTitle,
      r.activityDate || '-',
      r.memberName,
      r.schoolName,
      r.status,
      r.submittedAtText,
      '',
    ]),
    styles: {
      font: 'times',
      fontSize: 8.5,
      textColor: [23, 43, 70],
      cellPadding: 2.5,
      lineColor: [23, 43, 70],
      lineWidth: 0.2,
      minCellHeight: 11,
      valign: 'middle',
    },
    headStyles: {
      fillColor: [239, 233, 217],
      textColor: [23, 43, 70],
      fontStyle: 'bold',
      halign: 'center',
    },
    columnStyles: {
      0: { halign: 'center', cellWidth: 10 },
      7: { halign: 'center', cellWidth: 28 },
    },
    didDrawCell: (data) => {
      if (data.section === 'body' && data.column.index === 7) {
        const row = rows[data.row.index];
        if (row?.signatureDataUrl) {
          try {
            doc.addImage(
              row.signatureDataUrl,
              'PNG',
              data.cell.x + 2,
              data.cell.y + 1,
              Math.min(24, data.cell.width - 4),
              Math.min(9, data.cell.height - 2)
            );
          } catch {
            // fallback text ignored if malformed
          }
        }
      }
    },
  });

  return doc.output('blob');
}

export async function generateDraftFormulirDocxBlob(
  secretariatAddress?: string
): Promise<Blob> {
  const rowsData = [
    ['1', 'Nurul Assokhowati, M.Pd.', 'PPPK', 'AKTIF', 'Kosong'],
    ['2', 'Mardian Dinata, S.Pd.', 'PPPK', 'AKTIF', 'Kosong'],
    ['3', 'Ermawangsa Agustina, S.Pd.', 'PPPK', 'AKTIF', 'Kosong'],
    ['4', 'Himmatul Mukaromah, S.Pd.', 'PPPK', 'AKTIF', 'Kosong'],
  ];

  const tableHeader = [
    'No.',
    'Nama Lengkap Guru',
    'Kepegawaian',
    'Status Keaktifan',
    'Nomor Telepon',
  ];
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
            children: [
              new TextRun({ text: OFFICIAL_ORG_IDENTITY.provinceGov, bold: true, size: 24 }),
            ],
          }),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            children: [
              new TextRun({ text: OFFICIAL_ORG_IDENTITY.department, bold: true, size: 24 }),
            ],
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
                text: `Sekretariat: ${secretariatAddress || OFFICIAL_ORG_IDENTITY.secretariatAddress}`,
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
            children: [
              new TextRun({
                text: `Tangerang Selatan, ${OFFICIAL_ORG_IDENTITY.defaultDocumentDate}`,
                size: 20,
              }),
            ],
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
                text: OFFICIAL_ORG_IDENTITY.defaultSecretaryName,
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

  return Packer.toBlob(doc);
}

export function generateTemplateAnggotaXlsxBlob(): Blob {
  const data = [
    ['No.', 'Nama Anggota', 'Asal Sekolah', 'Jabatan'],
    [
      1,
      'Arie Yunitarie, M.Pd.',
      'SMAN 6 KOTA TANGERANG SELATAN (Prov. Banten, Kota Tangerang Selatan, Pamulang Barat)',
      'Ketua',
    ],
    [
      2,
      'Nurhadi Muhammad, M.Pd.',
      'SMAN 10 KOTA TANGERANG SELATAN (Prov. Banten, Kota Tangerang Selatan, Sawah Baru)',
      'Sekretaris',
    ],
    [
      3,
      'Nurul Assokhowati, M.Pd.',
      'SMAN 1 KOTA TANGERANG SELATAN (Prov. Banten, Kota Tangerang Selatan, Ciputat)',
      'Bendahara',
    ],
    [
      4,
      'Anni Mulyati, S.Pd.',
      'SMAN 4 KOTA TANGERANG SELATAN (Prov. Banten, Kota Tangerang Selatan, Ciputat)',
      'Koordinator Bidang Kurikulum dan Pengembangan Pembelajaran',
    ],
    [
      5,
      'Khairul Amal, M.Pd.',
      'SMAN 8 KOTA TANGERANG SELATAN (Prov. Banten, Kota Tangerang Selatan, Cireundeu)',
      'Koordinator Bidang Pengembangan Profesionalisme Guru',
    ],
  ];

  const workbook = XLSX.utils.book_new();
  const worksheet = XLSX.utils.aoa_to_sheet(data);
  worksheet['!cols'] = [{ wch: 6 }, { wch: 32 }, { wch: 48 }, { wch: 32 }];
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Daftar Anggota');

  const out = XLSX.write(workbook, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer;
  return new Blob([out], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
}

function triggerClientBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function isClientGeneratedDocUrl(storageUrl: string): boolean {
  return (
    storageUrl === '/api/official-documents/draft-formulir-docx' ||
    storageUrl === '/api/official-documents/template-anggota-xlsx'
  );
}

export async function downloadClientGeneratedDocument(
  storageUrl: string,
  secretariatAddress?: string
): Promise<boolean> {
  if (storageUrl === '/api/official-documents/draft-formulir-docx') {
    const blob = await generateDraftFormulirDocxBlob(secretariatAddress);
    triggerClientBlobDownload(blob, 'Draft_Formulir_MGMP_Tangsel.docx');
    return true;
  }
  if (storageUrl === '/api/official-documents/template-anggota-xlsx') {
    const blob = generateTemplateAnggotaXlsxBlob();
    triggerClientBlobDownload(blob, 'Template_Daftar_Anggota_MGMP_4_Kolom.xlsx');
    return true;
  }
  return false;
}
