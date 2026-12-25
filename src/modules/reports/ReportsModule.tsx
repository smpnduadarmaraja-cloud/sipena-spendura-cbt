import React, { useMemo, useState } from 'react';
import { AlertCircle, FileDown, FileSpreadsheet, FileText, Printer } from 'lucide-react';
import {
  exportReportToDocx,
  exportReportToPdf,
  exportReportToXlsx,
  printReportDirect,
  ReportTableExportConfig,
} from '../../utils/exportDocuments';
import { Exam, ExamSession, SchoolClass, SchoolProfile, Student } from '../../types/sipena';

type ReportKind =
  | 'daftar_peserta'
  | 'daftar_hadir'
  | 'berita_acara'
  | 'rekap_nilai'
  | 'nilai_per_kelas'
  | 'nilai_per_mapel'
  | 'analisis_jawaban'
  | 'analisis_butir'
  | 'belum_ujian'
  | 'sudah_ujian'
  | 'pemeriksaan_uraian'
  | 'rekap_sekolah';

const REPORT_TYPES: Array<{ id: ReportKind; label: string }> = [
  { id: 'daftar_peserta', label: '1. Daftar Peserta' },
  { id: 'daftar_hadir', label: '2. Daftar Hadir' },
  { id: 'berita_acara', label: '3. Berita Acara' },
  { id: 'rekap_nilai', label: '4. Rekap Nilai' },
  { id: 'nilai_per_kelas', label: '5. Nilai per Kelas' },
  { id: 'nilai_per_mapel', label: '6. Nilai per Mata Pelajaran' },
  { id: 'analisis_jawaban', label: '7. Analisis Jawaban' },
  { id: 'analisis_butir', label: '8. Analisis Butir Soal' },
  { id: 'belum_ujian', label: '9. Peserta Belum Ujian' },
  { id: 'sudah_ujian', label: '10. Peserta Sudah Ujian' },
  { id: 'pemeriksaan_uraian', label: '11. Pemeriksaan Uraian' },
  { id: 'rekap_sekolah', label: '12. Rekapitulasi Sekolah' },
];

interface ReportsModuleProps {
  schoolProfile?: SchoolProfile | null;
  exams: Exam[];
  students: Student[];
  classes: SchoolClass[];
  sessions: ExamSession[];
}

