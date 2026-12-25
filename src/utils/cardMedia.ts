import JSZip from 'jszip';
import { Student } from '../types/sipena';

export interface StudentPhotoMatchRow {
  fileName: string;
  baseKey: string;
  status: 'matched' | 'unmatched' | 'invalid';
  matchedStudent?: Student;
  photoDataUrl?: string;
  reason: string;
}

const IMAGE_EXT_REGEX = /\.(jpe?g|png|webp)$/i;

export function extractPhotoBaseKey(filePath: string): string {
  const leaf = filePath.split(/[/\\]/).pop() || filePath;
  return leaf.replace(/\.[^/.]+$/, '').trim();
}

function normalizeAlnum(value: string): string {
  return value.replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
}

export function isSupportedImageFileName(filePath: string): boolean {
  const leaf = filePath.split(/[/\\]/).pop() || '';
  if (!leaf || leaf.startsWith('.') || filePath.includes('__MACOSX')) return false;
  return IMAGE_EXT_REGEX.test(leaf);
}

export function matchPhotoFilenameToStudent(
  filePath: string,
  students: Student[]
): { student?: Student; baseKey: string; reason: string } {
  const baseKey = extractPhotoBaseKey(filePath);
  if (!baseKey) {
    return { baseKey: '', reason: 'Nama berkas kosong' };
  }

  const lowerKey = baseKey.toLowerCase();
  const exactPart = students.find(
    (s) => !s.deleted && s.participantNumber.trim().toLowerCase() === lowerKey
  );
  if (exactPart) {
    return { student: exactPart, baseKey, reason: `Cocok Nomor Peserta (${exactPart.participantNumber})` };
  }

  const normKey = normalizeAlnum(baseKey);
  if (normKey) {
    const normPartMatches = students.filter(
      (s) => !s.deleted && normalizeAlnum(s.participantNumber) === normKey
    );
    if (normPartMatches.length === 1) {
      return {
        student: normPartMatches[0],
        baseKey,
        reason: `Cocok Nomor Peserta (${normPartMatches[0].participantNumber})`,
      };
    }

    const nisnMatches = students.filter(
      (s) => !s.deleted && s.nisn && normalizeAlnum(s.nisn) === normKey
    );
    if (nisnMatches.length === 1) {
      return {
        student: nisnMatches[0],
        baseKey,
        reason: `Cocok NISN (${nisnMatches[0].nisn})`,
      };
    }

    const nisMatches = students.filter(
      (s) => !s.deleted && s.nis && normalizeAlnum(s.nis) === normKey
    );
    if (nisMatches.length === 1) {
      return {
        student: nisMatches[0],
        baseKey,
        reason: `Cocok NIS (${nisMatches[0].nis})`,
      };
    }
  }

  return {
    baseKey,
    reason: `Nomor peserta "${baseKey}" tidak ditemukan di Data Master`,
  };
}

function loadImageFromBlob(blob: Blob): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Gagal membaca berkas gambar'));
    };
    img.src = url;
  });
}

export async function compressStudentPhotoBlob(blob: Blob): Promise<string> {
  const img = await loadImageFromBlob(blob);
  const maxW = 240;
  const maxH = 320;
  const scale = Math.min(1, maxW / img.width, maxH / img.height);
  const targetW = Math.max(1, Math.round(img.width * scale));
  const targetH = Math.max(1, Math.round(img.height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas tidak tersedia');

  // Fill white behind transparent PNG portraits
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, targetW, targetH);
  ctx.drawImage(img, 0, 0, targetW, targetH);

  let dataUrl = canvas.toDataURL('image/jpeg', 0.8);
  if (dataUrl.length > 180_000) {
    dataUrl = canvas.toDataURL('image/jpeg', 0.62);
  }
  return dataUrl;
}

export async function processSignatureOrStampFile(
  blob: Blob,
  removeWhiteBackground = true
): Promise<string> {
  const img = await loadImageFromBlob(blob);
  const maxW = 360;
  const maxH = 220;
  const scale = Math.min(1, maxW / img.width, maxH / img.height);
  const targetW = Math.max(1, Math.round(img.width * scale));
  const targetH = Math.max(1, Math.round(img.height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas tidak tersedia');

  ctx.clearRect(0, 0, targetW, targetH);
  ctx.drawImage(img, 0, 0, targetW, targetH);

  if (removeWhiteBackground) {
    const imageData = ctx.getImageData(0, 0, targetW, targetH);
    const data = imageData.data;
    for (let i = 0; i < data.length; i += 4) {
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      const minC = Math.min(r, g, b);
      // Convert white / near-white paper scan background to transparent while keeping colored ink intact
      if (minC >= 238) {
        data[i + 3] = 0;
      } else if (minC >= 210) {
        const factor = (238 - minC) / 28;
        data[i + 3] = Math.round(data[i + 3] * factor);
      }
    }
    ctx.putImageData(imageData, 0, 0);
  }

  const dataUrl = canvas.toDataURL('image/png');
  if (dataUrl.length > 185_000) {
    // Downscale slightly if PNG exceeds safe Firestore document field limit
    const smallCanvas = document.createElement('canvas');
    smallCanvas.width = Math.max(1, Math.round(targetW * 0.72));
    smallCanvas.height = Math.max(1, Math.round(targetH * 0.72));
    const sCtx = smallCanvas.getContext('2d');
    if (sCtx) {
      sCtx.drawImage(canvas, 0, 0, smallCanvas.width, smallCanvas.height);
      return smallCanvas.toDataURL('image/png');
    }
  }
  return dataUrl;
}

export async function parseStudentPhotoZipBuffer(
  buffer: ArrayBuffer,
  students: Student[]
): Promise<StudentPhotoMatchRow[]> {
  const zip = await JSZip.loadAsync(buffer);
  const rows: StudentPhotoMatchRow[] = [];

  const entries = Object.values(zip.files).filter((entry) => !entry.dir);
  for (const entry of entries) {
    if (!isSupportedImageFileName(entry.name)) {
      const leaf = entry.name.split(/[/\\]/).pop() || entry.name;
      if (
        leaf &&
        !leaf.startsWith('.') &&
        !entry.name.includes('__MACOSX') &&
        leaf.toLowerCase() !== 'thumbs.db'
      ) {
        rows.push({
          fileName: entry.name,
          baseKey: extractPhotoBaseKey(entry.name),
          status: 'invalid',
          reason: 'Format harus JPG, JPEG, PNG, atau WEBP',
        });
      }
      continue;
    }

    const match = matchPhotoFilenameToStudent(entry.name, students);
    if (!match.student) {
      rows.push({
        fileName: entry.name,
        baseKey: match.baseKey,
        status: 'unmatched',
        reason: match.reason,
      });
      continue;
    }

    try {
      const blob = await entry.async('blob');
      const photoDataUrl = await compressStudentPhotoBlob(blob);
      rows.push({
        fileName: entry.name,
        baseKey: match.baseKey,
        status: 'matched',
        matchedStudent: match.student,
        photoDataUrl,
        reason: match.reason,
      });
    } catch {
      rows.push({
        fileName: entry.name,
        baseKey: match.baseKey,
        status: 'invalid',
        reason: 'Berkas gambar rusak atau tidak dapat dibaca',
      });
    }
  }

  return rows;
}
