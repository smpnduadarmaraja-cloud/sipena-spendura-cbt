import jsPDF from 'jspdf';
import { Student } from '../types/sipena';

export interface ParticipantCardOptions {
  examTitle: string;
  academicYear: string;
  semester: string;
  roomName: string;
  sessionLabel: string;
  issueDate: string;
  principalName?: string;
  principalNip?: string;
  principalSignatureUrl?: string;
  schoolStampUrl?: string;
}

const SCHOOL_LOGO_URL = '/assets/aistudio/SPENDURA_3D_a89b2c2f.png';

function detectJsPdfImageFormat(dataUrl: string): 'PNG' | 'JPEG' | 'WEBP' {
  if (dataUrl.startsWith('data:image/png')) return 'PNG';
  if (dataUrl.startsWith('data:image/webp')) return 'WEBP';
  return 'JPEG';
}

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

export async function exportParticipantCardsToPdf(
  students: Student[],
  opts: ParticipantCardOptions,
  autoPrint = false
) {
  const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const logoDataUrl = await loadLogoDataUrl();

  const cardsPerPage = 6; // 2 columns x 3 rows on A4
  const marginX = 10;
  const marginY = 10;
  const colGap = 6;
  const rowGap = 6;
  const cardW = (210 - marginX * 2 - colGap) / 2; // 92mm
  const cardH = (297 - marginY * 2 - rowGap * 2) / 3; // 88.3mm

  const sigName = opts.principalName?.trim()
    ? opts.principalName.trim()
    : '( ............................... )';
  const sigNip = opts.principalNip?.trim()
    ? `NIP. ${opts.principalNip.trim()}`
    : 'NIP. ............................';

  students.forEach((student, idx) => {
    if (idx > 0 && idx % cardsPerPage === 0) {
      pdf.addPage();
    }
    const posInPage = idx % cardsPerPage;
    const col = posInPage % 2;
    const row = Math.floor(posInPage / 2);
    const x = marginX + col * (cardW + colGap);
    const y = marginY + row * (cardH + rowGap);

    // Outer dashed cut border + inner dark frame
    pdf.setDrawColor(148, 163, 184);
    pdf.setLineWidth(0.3);
    pdf.rect(x, y, cardW, cardH);

    // Header navy bar
    pdf.setFillColor(11, 31, 58);
    pdf.rect(x + 1.5, y + 1.5, cardW - 3, 15, 'F');

    if (logoDataUrl) {
      try {
        pdf.addImage(logoDataUrl, 'PNG', x + 3, y + 2.5, 11, 12.5);
      } catch {
        // Ignore decode failure
      }
    }

    pdf.setTextColor(229, 193, 88);
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(7.2);
    pdf.text('KARTU PESERTA ASESMEN BERBASIS KOMPUTER', x + 16, y + 6.2);

    pdf.setTextColor(255, 255, 255);
    pdf.setFontSize(9.2);
    pdf.text('SMP NEGERI 2 DARMARAJA', x + 16, y + 10.6);

    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(6.6);
    pdf.text(
      `${opts.examTitle.slice(0, 42)} · TA ${opts.academicYear} (${opts.semester})`,
      x + 16,
      y + 14.3
    );

    // Body details
    pdf.setTextColor(11, 31, 58);
    const leftX = x + 3.5;
    let curY = y + 22;

    const fields: Array<[string, string, boolean?]> = [
      ['No. Peserta', student.participantNumber, true],
      ['Nama', student.fullName.slice(0, 30), true],
      ['Kelas', student.className, false],
      ['NISN / NIS', [student.nisn, student.nis].filter(Boolean).join(' / ') || '-', false],
      ['Ruang / Sesi', `${opts.roomName} · ${opts.sessionLabel}`.slice(0, 32), false],
    ];

    fields.forEach(([label, val, boldVal]) => {
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(7.4);
      pdf.text(label, leftX, curY);
      pdf.text(':', leftX + 19, curY);
      pdf.setFont('helvetica', boldVal ? 'bold' : 'normal');
      pdf.text(val || '-', leftX + 21, curY);
      curY += 5.4;
    });

    // Note box
    pdf.setFillColor(246, 248, 252);
    pdf.setDrawColor(203, 213, 225);
    pdf.rect(leftX, y + 48.5, cardW - 7, 10, 'FD');
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(6.4);
    pdf.setTextColor(71, 85, 105);
    pdf.text('Gunakan No. Peserta untuk masuk portal CBT LAN sekolah.', leftX + 2, y + 52.3);
    pdf.text('Token ujian diumumkan pengawas saat sesi dimulai.', leftX + 2, y + 56.2);

    // 3x4 Photo Frame on bottom-left
    pdf.setDrawColor(148, 163, 184);
    if (student.photoDataUrl) {
      try {
        pdf.addImage(
          student.photoDataUrl,
          detectJsPdfImageFormat(student.photoDataUrl),
          leftX + 0.3,
          y + 61.3,
          17.4,
          22.4
        );
      } catch {
        pdf.setFontSize(6.2);
        pdf.text('Pas Foto', leftX + 4.3, y + 71.5);
        pdf.text('3 x 4', leftX + 6.2, y + 75);
      }
    } else {
      pdf.setFontSize(6.2);
      pdf.text('Pas Foto', leftX + 4.3, y + 71.5);
      pdf.text('3 x 4', leftX + 6.2, y + 75);
    }
    pdf.rect(leftX, y + 61, 18, 23);

    // Signature block on bottom-right (stamp + signature overlay)
    pdf.setTextColor(11, 31, 58);
    pdf.setFontSize(6.8);
    const sigX = x + 42;
    pdf.text(opts.issueDate || 'Darmaraja, ..................', sigX, y + 63);
    pdf.text('Panitia / Kepala Sekolah,', sigX, y + 66.8);

    if (opts.principalSignatureUrl) {
      try {
        pdf.addImage(
          opts.principalSignatureUrl,
          detectJsPdfImageFormat(opts.principalSignatureUrl),
          sigX + 3,
          y + 67.2,
          24,
          11
        );
      } catch {
        // Ignore invalid signature image
      }
    }

    if (opts.schoolStampUrl) {
      try {
        pdf.addImage(
          opts.schoolStampUrl,
          detectJsPdfImageFormat(opts.schoolStampUrl),
          sigX - 7,
          y + 64.5,
          18,
          18
        );
      } catch {
        // Ignore invalid stamp image
      }
    }

    pdf.setFont('helvetica', 'bold');
    pdf.text(sigName.slice(0, 28), sigX, y + 79.5);
    pdf.setFont('helvetica', 'normal');
    pdf.text(sigNip.slice(0, 28), sigX, y + 83.2);
  });

  if (autoPrint) {
    pdf.autoPrint();
  }
  const suffix = students.length === 1 ? students[0].participantNumber : 'semua';
  pdf.save(`kartu-peserta-sipena-${suffix}.pdf`);
}

