import assert from 'node:assert/strict';
import JSZip from 'jszip';
import {
  extractPhotoBaseKey,
  isSupportedImageFileName,
  matchPhotoFilenameToStudent,
} from '../../src/utils/cardMedia.ts';
import { Student } from '../../src/types/sipena.ts';

export async function runCardMediaUnitTests() {
  let checks = 0;

  const sampleStudents: Student[] = [
    {
      id: 'stu-1',
      participantNumber: '26-07-001',
      nisn: '0123456789',
      nis: '24001',
      fullName: 'Siti Aminah',
      className: 'VII-A',
      gender: 'P',
      active: true,
      deleted: false,
    },
    {
      id: 'stu-2',
      participantNumber: '26-07-002',
      nisn: '0987654321',
      nis: '24002',
      fullName: 'Rizki Pratama',
      className: 'VII-A',
      gender: 'L',
      active: true,
      deleted: false,
    },
  ];

  // 1. Supported image check ignores macOS metadata
  assert.equal(isSupportedImageFileName('foto/26-07-001.jpg'), true);
  assert.equal(isSupportedImageFileName('__MACOSX/._26-07-001.jpg'), false);
  assert.equal(isSupportedImageFileName('daftar.xlsx'), false);
  checks += 3;

  // 2. Exact filename -> participantNumber matching
  assert.equal(extractPhotoBaseKey('kelas7A/26-07-001.JPG'), '26-07-001');
  const exact = matchPhotoFilenameToStudent('kelas7A/26-07-001.jpg', sampleStudents);
  assert.equal(exact.student?.id, 'stu-1');
  checks += 2;

  // 3. Normalized punctuation matching (e.g. underscore instead of dash)
  const norm = matchPhotoFilenameToStudent('26_07_002.png', sampleStudents);
  assert.equal(norm.student?.id, 'stu-2');
  checks += 1;

  // 4. Unmatched returns undefined student
  const unmatched = matchPhotoFilenameToStudent('99-99-999.jpg', sampleStudents);
  assert.equal(unmatched.student, undefined);
  checks += 1;

  // 5. JSZip archive read sanity
  const zip = new JSZip();
  zip.file('26-07-001.jpg', Buffer.from([0xff, 0xd8, 0xff]));
  const buf = await zip.generateAsync({ type: 'nodebuffer' });
  const loaded = await JSZip.loadAsync(buf);
  assert.ok(loaded.file('26-07-001.jpg'));
  checks += 1;

  return { passed: true, checks };
}
