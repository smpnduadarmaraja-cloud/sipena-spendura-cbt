import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  CheckSquare,
  FileArchive,
  FileDown,
  IdCard,
  ImagePlus,
  Printer,
  Search,
  Square,
  Stamp,
  Trash2,
  Upload,
} from 'lucide-react';
import { apiFetch } from '../../services/apiClient';
import { saveSchoolCardAssets, saveStudentPhotosBatch } from '../../services/firestoreData';
import {
  compressStudentPhotoBlob,
  parseStudentPhotoZipBuffer,
  processSignatureOrStampFile,
  StudentPhotoMatchRow,
} from '../../utils/cardMedia';
import {
  exportParticipantCardsToPdf,
  ParticipantCardOptions,
  printParticipantCardsDirect,
} from '../../utils/exportCards';
import {
  AcademicYear,
  Exam,
  SchoolClass,
  SchoolProfile,
  Semester,
  Student,
  UserRole,
} from '../../types/sipena';

interface ParticipantCardsModuleProps {
  role: UserRole;
  authMode?: 'cloud' | 'lan';
  currentUserName: string;
  participantNumber?: string;
  className?: string;
  schoolProfile: SchoolProfile | null;
  academicYears: AcademicYear[];
  semesters: Semester[];
  classes: SchoolClass[];
  exams: Exam[];
  students: Student[];
  onReload?: () => Promise<void>;
}