export async function printParticipantCardsDirect(
  students: Student[],
  opts: ParticipantCardOptions
): Promise<{ triggered: boolean; possiblyBlockedByEmbed: boolean }> {
  const logoDataUrl = (await loadLogoDataUrl()) || SCHOOL_LOGO_URL;
  const sigName = opts.principalName?.trim()
    ? escapeHtml(opts.principalName.trim())
    : '( ........................................ )';
  const sigNip = opts.principalNip?.trim()
    ? `NIP. ${escapeHtml(opts.principalNip.trim())}`
    : 'NIP. .....................................';

  const cardsHtml = students
    .map((s) => {
      const photoInner = s.photoDataUrl
        ? `<img class="photo-img" src="${s.photoDataUrl}" alt="Foto ${escapeHtml(s.fullName)}" />`
        : 'Pas Foto<br/>3 x 4';
      const sigImg = opts.principalSignatureUrl
        ? `<img class="sig-img" src="${opts.principalSignatureUrl}" alt="Tanda Tangan" />`
        : '';
      const stampImg = opts.schoolStampUrl
        ? `<img class="stamp-img" src="${opts.schoolStampUrl}" alt="Cap Sekolah" />`
        : '';

      return `
      <div class="card">
        <div class="card-head">
          <img class="logo" src="${logoDataUrl}" alt="Logo" />
          <div class="head-text">
            <div class="kicker">KARTU PESERTA ASESMEN BERBASIS KOMPUTER</div>
            <div class="school">SMP NEGERI 2 DARMARAJA</div>
            <div class="exam">${escapeHtml(opts.examTitle)} · TA ${escapeHtml(opts.academicYear)} (${escapeHtml(opts.semester)})</div>
          </div>
        </div>
        <div class="card-body">
          <table class="meta">
            <tr><td class="lbl">No. Peserta</td><td class="sep">:</td><td class="val mono">${escapeHtml(s.participantNumber)}</td></tr>
            <tr><td class="lbl">Nama</td><td class="sep">:</td><td class="val bold">${escapeHtml(s.fullName)}</td></tr>
            <tr><td class="lbl">Kelas</td><td class="sep">:</td><td class="val">${escapeHtml(s.className)}</td></tr>
            <tr><td class="lbl">NISN / NIS</td><td class="sep">:</td><td class="val mono">${escapeHtml([s.nisn, s.nis].filter(Boolean).join(' / ') || '-')}</td></tr>
            <tr><td class="lbl">Ruang / Sesi</td><td class="sep">:</td><td class="val">${escapeHtml(opts.roomName)} · ${escapeHtml(opts.sessionLabel)}</td></tr>
          </table>
          <div class="note">
            Gunakan Nomor Peserta di atas untuk masuk ke portal CBT LAN. Token ujian diberikan oleh pengawas ruang saat ujian dimulai.
          </div>
          <div class="foot">
            <div class="photo">${photoInner}</div>
            <div class="sig">
              ${stampImg}
              <div>${escapeHtml(opts.issueDate)}</div>
              <div>Panitia / Kepala Sekolah,</div>
              <div class="sig-space">${sigImg}</div>
              <div class="bold">${sigName}</div>
              <div>${sigNip}</div>
            </div>
          </div>
        </div>
      </div>`;
    })
    .join('');

  const html = `<!doctype html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <title>Kartu Peserta Asesmen — SMP Negeri 2 Darmaraja</title>
  <style>
    @page { size: A4 portrait; margin: 9mm; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 0;
      font-family: Arial, Helvetica, sans-serif;
      color: #0B1F3A;
      background: #FFFFFF;
    }
    .grid {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 6mm;
    }
    .card {
      border: 1.2px dashed #94A3B8;
      padding: 2mm;
      break-inside: avoid;
      background: #FFFFFF;
    }
    .card-head {
      background: #0B1F3A;
      color: #FFFFFF;
      padding: 2.5mm 3mm;
      display: flex;
      align-items: center;
      gap: 2.8mm;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .logo {
      width: 11mm;
      height: 12.5mm;
      object-fit: contain;
      background: #FFFFFF;
      padding: 0.6mm;
      border-radius: 1.5mm;
      flex-shrink: 0;
    }
    .kicker { font-size: 7pt; font-weight: 700; color: #E5C158; letter-spacing: 0.2px; }
    .school { font-size: 9.5pt; font-weight: 800; margin: 0.5mm 0; }
    .exam { font-size: 6.8pt; color: #E2E8F0; }
    .card-body { padding: 2.5mm 2mm 1mm 2mm; }
    .meta { width: 100%; border-collapse: collapse; font-size: 8pt; }
    .meta td { padding: 0.6mm 0; vertical-align: top; }
    .lbl { width: 21mm; color: #475569; }
    .sep { width: 3mm; }
    .val { color: #0B1F3A; }
    .bold { font-weight: 700; }
    .mono { font-family: 'Courier New', monospace; font-weight: 700; }
    .note {
      margin-top: 2mm;
      padding: 1.6mm 2mm;
      background: #F6F8FC;
      border: 0.5px solid #CBD5E1;
      font-size: 6.7pt;
      color: #475569;
      line-height: 1.35;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .foot {
      margin-top: 2.5mm;
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
    }
    .photo {
      width: 18mm;
      height: 23mm;
      border: 1px solid #94A3B8;
      display: flex;
      align-items: center;
      justify-content: center;
      text-align: center;
      font-size: 7pt;
      color: #64748B;
      overflow: hidden;
      background: #FFFFFF;
    }
    .photo-img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      display: block;
    }
    .sig {
      position: relative;
      width: 44mm;
      font-size: 7.2pt;
      line-height: 1.35;
    }
    .sig-space {
      position: relative;
      height: 10.5mm;
      display: flex;
      align-items: center;
    }
    .sig-img {
      max-height: 10.5mm;
      max-width: 30mm;
      object-fit: contain;
      position: relative;
      z-index: 2;
    }
    .stamp-img {
      position: absolute;
      left: -8mm;
      top: 1.5mm;
      width: 18mm;
      height: 18mm;
      object-fit: contain;
      opacity: 0.85;
      z-index: 3;
      pointer-events: none;
    }
  </style>
</head>
<body>
  <div class="grid">${cardsHtml}</div>
</body>
</html>`;

  const oldFrame = document.getElementById('sipena-print-cards-frame');
  if (oldFrame) oldFrame.remove();

  const iframe = document.createElement('iframe');
  iframe.id = 'sipena-print-cards-frame';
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

  await new Promise<void>((resolve) => {
    const imgs = Array.from(iframeDoc.querySelectorAll('img'));
    if (imgs.length === 0 || imgs.every((img) => img.complete)) {
      setTimeout(resolve, 60);
      return;
    }
    const timer = setTimeout(resolve, 1200);
    let done = 0;
    const onFinish = () => {
      done += 1;
      if (done >= imgs.length) {
        clearTimeout(timer);
        resolve();
      }
    };
    imgs.forEach((img) => {
      img.onload = onFinish;
      img.onerror = onFinish;
    });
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
