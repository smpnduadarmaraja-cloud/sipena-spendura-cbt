import { Document, Packer, Paragraph, Table, TableCell, TableRow, TextRun, WidthType } from 'docx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';

export interface ReportTableExportConfig {
  fileNameBase: string;
  title: string;
  subtitle?: string;
  columns: string[];
  rows: (string | number)[][];
  footerNotes?: string[];
  principalName?: string;
  principalNip?: string;
}

const SCHOOL_LOGO_URL = '/assets/aistudio/SPENDURA_3D_a89b2c2f.png';
const SCHOOL_HEADER = 'PEMERINTAH KABUPATEN SUMEDANG · DINAS PENDIDIKAN';
const SCHOOL_NAME = 'SMP NEGERI 2 DARMARAJA';
const SCHOOL_ADDRESS =
  'Jalan Pataruman, Desa Neglasari, Kecamatan Darmaraja, Kabupaten Sumedang, Provinsi Jawa Barat';

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

async function loadLogoDataUrl(): Promise<string | null> {
  try {
    const resp = await fetch(SCHOOL_LOGO_URL);
    if (!resp.ok) return null;
    const blob = await resp.blob();
    return await new Promise<string | null>((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(typeof reader.result === 'string' ? reader.result : null);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

export function exportReportToXlsx(config: ReportTableExportConfig) {
  const aoa: (string | number)[][] = [
    [SCHOOL_HEADER],
    [SCHOOL_NAME],
    [SCHOOL_ADDRESS],
    [],
    [config.title],
    ...(config.subtitle ? [[config.subtitle]] : []),
    [],
    config.columns,
    ...config.rows,
  ];
  const ws = XLSX.utils.aoa_to_sheet(aoa);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Laporan');
  XLSX.writeFile(wb, `${config.fileNameBase}.xlsx`);
}

export async function exportReportToPdf(
  config: ReportTableExportConfig,
  options?: { autoPrint?: boolean }
) {
  const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const logoDataUrl = await loadLogoDataUrl();
  if (logoDataUrl) {
    try {
      pdf.addImage(logoDataUrl, 'PNG', 14, 9, 17, 19);
    } catch {
      // Non-fatal if image fails to decode
    }
  }

  const centerX = logoDataUrl ? 113 : 105;
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(10);
  pdf.text(SCHOOL_HEADER, centerX, 14, { align: 'center' });
  pdf.setFontSize(14);
  pdf.text(SCHOOL_NAME, centerX, 20, { align: 'center' });
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(8.2);
  pdf.text(SCHOOL_ADDRESS, centerX, 25, { align: 'center' });
  pdf.setLineWidth(0.7);
  pdf.line(14, 30, 196, 30);
  pdf.setLineWidth(0.2);
  pdf.line(14, 31, 196, 31);

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(11.5);
  pdf.text(config.title, 14, 38);
  if (config.subtitle) {
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(9.5);
    pdf.text(config.subtitle, 14, 44);
  }

  autoTable(pdf, {
    startY: config.subtitle ? 49 : 44,
    head: [config.columns],
    body: config.rows.map((r) => r.map((c) => String(c))),
    theme: 'grid',
    headStyles: { fillColor: [11, 31, 58], textColor: 255, fontSize: 9 },
    styles: { fontSize: 8.5, cellPadding: 2.5 },
  });

  const finalY = (pdf as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY || 120;
  let y = finalY + 10;
  if (config.footerNotes && config.footerNotes.length > 0) {
    pdf.setFontSize(9);
    for (const line of config.footerNotes) {
      pdf.text(line, 14, y);
      y += 5;
    }
  }

  // Signature area (uses official school profile if set by Admin, otherwise dotted blanks)
  const sigName = config.principalName?.trim()
    ? config.principalName.trim()
    : '( ........................................ )';
  const sigNip = config.principalNip?.trim()
    ? `NIP. ${config.principalNip.trim()}`
    : 'NIP. .....................................';

  if (y < 252) {
    pdf.setFontSize(9);
    pdf.text('Darmaraja, ............................ 20....', 132, y + 6);
    pdf.text('Mengetahui / Pengawas Asesmen,', 132, y + 12);
    pdf.text(sigName, 132, y + 30);
    pdf.text(sigNip, 132, y + 35);
  }

  if (options?.autoPrint) {
    pdf.autoPrint();
  }
  pdf.save(`${config.fileNameBase}.pdf`);
}

export async function exportReportToDocx(config: ReportTableExportConfig) {
  const headerRow = new TableRow({
    children: config.columns.map(
      (col) =>
        new TableCell({
          children: [new Paragraph({ children: [new TextRun({ text: col, bold: true, size: 18 })] })],
        })
    ),
  });

  const dataRows = config.rows.map(
    (row) =>
      new TableRow({
        children: row.map(
          (cell) =>
            new TableCell({
              children: [new Paragraph({ children: [new TextRun({ text: String(cell), size: 18 })] })],
            })
        ),
      })
  );

  const sigName = config.principalName?.trim()
    ? config.principalName.trim()
    : '( ........................................ )';
  const sigNip = config.principalNip?.trim()
    ? `NIP. ${config.principalNip.trim()}`
    : 'NIP. .....................................';

  const doc = new Document({
    sections: [
      {
        children: [
          new Paragraph({ children: [new TextRun({ text: SCHOOL_HEADER, bold: true, size: 20 })] }),
          new Paragraph({ children: [new TextRun({ text: SCHOOL_NAME, bold: true, size: 28 })] }),
          new Paragraph({ children: [new TextRun({ text: SCHOOL_ADDRESS, size: 18 })] }),
          new Paragraph({ text: '' }),
          new Paragraph({ children: [new TextRun({ text: config.title, bold: true, size: 24 })] }),
          ...(config.subtitle
            ? [new Paragraph({ children: [new TextRun({ text: config.subtitle, size: 20 })] })]
            : []),
          new Paragraph({ text: '' }),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: [headerRow, ...dataRows],
          }),
          new Paragraph({ text: '' }),
          ...(config.footerNotes || []).map(
            (line) => new Paragraph({ children: [new TextRun({ text: line, size: 18 })] })
          ),
          new Paragraph({ text: '' }),
          new Paragraph({
            children: [new TextRun({ text: 'Darmaraja, ............................ 20....', size: 18 })],
          }),
          new Paragraph({
            children: [new TextRun({ text: `${sigName}   ${sigNip}`, size: 18 })],
          }),
        ],
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${config.fileNameBase}.docx`;
  a.click();
  URL.revokeObjectURL(url);
}

export interface DirectPrintResult {
  triggered: boolean;
  possiblyBlockedByEmbed: boolean;
}

export async function printReportDirect(config: ReportTableExportConfig): Promise<DirectPrintResult> {
  const logoDataUrl = (await loadLogoDataUrl()) || SCHOOL_LOGO_URL;
  const sigName = config.principalName?.trim()
    ? escapeHtml(config.principalName.trim())
    : '( ........................................ )';
  const sigNip = config.principalNip?.trim()
    ? `NIP. ${escapeHtml(config.principalNip.trim())}`
    : 'NIP. .....................................';

  const headHtml = config.columns.map((c) => `<th>${escapeHtml(c)}</th>`).join('');
  const bodyHtml =
    config.rows.length === 0
      ? `<tr><td colspan="${config.columns.length}" style="text-align:center;color:#64748b;padding:24px;">Belum ada data yang tersedia untuk jenis laporan ini.</td></tr>`
      : config.rows
          .map(
            (row) =>
              `<tr>${row.map((cell) => `<td>${escapeHtml(String(cell))}</td>`).join('')}</tr>`
          )
          .join('');

  const html = `<!doctype html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(config.title)} — ${SCHOOL_NAME}</title>
  <style>
    @page { size: A4 portrait; margin: 14mm; }
    * { box-sizing: border-box; }
    body {
      font-family: Arial, Helvetica, sans-serif;
      color: #0B1F3A;
      background: #FFFFFF;
      margin: 0;
      padding: 0;
      font-size: 11px;
      line-height: 1.45;
    }
    .kop {
      display: flex;
      align-items: center;
      gap: 14px;
      border-bottom: 3px double #0B1F3A;
      padding-bottom: 10px;
      margin-bottom: 16px;
    }
    .kop img {
      width: 62px;
      height: 68px;
      object-fit: contain;
      flex-shrink: 0;
    }
    .kop-text {
      flex: 1;
      text-align: center;
      padding-right: 62px;
    }
    .kop-sub { font-size: 11px; font-weight: 700; letter-spacing: 0.4px; color: #334155; }
    .kop-title { font-size: 18px; font-weight: 800; margin: 2px 0; color: #0B1F3A; }
    .kop-addr { font-size: 10px; color: #475569; }
    .report-title { font-size: 13px; font-weight: 700; margin: 0 0 3px 0; }
    .report-subtitle { font-size: 11px; color: #475569; margin: 0 0 12px 0; }
    table {
      width: 100%;
      border-collapse: collapse;
      margin-top: 6px;
    }
    thead { display: table-header-group; }
    tr { break-inside: avoid; }
    th, td {
      border: 1px solid #CBD5E1;
      padding: 6px 8px;
      text-align: left;
      font-size: 10.5px;
    }
    th {
      background: #F1F5F9;
      color: #0B1F3A;
      font-weight: 700;
    }
    .sig-wrap {
      margin-top: 28px;
      display: flex;
      justify-content: flex-end;
      break-inside: avoid;
    }
    .sig-box {
      width: 240px;
      font-size: 11px;
    }
    .sig-space { height: 52px; }
  </style>
</head>
<body>
  <div class="kop">
    <img id="school-logo" src="${logoDataUrl}" alt="Logo SMP Negeri 2 Darmaraja" />
    <div class="kop-text">
      <div class="kop-sub">${SCHOOL_HEADER}</div>
      <div class="kop-title">${SCHOOL_NAME}</div>
      <div class="kop-addr">${SCHOOL_ADDRESS}</div>
    </div>
  </div>
  <h2 class="report-title">${escapeHtml(config.title)}</h2>
  ${config.subtitle ? `<p class="report-subtitle">${escapeHtml(config.subtitle)}</p>` : ''}
  <table>
    <thead><tr>${headHtml}</tr></thead>
    <tbody>${bodyHtml}</tbody>
  </table>
  <div class="sig-wrap">
    <div class="sig-box">
      <div>Darmaraja, ............................ 20....</div>
      <div>Mengetahui / Pengawas Asesmen,</div>
      <div class="sig-space"></div>
      <div style="font-weight:700;">${sigName}</div>
      <div>${sigNip}</div>
    </div>
  </div>
</body>
</html>`;

  const oldFrame = document.getElementById('sipena-print-frame');
  if (oldFrame) oldFrame.remove();

  const iframe = document.createElement('iframe');
  iframe.id = 'sipena-print-frame';
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  iframe.setAttribute('aria-hidden', 'true');
  document.body.appendChild(iframe);

  const iframeDoc = iframe.contentDocument || iframe.contentWindow?.document;
  const iframeWin = iframe.contentWindow;
  if (!iframeDoc || !iframeWin) {
    window.print();
    return { triggered: true, possiblyBlockedByEmbed: false };
  }

  iframeDoc.open();
  iframeDoc.write(html);
  iframeDoc.close();

  // Wait for logo image to finish loading before triggering print
  await new Promise<void>((resolve) => {
    const img = iframeDoc.getElementById('school-logo') as HTMLImageElement | null;
    if (!img || img.complete) {
      setTimeout(resolve, 60);
      return;
    }
    const timer = setTimeout(resolve, 1200);
    img.onload = () => {
      clearTimeout(timer);
      resolve();
    };
    img.onerror = () => {
      clearTimeout(timer);
      resolve();
    };
  });

  let afterPrintFired = false;
  iframeWin.addEventListener('afterprint', () => {
    afterPrintFired = true;
    setTimeout(() => iframe.remove(), 300);
  });

  const t0 = performance.now();
  try {
    iframeWin.focus();
    iframeWin.print();
  } catch {
    try {
      window.print();
    } catch {
      iframe.remove();
      return { triggered: false, possiblyBlockedByEmbed: true };
    }
  }
  const elapsed = performance.now() - t0;

  const isInsideIframe = typeof window !== 'undefined' && window.self !== window.top;
  const possiblyBlockedByEmbed = isInsideIframe && !afterPrintFired && elapsed < 70;

  setTimeout(() => {
    if (document.body.contains(iframe) && !afterPrintFired) {
      iframe.remove();
    }
  }, 60_000);

  return { triggered: true, possiblyBlockedByEmbed };
}