export const ReportsModule: React.FC<ReportsModuleProps> = ({
  schoolProfile,
  exams,
  students,
  classes,
  sessions,
}) => {
  const [reportType, setReportType] = useState<ReportKind>('rekap_nilai');
  const [selectedExamId, setSelectedExamId] = useState(exams[0]?.id || 'ALL');
  const [selectedClass, setSelectedClass] = useState('ALL');
  const [printing, setPrinting] = useState(false);
  const [printNotice, setPrintNotice] = useState('');

  const selectedExam = exams.find((e) => e.id === selectedExamId);

  const filteredSessions = useMemo(() => {
    return sessions.filter((s) => {
      if (selectedExamId !== 'ALL' && s.examId !== selectedExamId) return false;
      if (selectedClass !== 'ALL' && s.className !== selectedClass) return false;
      return true;
    });
  }, [sessions, selectedExamId, selectedClass]);

  const filteredStudents = useMemo(() => {
    return students.filter((st) => selectedClass === 'ALL' || st.className === selectedClass);
  }, [students, selectedClass]);

  const exportConfig: ReportTableExportConfig = useMemo(() => {
    const examTitle = selectedExam ? selectedExam.title : 'Semua Ujian';
    const baseName = `sipena-${reportType}-${new Date().toISOString().slice(0, 10)}`;

    if (reportType === 'daftar_peserta') {
      return {
        fileNameBase: baseName,
        title: 'DAFTAR PESERTA ASESMEN BERBASIS KOMPUTER',
        subtitle: `Ujian: ${examTitle} · Kelas: ${selectedClass}`,
        columns: ['No', 'Nomor Peserta', 'NISN', 'Nama Lengkap', 'Kelas'],
        rows: filteredStudents.map((s, idx) => [
          idx + 1,
          s.participantNumber,
          s.nisn || '-',
          s.fullName,
          s.className,
        ]),
      };
    }

    if (reportType === 'daftar_hadir') {
      return {
        fileNameBase: baseName,
        title: 'DAFTAR HADIR PESERTA UJIAN CBT',
        subtitle: `Ujian: ${examTitle} · Kelas: ${selectedClass}`,
        columns: ['No', 'Nomor Peserta', 'Nama Peserta Didik', 'Kelas', 'Kehadiran / Paraf'],
        rows: filteredStudents.map((s, idx) => {
          const hasSess = filteredSessions.some(
            (sess) => sess.participantNumber === s.participantNumber || sess.studentName === s.fullName
          );
          return [idx + 1, s.participantNumber, s.fullName, s.className, hasSess ? 'Hadir (CBT)' : '...............'];
        }),
      };
    }

    if (reportType === 'berita_acara') {
      const doneCount = filteredSessions.filter((s) => s.status !== 'in_progress').length;
      return {
        fileNameBase: baseName,
        title: 'BERITA ACARA PELAKSANAAN ASESMEN BERBASIS KOMPUTER',
        subtitle: `Ujian: ${examTitle}`,
        columns: ['Uraian Pelaksanaan', 'Keterangan'],
        rows: [
          ['Satuan Pendidikan', 'SMP NEGERI 2 DARMARAJA'],
          ['Alamat', 'Jalan Pataruman, Desa Neglasari, Kec. Darmaraja, Kab. Sumedang'],
          ['Nama Asesmen', examTitle],
          ['Jumlah Peserta Terdaftar', filteredStudents.length],
          ['Jumlah Peserta Hadir / Menyelesaikan CBT', doneCount],
          ['Jumlah Peserta Tidak Hadir', Math.max(0, filteredStudents.length - doneCount)],
          ['Catatan Kejadian Khusus', 'Pelaksanaan berjalan tertib dan lancar (isi bila ada catatan).'],
        ],
      };
    }

    if (reportType === 'nilai_per_kelas') {
      const byClass = new Map<string, number[]>();
      filteredSessions.forEach((s) => {
        const list = byClass.get(s.className || '-') || [];
        list.push(s.finalGrade || 0);
        byClass.set(s.className || '-', list);
      });
      return {
        fileNameBase: baseName,
        title: 'REKAPITULASI NILAI PER KELAS',
        subtitle: `Ujian: ${examTitle}`,
        columns: ['Kelas', 'Jumlah Peserta', 'Rata-rata', 'Nilai Tertinggi', 'Nilai Terendah'],
        rows: Array.from(byClass.entries()).map(([cls, vals]) => {
          const avg = Number((vals.reduce((a, b) => a + b, 0) / vals.length).toFixed(2));
          return [cls, vals.length, avg, Math.max(...vals), Math.min(...vals)];
        }),
      };
    }

    if (reportType === 'nilai_per_mapel') {
      const bySubject = new Map<string, number[]>();
      filteredSessions.forEach((s) => {
        const ex = exams.find((e) => e.id === s.examId);
        const subj = ex?.subjectName || s.examTitle;
        const list = bySubject.get(subj) || [];
        list.push(s.finalGrade || 0);
        bySubject.set(subj, list);
      });
      return {
        fileNameBase: baseName,
        title: 'REKAPITULASI NILAI PER MATA PELAJARAN',
        subtitle: `Kelas: ${selectedClass}`,
        columns: ['Mata Pelajaran', 'Total Sesi', 'Rata-rata Nilai', 'Tertinggi', 'Terendah'],
        rows: Array.from(bySubject.entries()).map(([subj, vals]) => [
          subj,
          vals.length,
          Number((vals.reduce((a, b) => a + b, 0) / vals.length).toFixed(2)),
          Math.max(...vals),
          Math.min(...vals),
        ]),
      };
    }

    if (reportType === 'belum_ujian') {
      const doneNames = new Set(filteredSessions.map((s) => s.participantNumber || s.studentName));
      const missing = filteredStudents.filter(
        (st) => !doneNames.has(st.participantNumber) && !doneNames.has(st.fullName)
      );
      return {
        fileNameBase: baseName,
        title: 'DAFTAR PESERTA BELUM MELAKSANAKAN UJIAN',
        subtitle: `Ujian: ${examTitle} · Kelas: ${selectedClass}`,
        columns: ['No', 'Nomor Peserta', 'Nama Peserta Didik', 'Kelas'],
        rows: missing.map((s, idx) => [idx + 1, s.participantNumber, s.fullName, s.className]),
      };
    }

    if (reportType === 'sudah_ujian') {
      const finished = filteredSessions.filter((s) => s.status !== 'in_progress');
      return {
        fileNameBase: baseName,
        title: 'DAFTAR PESERTA SUDAH MENYELESAIKAN UJIAN',
        subtitle: `Ujian: ${examTitle} · Kelas: ${selectedClass}`,
        columns: ['No', 'No. Peserta', 'Nama Peserta', 'Kelas', 'Status'],
        rows: finished.map((s, idx) => [
          idx + 1,
          s.participantNumber || '-',
          s.studentName,
          s.className,
          s.status === 'submitted' ? 'Selesai' : 'Terkunci',
        ]),
      };
    }

    if (reportType === 'pemeriksaan_uraian') {
      return {
        fileNameBase: baseName,
        title: 'LAPORAN PEMERIKSAAN SOAL URAIAN',
        subtitle: `Ujian: ${examTitle}`,
        columns: ['No', 'Nama Peserta', 'Kelas', 'Skor Objektif', 'Skor Uraian', 'Status Koreksi'],
        rows: filteredSessions.map((s, idx) => [
          idx + 1,
          s.studentName,
          s.className,
          s.objectiveScore,
          s.essayScore,
          s.gradingStatus === 'completed' ? 'Selesai Dinilai' : 'Menunggu Koreksi Uraian',
        ]),
      };
    }

    if (reportType === 'analisis_jawaban' || reportType === 'analisis_butir') {
      return {
        fileNameBase: baseName,
        title:
          reportType === 'analisis_butir'
            ? 'LAPORAN ANALISIS BUTIR SOAL'
            : 'LAPORAN ANALISIS JAWABAN PESERTA',
        subtitle: `Ujian: ${examTitle}`,
        columns: ['No', 'Nama Peserta', 'Kelas', 'Butir Terjawab', 'Skor Diperoleh', 'Nilai'],
        rows: filteredSessions.map((s, idx) => [
          idx + 1,
          s.studentName,
          s.className,
          `${Object.keys(s.answers || {}).length} / ${s.questionOrder?.length || 0}`,
          `${s.totalScore} / ${s.maxScore}`,
          s.finalGrade,
        ]),
      };
    }

    if (reportType === 'rekap_sekolah') {
      return {
        fileNameBase: baseName,
        title: 'REKAPITULASI ASESMEN SMP NEGERI 2 DARMARAJA',
        subtitle: 'Ringkasan Pelaksanaan Seluruh Ujian Terpublikasi',
        columns: ['Judul Ujian', 'Mata Pelajaran', 'Status', 'Total Peserta Selesai', 'Rata-rata Nilai'],
        rows: exams.map((ex) => {
          const exSess = sessions.filter((s) => s.examId === ex.id && s.status !== 'in_progress');
          const avg =
            exSess.length > 0
              ? Number((exSess.reduce((a, b) => a + (b.finalGrade || 0), 0) / exSess.length).toFixed(2))
              : 0;
          return [ex.title, ex.subjectName, ex.status.toUpperCase(), exSess.length, avg];
        }),
      };
    }

    // Default: rekap_nilai
    return {
      fileNameBase: baseName,
      title: 'REKAPITULASI NILAI HASIL ASESMEN',
      subtitle: `Ujian: ${examTitle} · Kelas: ${selectedClass}`,
      columns: ['No', 'No. Peserta', 'Nama Peserta', 'Kelas', 'Objektif', 'Uraian', 'Nilai Akhir'],
      rows: filteredSessions.map((s, idx) => [
        idx + 1,
        s.participantNumber || '-',
        s.studentName,
        s.className,
        s.objectiveScore,
        s.essayScore,
        s.finalGrade,
      ]),
    };
  }, [reportType, selectedExam, selectedExamId, selectedClass, filteredSessions, filteredStudents, exams, sessions]);

  const fullExportConfig: ReportTableExportConfig = useMemo(
    () => ({
      ...exportConfig,
      principalName: schoolProfile?.principalName || '',
      principalNip: schoolProfile?.principalNip || '',
    }),
    [exportConfig, schoolProfile?.principalName, schoolProfile?.principalNip]
  );

  const handleDirectPrint = async () => {
    setPrinting(true);
    setPrintNotice('');
    try {
      const res = await printReportDirect(fullExportConfig);
      if (res.possiblyBlockedByEmbed) {
        setPrintNotice(
          'Jika dialog cetak browser diblokir oleh mode pratinjau iframe, buka aplikasi di tab baru atau gunakan tombol Unduh PDF Siap Cetak di samping.'
        );
      }
    } catch {
      setPrintNotice('Gagal membuka dialog cetak. Gunakan PDF Siap Cetak sebagai alternatif.');
    } finally {
      setPrinting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="no-print bg-white border border-slate-200 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <select
            value={reportType}
            onChange={(e) => setReportType(e.target.value as ReportKind)}
            className="px-3.5 py-2 text-sm font-semibold border border-slate-300 rounded-lg bg-white text-[#0B1F3A]"
          >
            {REPORT_TYPES.map((rt) => (
              <option key={rt.id} value={rt.id}>{rt.label}</option>
            ))}
          </select>

          <select
            value={selectedExamId}
            onChange={(e) => setSelectedExamId(e.target.value)}
            className="px-3.5 py-2 text-sm border border-slate-300 rounded-lg bg-white"
          >
            <option value="ALL">Semua Ujian</option>
            {exams.map((ex) => (
              <option key={ex.id} value={ex.id}>{ex.title}</option>
            ))}
          </select>

          <select
            value={selectedClass}
            onChange={(e) => setSelectedClass(e.target.value)}
            className="px-3.5 py-2 text-sm border border-slate-300 rounded-lg bg-white"
          >
            <option value="ALL">Semua Kelas</option>
            {classes.map((c) => (
              <option key={c.id} value={c.name}>{c.name}</option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => exportReportToPdf(fullExportConfig)}
            className="px-3.5 py-2 rounded-lg bg-[#0B1F3A] text-white text-xs font-semibold flex items-center gap-1.5 hover:bg-[#16345E]"
          >
            <FileDown className="w-3.5 h-3.5" /> PDF
          </button>
          <button
            type="button"
            onClick={() => exportReportToDocx(fullExportConfig)}
            className="px-3.5 py-2 rounded-lg bg-[#1D4ED8] text-white text-xs font-semibold flex items-center gap-1.5 hover:bg-[#1E40AF]"
          >
            <FileText className="w-3.5 h-3.5" /> DOCX
          </button>
          <button
            type="button"
            onClick={() => exportReportToXlsx(fullExportConfig)}
            className="px-3.5 py-2 rounded-lg bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1.5 hover:bg-emerald-800"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" /> XLSX
          </button>
          <button
            type="button"
            disabled={printing}
            onClick={handleDirectPrint}
            className="px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-[#0B1F3A] text-xs font-semibold flex items-center gap-1.5 hover:bg-slate-50 disabled:opacity-60"
          >
            <Printer className="w-3.5 h-3.5" /> {printing ? 'Menyiapkan...' : 'Cetak'}
          </button>
        </div>
      </div>

      {printNotice && (
        <div className="no-print p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex flex-wrap items-center justify-between gap-3">
          <span className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{printNotice}</span>
          </span>
          <button
            type="button"
            onClick={() => exportReportToPdf(fullExportConfig, { autoPrint: true })}
            className="px-3 py-1.5 rounded-lg bg-[#0B1F3A] text-white font-semibold"
          >
            Unduh PDF Siap Cetak
          </button>
        </div>
      )}

      {/* Printable Preview Sheet */}
      <div className="print-sheet bg-white border border-slate-200 rounded-xl p-8 space-y-6">
        <div className="flex items-center gap-4 border-b-2 border-[#0B1F3A] pb-4">
          <img
            src="/assets/aistudio/SPENDURA_3D_a89b2c2f.png"
            alt="Logo Resmi SMP Negeri 2 Darmaraja"
            className="w-16 h-18 object-contain shrink-0"
          />
          <div className="flex-1 text-center sm:pr-16 space-y-1">
            <div className="text-xs font-semibold tracking-wider text-slate-600">
              PEMERINTAH KABUPATEN SUMEDANG · DINAS PENDIDIKAN
            </div>
            <div className="text-xl font-bold text-[#0B1F3A]">SMP NEGERI 2 DARMARAJA</div>
            <div className="text-xs text-slate-600">
              Jalan Pataruman, Desa Neglasari, Kecamatan Darmaraja, Kabupaten Sumedang, Provinsi Jawa Barat
            </div>
          </div>
        </div>

        <div>
          <h2 className="text-base font-bold text-[#0B1F3A]">{fullExportConfig.title}</h2>
          {fullExportConfig.subtitle && (
            <p className="text-xs text-slate-600 mt-0.5">{fullExportConfig.subtitle}</p>
          )}
        </div>

        <div className="overflow-x-auto border border-slate-200 rounded-lg">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-[#0B1F3A]">
              <tr>
                {fullExportConfig.columns.map((col) => (
                  <th key={col} className="py-2.5 px-3 font-semibold">{col}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {fullExportConfig.rows.length === 0 ? (
                <tr>
                  <td colSpan={fullExportConfig.columns.length} className="py-8 text-center text-slate-500">
                    Belum ada data yang tersedia untuk jenis laporan ini.
                  </td>
                </tr>
              ) : (
                fullExportConfig.rows.map((row, idx) => (
                  <tr key={idx}>
                    {row.map((cell, cIdx) => (
                      <td key={cIdx} className="py-2.5 px-3 tabular-nums">
                        {cell}
                      </td>
                    ))}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="pt-8 flex justify-end text-xs text-slate-700">
          <div className="w-64 space-y-12 text-left">
            <div>
              <div>Darmaraja, ............................ 20....</div>
              <div>Mengetahui / Pengawas Asesmen,</div>
            </div>
            <div>
              <div className="font-semibold">
                {fullExportConfig.principalName?.trim() || '( ........................................ )'}
              </div>
              <div>
                {fullExportConfig.principalNip?.trim()
                  ? `NIP. ${fullExportConfig.principalNip.trim()}`
                  : 'NIP. .....................................'}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