export const ParticipantCardsModule: React.FC<ParticipantCardsModuleProps> = ({
  role,
  authMode = 'cloud',
  currentUserName,
  participantNumber,
  className,
  schoolProfile,
  academicYears,
  semesters,
  classes,
  exams,
  students,
  onReload,
}) => {
  const isStaff = role === 'admin' || role === 'wakakur' || role === 'guru';
  const canPersistOrgAssets = role === 'admin' || role === 'wakakur';
  const canManagePhotos = role === 'admin' || role === 'wakakur' || authMode === 'lan';

  const [selectedExamId, setSelectedExamId] = useState(exams[0]?.id || 'CUSTOM');
  const [customExamTitle, setCustomExamTitle] = useState(
    exams[0]?.title || 'Asesmen Sumatif Berbasis Komputer'
  );
  const [academicYear, setAcademicYear] = useState(academicYears[0]?.name || '2026/2027');
  const [semester, setSemester] = useState(semesters[0]?.name || 'Ganjil');
  const [roomName, setRoomName] = useState('Lab Komputer 1');
  const [sessionLabel, setSessionLabel] = useState('Sesi 1 (07.30 - 09.30)');
  const [issueDate, setIssueDate] = useState(
    `Darmaraja, ${new Date().toLocaleDateString('id-ID', {
      day: '2-digit',
      month: 'long',
      year: 'numeric',
    })}`
  );

  // Principal & Stamp Official Assets State
  const [principalName, setPrincipalName] = useState(schoolProfile?.principalName || '');
  const [principalNip, setPrincipalNip] = useState(schoolProfile?.principalNip || '');
  const [principalSignatureUrl, setPrincipalSignatureUrl] = useState(
    schoolProfile?.principalSignatureUrl || ''
  );
  const [schoolStampUrl, setSchoolStampUrl] = useState(schoolProfile?.schoolStampUrl || '');
  const [removeWhiteBg, setRemoveWhiteBg] = useState(true);

  useEffect(() => {
    setPrincipalName(schoolProfile?.principalName || '');
    setPrincipalNip(schoolProfile?.principalNip || '');
    setPrincipalSignatureUrl(schoolProfile?.principalSignatureUrl || '');
    setSchoolStampUrl(schoolProfile?.schoolStampUrl || '');
  }, [
    schoolProfile?.principalName,
    schoolProfile?.principalNip,
    schoolProfile?.principalSignatureUrl,
    schoolProfile?.schoolStampUrl,
  ]);

  // Bulk ZIP Student Photos State
  const [zipFileName, setZipFileName] = useState('');
  const [photoMatches, setPhotoMatches] = useState<StudentPhotoMatchRow[]>([]);
  const [parsingZip, setParsingZip] = useState(false);

  const [selectedClass, setSelectedClass] = useState('ALL');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');
  const [printNotice, setPrintNotice] = useState('');

  // For students (peserta), construct their own single participant record from roster or session identity
  const effectiveStudents = useMemo(() => {
    if (!isStaff) {
      const matched = students.find(
        (s) =>
          (participantNumber && s.participantNumber === participantNumber) ||
          s.fullName.toLowerCase() === currentUserName.toLowerCase()
      );
      if (matched) return [matched];
      return [
        {
          id: 'self-card',
          participantNumber: participantNumber || '-',
          nisn: '',
          nis: '',
          fullName: currentUserName,
          className: className || '-',
          active: true,
          deleted: false,
        } as Student,
      ];
    }

    return students.filter((s) => {
      if (selectedClass !== 'ALL' && s.className !== selectedClass) return false;
      if (searchTerm.trim()) {
        const q = searchTerm.toLowerCase();
        return (
          s.fullName.toLowerCase().includes(q) ||
          s.participantNumber.toLowerCase().includes(q) ||
          (s.nisn || '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [isStaff, students, selectedClass, searchTerm, participantNumber, currentUserName, className]);

  const targetPrintStudents = useMemo(() => {
    if (!isStaff || selectedIds.length === 0) return effectiveStudents;
    const picked = effectiveStudents.filter((s) => selectedIds.includes(s.id));
    return picked.length > 0 ? picked : effectiveStudents;
  }, [isStaff, effectiveStudents, selectedIds]);

  const cardOptions: ParticipantCardOptions = useMemo(() => {
    const matchedExam = exams.find((e) => e.id === selectedExamId);
    return {
      examTitle: matchedExam ? matchedExam.title : customExamTitle.trim() || 'Asesmen CBT',
      academicYear,
      semester,
      roomName,
      sessionLabel,
      issueDate,
      principalName: principalName.trim(),
      principalNip: principalNip.trim(),
      principalSignatureUrl: principalSignatureUrl || undefined,
      schoolStampUrl: schoolStampUrl || undefined,
    };
  }, [
    exams,
    selectedExamId,
    customExamTitle,
    academicYear,
    semester,
    roomName,
    sessionLabel,
    issueDate,
    principalName,
    principalNip,
    principalSignatureUrl,
    schoolStampUrl,
  ]);

  const allSelected =
    effectiveStudents.length > 0 && effectiveStudents.every((s) => selectedIds.includes(s.id));

  const toggleSelectAll = () => {
    if (allSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(effectiveStudents.map((s) => s.id));
    }
  };

  const toggleOne = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handlePrintCards = async () => {
    if (targetPrintStudents.length === 0) return;
    setBusy(true);
    setPrintNotice('');
    try {
      const res = await printParticipantCardsDirect(targetPrintStudents, cardOptions);
      if (res.possiblyBlockedByEmbed) {
        setPrintNotice(
          'Browser pratinjau membatasi dialog cetak langsung dari iframe. Gunakan tombol Unduh PDF Kartu Peserta atau buka di tab browser penuh.'
        );
      }
    } catch {
      setPrintNotice('Gagal membuka dialog cetak. Gunakan Unduh PDF Kartu Peserta sebagai alternatif.');
    } finally {
      setBusy(false);
    }
  };

  const handleDownloadPdf = async (autoPrint = false) => {
    if (targetPrintStudents.length === 0) return;
    setBusy(true);
    try {
      await exportParticipantCardsToPdf(targetPrintStudents, cardOptions, autoPrint);
    } finally {
      setBusy(false);
    }
  };

  const handleSignatureUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setStatusMessage('');
    try {
      const dataUrl = await processSignatureOrStampFile(file, removeWhiteBg);
      setPrincipalSignatureUrl(dataUrl);
      setStatusMessage('Tanda tangan kepala sekolah dimuat. Klik "Simpan Tanda Tangan & Stempel" untuk menyimpan permanen.');
    } catch (err: any) {
      setStatusMessage(err?.message || 'Gagal memproses gambar tanda tangan.');
    }
  };

  const handleStampUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setStatusMessage('');
    try {
      const dataUrl = await processSignatureOrStampFile(file, removeWhiteBg);
      setSchoolStampUrl(dataUrl);
      setStatusMessage('Stempel sekolah dimuat. Klik "Simpan Tanda Tangan & Stempel" untuk menyimpan permanen.');
    } catch (err: any) {
      setStatusMessage(err?.message || 'Gagal memproses gambar stempel.');
    }
  };

  const handleSaveOrgAssets = async () => {
    setBusy(true);
    setStatusMessage('');
    try {
      const payload = {
        principalName: principalName.trim(),
        principalNip: principalNip.trim(),
        principalSignatureUrl: principalSignatureUrl || '',
        schoolStampUrl: schoolStampUrl || '',
      };

      if (authMode === 'lan') {
        await apiFetch('/api/lan/card-assets', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
      } else {
        if (role === 'admin') {
          await saveSchoolCardAssets(payload);
        }
        await apiFetch('/api/lan/card-assets', {
          method: 'POST',
          body: JSON.stringify(payload),
        }).catch(() => undefined);
      }

      if (onReload) await onReload();
      setStatusMessage(
        role === 'admin' || authMode === 'lan'
          ? 'Tanda tangan kepala sekolah, stempel, dan identitas penandatangan berhasil disimpan.'
          : 'Tanda tangan dan stempel diterapkan pada sesi cetak ini (penyimpanan permanen khusus Administrator).'
      );
    } catch (err: any) {
      setStatusMessage(err?.message || 'Gagal menyimpan tanda tangan dan stempel sekolah.');
    } finally {
      setBusy(false);
    }
  };

  const handleZipPhotosUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setParsingZip(true);
    setStatusMessage('');
    try {
      const buf = await file.arrayBuffer();
      const rows = await parseStudentPhotoZipBuffer(buf, students);
      setZipFileName(file.name);
      setPhotoMatches(rows);
      if (rows.length === 0) {
        setStatusMessage('Berkas ZIP kosong atau tidak berisi file gambar.');
      }
    } catch (err: any) {
      setStatusMessage(err?.message || 'Gagal membaca arsip ZIP foto peserta.');
    } finally {
      setParsingZip(false);
    }
  };

  const handleCommitZipPhotos = async () => {
    const validMatches = photoMatches.filter(
      (r): r is StudentPhotoMatchRow & { matchedStudent: Student; photoDataUrl: string } =>
        r.status === 'matched' && Boolean(r.matchedStudent && r.photoDataUrl)
    );
    if (validMatches.length === 0) {
      setStatusMessage('Tidak ada foto peserta yang cocok untuk disimpan.');
      return;
    }

    setBusy(true);
    setStatusMessage('');
    try {
      const updates = validMatches.map((m) => ({
        id: m.matchedStudent.id,
        participantNumber: m.matchedStudent.participantNumber,
        photoDataUrl: m.photoDataUrl,
      }));

      if (authMode === 'lan') {
        await apiFetch('/api/lan/sync-student-photos', {
          method: 'POST',
          body: JSON.stringify({ updates }),
        });
      } else {
        await saveStudentPhotosBatch(
          updates.map((u) => ({ id: u.id, photoDataUrl: u.photoDataUrl }))
        );
        await apiFetch('/api/lan/sync-student-photos', {
          method: 'POST',
          body: JSON.stringify({ updates }),
        }).catch(() => undefined);
      }

      setPhotoMatches([]);
      setZipFileName('');
      if (onReload) await onReload();
      setStatusMessage(`${updates.length} foto peserta berhasil disimpan ke kartu peserta.`);
    } catch (err: any) {
      setStatusMessage(err?.message || 'Gagal menyimpan foto peserta ke database.');
    } finally {
      setBusy(false);
    }
  };

  const handleSingleStudentPhoto = async (
    student: Student,
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBusy(true);
    setStatusMessage('');
    try {
      const photoDataUrl = await compressStudentPhotoBlob(file);
      const updates = [
        { id: student.id, participantNumber: student.participantNumber, photoDataUrl },
      ];
      if (authMode === 'lan') {
        await apiFetch('/api/lan/sync-student-photos', {
          method: 'POST',
          body: JSON.stringify({ updates }),
        });
      } else {
        await saveStudentPhotosBatch([{ id: student.id, photoDataUrl }]);
        await apiFetch('/api/lan/sync-student-photos', {
          method: 'POST',
          body: JSON.stringify({ updates }),
        }).catch(() => undefined);
      }
      if (onReload) await onReload();
      setStatusMessage(`Foto peserta "${student.fullName}" berhasil diperbarui.`);
    } catch (err: any) {
      setStatusMessage(err?.message || 'Gagal mengunggah foto peserta.');
    } finally {
      setBusy(false);
    }
  };

  const matchedCount = photoMatches.filter((r) => r.status === 'matched').length;
  const unmatchedCount = photoMatches.filter((r) => r.status === 'unmatched').length;
  const invalidCount = photoMatches.filter((r) => r.status === 'invalid').length;

  return (
    <div className="space-y-6">
      {/* Control Panel */}
      <div className="no-print bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-bold text-[#0B1F3A] flex items-center gap-2">
              <IdCard className="w-5 h-5 text-[#1D4ED8]" />
              <span>Penerbitan Kartu Peserta Asesmen</span>
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              {isStaff
                ? 'Cetak kartu peserta resmi SMP Negeri 2 Darmaraja (format A4 2 kolom, siap potong) lengkap dengan foto peserta, tanda tangan kepala sekolah, dan cap/stempel.'
                : 'Pratinjau dan cetak kartu peserta ujian CBT milik Anda.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={busy || targetPrintStudents.length === 0}
              onClick={() => handleDownloadPdf(false)}
              className="px-4 py-2 rounded-lg bg-[#0B1F3A] hover:bg-[#16345E] text-white text-xs font-semibold flex items-center gap-1.5 disabled:opacity-50"
            >
              <FileDown className="w-3.5 h-3.5" />
              <span>Unduh PDF ({targetPrintStudents.length} Kartu)</span>
            </button>
            <button
              type="button"
              disabled={busy || targetPrintStudents.length === 0}
              onClick={handlePrintCards}
              className="px-4 py-2 rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs font-semibold flex items-center gap-1.5 disabled:opacity-50"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>{busy ? 'Menyiapkan...' : `Cetak Kartu (${targetPrintStudents.length})`}</span>
            </button>
          </div>
        </div>

        {statusMessage && (
          <div className="p-3 rounded-lg bg-blue-50 border border-blue-200 text-xs text-[#0B1F3A] font-medium">
            {statusMessage}
          </div>
        )}

        {isStaff && (
          <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-6 gap-3 pt-4 border-t border-slate-100">
            <div className="lg:col-span-2">
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Jadwal / Nama Asesmen
              </label>
              <select
                value={selectedExamId}
                onChange={(e) => {
                  setSelectedExamId(e.target.value);
                  const found = exams.find((x) => x.id === e.target.value);
                  if (found) setCustomExamTitle(found.title);
                }}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
              >
                <option value="CUSTOM">Judul Kustom (Ketik Manual)</option>
                {exams.map((ex) => (
                  <option key={ex.id} value={ex.id}>
                    {ex.title}
                  </option>
                ))}
              </select>
              {selectedExamId === 'CUSTOM' && (
                <input
                  type="text"
                  value={customExamTitle}
                  onChange={(e) => setCustomExamTitle(e.target.value)}
                  placeholder="Nama asesmen..."
                  className="mt-2 w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg"
                />
              )}
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Tahun / Semester
              </label>
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={academicYear}
                  onChange={(e) => setAcademicYear(e.target.value)}
                  className="w-1/2 px-2.5 py-2 text-xs border border-slate-300 rounded-lg"
                />
                <input
                  type="text"
                  value={semester}
                  onChange={(e) => setSemester(e.target.value)}
                  className="w-1/2 px-2.5 py-2 text-xs border border-slate-300 rounded-lg"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Ruang Ujian
              </label>
              <input
                type="text"
                value={roomName}
                onChange={(e) => setRoomName(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Sesi / Waktu
              </label>
              <input
                type="text"
                value={sessionLabel}
                onChange={(e) => setSessionLabel(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Tanggal Terbit
              </label>
              <input
                type="text"
                value={issueDate}
                onChange={(e) => setIssueDate(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
              />
            </div>
          </div>
        )}

        {isStaff && (
          <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100">
            <div className="flex flex-wrap items-center gap-3">
              <select
                value={selectedClass}
                onChange={(e) => {
                  setSelectedClass(e.target.value);
                  setSelectedIds([]);
                }}
                className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
              >
                <option value="ALL">Semua Kelas ({students.length})</option>
                {classes.map((c) => (
                  <option key={c.id} value={c.name}>
                    Kelas {c.name}
                  </option>
                ))}
              </select>

              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Cari nama / nomor peserta..."
                  className="pl-8 pr-3 py-2 text-xs border border-slate-300 rounded-lg w-60"
                />
              </div>
            </div>

            <button
              type="button"
              onClick={toggleSelectAll}
              className="text-xs font-semibold text-[#1D4ED8] flex items-center gap-1.5 hover:underline"
            >
              {allSelected ? <CheckSquare className="w-4 h-4" /> : <Square className="w-4 h-4" />}
              <span>
                {allSelected
                  ? 'Batalkan Pilihan'
                  : `Pilih Semua (${effectiveStudents.length} Peserta)`}
              </span>
            </button>
          </div>
        )}
      </div>

      {/* Staff Bulk ZIP Photo & Signature/Stamp Configuration */}
      {isStaff && (
        <div className="no-print grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Upload Foto Massal (ZIP) */}
          <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-[#0B1F3A] flex items-center gap-2">
                  <FileArchive className="w-4 h-4 text-[#1D4ED8]" />
                  <span>Upload Foto Peserta Massal (ZIP)</span>
                </h3>
                <p className="text-xs text-slate-600 mt-0.5">
                  Kompres foto peserta (<span className="font-mono">.jpg/.png/.webp</span>) ke dalam satu file{' '}
                  <span className="font-mono font-semibold">.zip</span> dengan nama berkas diganti menjadi{' '}
                  <strong>Nomor Peserta</strong> (contoh: <span className="font-mono">26-07-001.jpg</span>).
                </p>
              </div>
              {canManagePhotos ? (
                <label className="px-3.5 py-2 rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer shrink-0">
                  <Upload className="w-3.5 h-3.5" />
                  <span>{parsingZip ? 'Membaca ZIP...' : 'Pilih File ZIP Foto'}</span>
                  <input
                    type="file"
                    accept=".zip,application/zip"
                    disabled={parsingZip || busy}
                    onChange={handleZipPhotosUpload}
                    className="hidden"
                  />
                </label>
              ) : (
                <span className="text-[11px] font-medium text-amber-800 bg-amber-50 border border-amber-200 px-2.5 py-1.5 rounded-lg">
                  Unggah foto permanen dikelola Admin / Wakakur
                </span>
              )}
            </div>

            {photoMatches.length > 0 && (
              <div className="border-t border-slate-200 pt-3 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="font-semibold text-[#0B1F3A]">{zipFileName}</span>
                    <span className="text-emerald-700 font-semibold">Cocok: {matchedCount}</span>
                    <span className="text-amber-700 font-semibold">Tidak Cocok: {unmatchedCount}</span>
                    {invalidCount > 0 && (
                      <span className="text-red-700 font-semibold">Format Salah: {invalidCount}</span>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setPhotoMatches([]);
                        setZipFileName('');
                      }}
                      className="px-2.5 py-1 rounded-lg border border-slate-300 text-slate-600 font-semibold"
                    >
                      Batal
                    </button>
                    <button
                      type="button"
                      disabled={busy || matchedCount === 0}
                      onClick={handleCommitZipPhotos}
                      className="px-3 py-1 rounded-lg bg-[#0B1F3A] text-white font-semibold disabled:opacity-50"
                    >
                      {busy ? 'Menyimpan...' : `Simpan ${matchedCount} Foto Peserta`}
                    </button>
                  </div>
                </div>

                <div className="max-h-52 overflow-auto border border-slate-200 rounded-lg">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 sticky top-0">
                      <tr>
                        <th className="py-2 px-3">Foto</th>
                        <th className="py-2 px-3">Nama File</th>
                        <th className="py-2 px-3">Peserta Cocok</th>
                        <th className="py-2 px-3">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {photoMatches.slice(0, 60).map((row) => (
                        <tr key={row.fileName}>
                          <td className="py-1.5 px-3">
                            {row.photoDataUrl ? (
                              <img
                                src={row.photoDataUrl}
                                alt={row.baseKey}
                                className="w-7 h-9 object-cover rounded border border-slate-200"
                              />
                            ) : (
                              <span className="text-slate-400">-</span>
                            )}
                          </td>
                          <td className="py-1.5 px-3 font-mono text-[11px]">{row.fileName}</td>
                          <td className="py-1.5 px-3">
                            {row.matchedStudent ? (
                              <span>
                                <strong>{row.matchedStudent.fullName}</strong> ({row.matchedStudent.className})
                              </span>
                            ) : (
                              <span className="text-slate-400">-</span>
                            )}
                          </td>
                          <td className="py-1.5 px-3">
                            <span
                              className={`inline-flex items-center gap-1 font-semibold ${
                                row.status === 'matched' ? 'text-emerald-700' : 'text-amber-700'
                              }`}
                            >
                              {row.status === 'matched' && <CheckCircle2 className="w-3.5 h-3.5" />}
                              <span>{row.reason}</span>
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>

          {/* Tanda Tangan Kepala Sekolah & Cap / Stempel Sekolah */}
          <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-[#0B1F3A] flex items-center gap-2">
                  <Stamp className="w-4 h-4 text-[#1D4ED8]" />
                  <span>Tanda Tangan Kepala Sekolah & Stempel</span>
                </h3>
                <p className="text-xs text-slate-600 mt-0.5">
                  Unggah gambar tanda tangan dan cap/stempel sekolah agar tercetak otomatis di setiap kartu peserta.
                </p>
              </div>
              {canPersistOrgAssets && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleSaveOrgAssets}
                  className="px-3.5 py-2 rounded-lg bg-[#0B1F3A] hover:bg-[#16345E] text-white text-xs font-semibold disabled:opacity-50 shrink-0"
                >
                  Simpan Tanda Tangan & Stempel
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Nama Kepala Sekolah
                </label>
                <input
                  type="text"
                  value={principalName}
                  onChange={(e) => setPrincipalName(e.target.value)}
                  placeholder="Isi nama lengkap & gelar..."
                  className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  NIP Kepala Sekolah
                </label>
                <input
                  type="text"
                  value={principalNip}
                  onChange={(e) => setPrincipalNip(e.target.value)}
                  placeholder="Isi NIP..."
                  className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg font-mono"
                />
              </div>
            </div>

            <label className="flex items-center gap-2 text-xs text-slate-700">
              <input
                type="checkbox"
                checked={removeWhiteBg}
                onChange={(e) => setRemoveWhiteBg(e.target.checked)}
              />
              <span>Transparankan latar kertas putih otomatis saat mengunggah tanda tangan/stempel</span>
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {/* Signature box */}
              <div className="border border-slate-200 rounded-lg p-3 space-y-2 bg-[#F6F8FC]">
                <div className="flex items-center justify-between text-xs font-semibold text-[#0B1F3A]">
                  <span>Tanda Tangan Kepala Sekolah</span>
                  {principalSignatureUrl && (
                    <button
                      type="button"
                      onClick={() => setPrincipalSignatureUrl('')}
                      className="text-red-600 hover:underline inline-flex items-center gap-0.5 text-[11px]"
                    >
                      <Trash2 className="w-3 h-3" /> Hapus
                    </button>
                  )}
                </div>
                <div className="h-14 bg-white border border-dashed border-slate-300 rounded flex items-center justify-center p-1">
                  {principalSignatureUrl ? (
                    <img
                      src={principalSignatureUrl}
                      alt="Pratinjau Tanda Tangan"
                      className="max-h-12 object-contain"
                    />
                  ) : (
                    <span className="text-[11px] text-slate-400">Belum ada tanda tangan</span>
                  )}
                </div>
                <label className="w-full py-1.5 px-3 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-[#0B1F3A] flex items-center justify-center gap-1.5 cursor-pointer">
                  <ImagePlus className="w-3.5 h-3.5 text-[#1D4ED8]" />
                  <span>Unggah Tanda Tangan</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleSignatureUpload}
                    className="hidden"
                  />
                </label>
              </div>

              {/* Stamp box */}
              <div className="border border-slate-200 rounded-lg p-3 space-y-2 bg-[#F6F8FC]">
                <div className="flex items-center justify-between text-xs font-semibold text-[#0B1F3A]">
                  <span>Cap / Stempel Sekolah</span>
                  {schoolStampUrl && (
                    <button
                      type="button"
                      onClick={() => setSchoolStampUrl('')}
                      className="text-red-600 hover:underline inline-flex items-center gap-0.5 text-[11px]"
                    >
                      <Trash2 className="w-3 h-3" /> Hapus
                    </button>
                  )}
                </div>
                <div className="h-14 bg-white border border-dashed border-slate-300 rounded flex items-center justify-center p-1">
                  {schoolStampUrl ? (
                    <img
                      src={schoolStampUrl}
                      alt="Pratinjau Stempel"
                      className="max-h-12 object-contain"
                    />
                  ) : (
                    <span className="text-[11px] text-slate-400">Belum ada stempel</span>
                  )}
                </div>
                <label className="w-full py-1.5 px-3 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-[#0B1F3A] flex items-center justify-center gap-1.5 cursor-pointer">
                  <ImagePlus className="w-3.5 h-3.5 text-[#1D4ED8]" />
                  <span>Unggah Cap / Stempel</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleStampUpload}
                    className="hidden"
                  />
                </label>
              </div>
            </div>
          </div>
        </div>
      )}

      {printNotice && (
        <div className="no-print p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex flex-wrap items-center justify-between gap-3">
          <span className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{printNotice}</span>
          </span>
          <button
            type="button"
            onClick={() => handleDownloadPdf(true)}
            className="px-3 py-1.5 rounded-lg bg-[#0B1F3A] text-white font-semibold"
          >
            Unduh PDF Siap Cetak
          </button>
        </div>
      )}

      {/* Printable 2-Column Card Grid Preview */}
      {effectiveStudents.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-xs text-slate-500">
          Belum ada data peserta didik yang sesuai. Tambahkan atau impor peserta di menu Data Master terlebih dahulu.
        </div>
      ) : (
        <div className="print-sheet grid grid-cols-1 md:grid-cols-2 gap-5">
          {effectiveStudents.map((s) => {
            const checked = selectedIds.includes(s.id);
            return (
              <div
                key={s.id}
                onClick={() => isStaff && toggleOne(s.id)}
                className={`bg-white rounded-xl overflow-hidden border-2 border-dashed transition-colors ${
                  isStaff ? 'cursor-pointer' : ''
                } ${
                  checked
                    ? 'border-[#1D4ED8] ring-2 ring-[#1D4ED8]/20'
                    : 'border-slate-300 hover:border-slate-400'
                }`}
              >
                {/* Card Header */}
                <div className="bg-[#0B1F3A] text-white px-4 py-3 flex items-center gap-3">
                  <div className="w-11 h-12 rounded-lg bg-white p-1 shrink-0">
                    <img
                      src="/assets/aistudio/SPENDURA_3D_a89b2c2f.png"
                      alt="Logo SMP Negeri 2 Darmaraja"
                      className="w-full h-full object-contain"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-[10px] font-bold tracking-wider text-[#E5C158]">
                      KARTU PESERTA ASESMEN BERBASIS KOMPUTER
                    </div>
                    <div className="text-sm font-bold leading-tight">SMP NEGERI 2 DARMARAJA</div>
                    <div className="text-[11px] text-slate-200 truncate">
                      {cardOptions.examTitle} · TA {cardOptions.academicYear} ({cardOptions.semester})
                    </div>
                  </div>
                  {isStaff && (
                    <span className="no-print text-xs shrink-0">
                      {checked ? (
                        <CheckSquare className="w-4 h-4 text-[#E5C158]" />
                      ) : (
                        <Square className="w-4 h-4 text-slate-400" />
                      )}
                    </span>
                  )}
                </div>

                {/* Card Body */}
                <div className="p-4 space-y-3 text-xs">
                  <table className="w-full text-left">
                    <tbody className="divide-y divide-slate-100">
                      <tr>
                        <td className="py-1 w-28 text-slate-500">Nomor Peserta</td>
                        <td className="py-1 w-3">:</td>
                        <td className="py-1 font-mono font-bold text-[#0B1F3A]">{s.participantNumber}</td>
                      </tr>
                      <tr>
                        <td className="py-1 text-slate-500">Nama Lengkap</td>
                        <td className="py-1">:</td>
                        <td className="py-1 font-bold text-[#0B1F3A]">{s.fullName}</td>
                      </tr>
                      <tr>
                        <td className="py-1 text-slate-500">Kelas</td>
                        <td className="py-1">:</td>
                        <td className="py-1 font-medium">{s.className}</td>
                      </tr>
                      <tr>
                        <td className="py-1 text-slate-500">NISN / NIS</td>
                        <td className="py-1">:</td>
                        <td className="py-1 font-mono">{[s.nisn, s.nis].filter(Boolean).join(' / ') || '-'}</td>
                      </tr>
                      <tr>
                        <td className="py-1 text-slate-500">Ruang / Sesi</td>
                        <td className="py-1">:</td>
                        <td className="py-1">{cardOptions.roomName} · {cardOptions.sessionLabel}</td>
                      </tr>
                    </tbody>
                  </table>

                  <div className="px-3 py-2 rounded-lg bg-[#F6F8FC] border border-slate-200 text-[11px] text-slate-600">
                    Masuk melalui portal CBT LAN dengan Nomor Peserta di atas. Token ujian diumumkan oleh pengawas ruang saat ujian dimulai.
                  </div>

                  <div className="pt-2 flex items-end justify-between gap-4">
                    <div className="relative group w-16 h-20 border border-slate-300 rounded overflow-hidden flex items-center justify-center text-center text-[10px] text-slate-400 shrink-0 bg-white">
                      {s.photoDataUrl ? (
                        <img
                          src={s.photoDataUrl}
                          alt={`Foto ${s.fullName}`}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <span>
                          Pas Foto<br />3 × 4
                        </span>
                      )}
                      {canManagePhotos && (
                        <label
                          onClick={(e) => e.stopPropagation()}
                          title="Ganti foto peserta ini"
                          className="no-print absolute inset-0 bg-black/50 text-white opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center cursor-pointer text-[10px] font-semibold"
                        >
                          <span>Ganti</span>
                          <input
                            type="file"
                            accept="image/*"
                            onChange={(e) => handleSingleStudentPhoto(s, e)}
                            className="hidden"
                          />
                        </label>
                      )}
                    </div>

                    <div className="relative text-[11px] text-slate-700 w-52">
                      {cardOptions.schoolStampUrl && (
                        <img
                          src={cardOptions.schoolStampUrl}
                          alt="Cap Sekolah"
                          className="absolute -left-7 top-2 w-16 h-16 object-contain opacity-85 pointer-events-none z-20"
                        />
                      )}
                      <div>{cardOptions.issueDate}</div>
                      <div>Panitia / Kepala Sekolah,</div>
                      <div className="h-10 flex items-center">
                        {cardOptions.principalSignatureUrl && (
                          <img
                            src={cardOptions.principalSignatureUrl}
                            alt="Tanda Tangan Kepala Sekolah"
                            className="max-h-10 max-w-32 object-contain relative z-10"
                          />
                        )}
                      </div>
                      <div className="font-semibold text-[#0B1F3A]">
                        {cardOptions.principalName?.trim() || '( ........................................ )'}
                      </div>
                      <div>
                        {cardOptions.principalNip?.trim()
                          ? `NIP. ${cardOptions.principalNip.trim()}`
                          : 'NIP. .....................................'}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
