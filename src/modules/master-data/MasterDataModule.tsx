import React, { useState } from 'react';
import {
  AlertTriangle,
  Building2,
  Check,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import {
  getSchoolProfile,
  logActivity,
  makeSafeId,
  saveAcademicYear,
  saveSchoolClass,
  saveSchoolProfile,
  saveSemester,
  saveStudent,
  saveStudentsBatch,
  saveSubject,
  saveTeacher,
  saveTeachersBatch,
  updateUserRole,
} from '../../services/firestoreData';
import { apiFetch } from '../../services/apiClient';
import {
  downloadStudentTemplateCsv,
  downloadStudentTemplateXlsx,
  downloadTeacherTemplateCsv,
  downloadTeacherTemplateXlsx,
  parseStudentImportBuffer,
  parseTeacherImportBuffer,
  StudentImportPreviewRow,
  TeacherImportPreviewRow,
} from '../../utils/masterImport';
import {
  AcademicYear,
  SchoolClass,
  SchoolProfile,
  Semester,
  Student,
  Subject,
  Teacher,
  UserAccount,
  UserRole,
} from '../../types/sipena';

interface MasterDataModuleProps {
  authMode?: 'cloud' | 'lan';
  currentUserUid: string;
  schoolProfile: SchoolProfile | null;
  academicYears: AcademicYear[];
  semesters: Semester[];
  classes: SchoolClass[];
  subjects: Subject[];
  teachers: Teacher[];
  students: Student[];
  users: UserAccount[];
  onReload: () => Promise<void>;
}

export const MasterDataModule: React.FC<MasterDataModuleProps> = ({
  authMode = 'cloud',
  currentUserUid,
  schoolProfile,
  academicYears,
  semesters,
  classes,
  subjects,
  teachers,
  students,
  users,
  onReload,
}) => {
  const [tab, setTab] = useState<'sekolah' | 'akademik' | 'guru' | 'siswa' | 'akses'>('sekolah');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');

  // School profile form
  const [schoolName, setSchoolName] = useState(schoolProfile?.name || 'SMP NEGERI 2 DARMARAJA');
  const [npsn, setNpsn] = useState(schoolProfile?.npsn || '');
  const [address, setAddress] = useState(
    schoolProfile?.address ||
      'Jalan Pataruman, Desa Neglasari, Kecamatan Darmaraja, Kabupaten Sumedang, Provinsi Jawa Barat'
  );
  const [principalName, setPrincipalName] = useState(schoolProfile?.principalName || '');
  const [principalNip, setPrincipalNip] = useState(schoolProfile?.principalNip || '');

  // Academic inputs & editing state
  const [newYearName, setNewYearName] = useState('2026/2027');
  const [editingYearId, setEditingYearId] = useState<string | null>(null);
  const [editYearName, setEditYearName] = useState('');
  const [editYearActive, setEditYearActive] = useState(true);

  const [newSemName, setNewSemName] = useState('Genap');
  const [newSemYearId, setNewSemYearId] = useState(academicYears[0]?.id || '');
  const [editingSemId, setEditingSemId] = useState<string | null>(null);
  const [editSemName, setEditSemName] = useState('');
  const [editSemYearId, setEditSemYearId] = useState('');
  const [editSemActive, setEditSemActive] = useState(true);

  const [newClassName, setNewClassName] = useState('');
  const [newClassGrade, setNewClassGrade] = useState<'VII' | 'VIII' | 'IX'>('VII');
  const [editingClassId, setEditingClassId] = useState<string | null>(null);
  const [editClassName, setEditClassName] = useState('');
  const [editClassGrade, setEditClassGrade] = useState<'VII' | 'VIII' | 'IX'>('VII');

  const [newSubjCode, setNewSubjCode] = useState('');
  const [newSubjName, setNewSubjName] = useState('');
  const [newSubjGrade, setNewSubjGrade] = useState('VII-IX');
  const [editingSubjId, setEditingSubjId] = useState<string | null>(null);
  const [editSubjCode, setEditSubjCode] = useState('');
  const [editSubjName, setEditSubjName] = useState('');
  const [editSubjGrade, setEditSubjGrade] = useState('VII-IX');

  // Teacher inputs & editing state
  const [editingTeacherId, setEditingTeacherId] = useState<string | null>(null);
  const [tName, setTName] = useState('');
  const [tNip, setTNip] = useState('');
  const [tEmail, setTEmail] = useState('');
  const [tSubjects, setTSubjects] = useState('');
  const [tActive, setTActive] = useState(true);
  const [teacherSearch, setTeacherSearch] = useState('');
  const [confirmDeleteTeacherId, setConfirmDeleteTeacherId] = useState<string | null>(null);

  // Student inputs & editing state
  const [editingStudentId, setEditingStudentId] = useState<string | null>(null);
  const [sPartNum, setSPartNum] = useState('');
  const [sNisn, setSNisn] = useState('');
  const [sNis, setSNis] = useState('');
  const [sName, setSName] = useState('');
  const [sClass, setSClass] = useState(classes[0]?.name || 'VII-A');
  const [sGender, setSGender] = useState<'L' | 'P'>('L');
  const [sActive, setSActive] = useState(true);
  const [studentSearch, setStudentSearch] = useState('');
  const [studentClassFilter, setStudentClassFilter] = useState('ALL');
  const [confirmDeleteStudentId, setConfirmDeleteStudentId] = useState<string | null>(null);

  // Bulk Template Import state (Guru & Peserta)
  const [teacherImportRows, setTeacherImportRows] = useState<TeacherImportPreviewRow[]>([]);
  const [teacherFileName, setTeacherFileName] = useState('');
  const [overwriteTeachers, setOverwriteTeachers] = useState(false);

  const [studentImportRows, setStudentImportRows] = useState<StudentImportPreviewRow[]>([]);
  const [studentFileName, setStudentFileName] = useState('');
  const [overwriteStudents, setOverwriteStudents] = useState(false);

  const handleSaveSchool = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMessage('');
    try {
      await saveSchoolProfile({
        name: schoolName.trim(),
        npsn: npsn.trim(),
        address: address.trim(),
        village: 'Neglasari',
        district: 'Darmaraja',
        regency: 'Kabupaten Sumedang',
        province: 'Jawa Barat',
        principalName: principalName.trim(),
        principalNip: principalNip.trim(),
        principalSignatureUrl: schoolProfile?.principalSignatureUrl || '',
        schoolStampUrl: schoolProfile?.schoolStampUrl || '',
      });
      await getSchoolProfile();
      await onReload();
      setMessage('Profil resmi sekolah berhasil disimpan.');
    } finally {
      setSaving(false);
    }
  };

  const handleAddYear = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newYearName.trim()) return;
    setSaving(true);
    setMessage('');
    try {
      await saveAcademicYear({
        name: newYearName.trim(),
        isActive: true,
        createdBy: currentUserUid,
      });
      await onReload();
      setMessage('Tahun pelajaran berhasil ditambahkan.');
    } catch (err: any) {
      setMessage(err?.message || 'Gagal menambah tahun pelajaran.');
    } finally {
      setSaving(false);
    }
  };

  const startEditYear = (y: AcademicYear) => {
    setEditingYearId(y.id);
    setEditYearName(y.name);
    setEditYearActive(Boolean(y.isActive));
  };

  const handleSaveEditYear = async (y: AcademicYear) => {
    if (!editYearName.trim()) return;
    setSaving(true);
    setMessage('');
    try {
      await saveAcademicYear(
        {
          name: editYearName.trim(),
          isActive: editYearActive,
          startDate: y.startDate || '',
          endDate: y.endDate || '',
          createdBy: y.createdBy || currentUserUid,
        },
        y.id
      );
      setEditingYearId(null);
      await onReload();
      setMessage(`Tahun pelajaran "${editYearName.trim()}" berhasil diperbarui.`);
    } catch (err: any) {
      setMessage(err?.message || 'Gagal memperbarui tahun pelajaran.');
    } finally {
      setSaving(false);
    }
  };

  const handleAddSemester = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetYearId = newSemYearId || academicYears[0]?.id;
    if (!targetYearId) {
      setMessage('Tambahkan tahun pelajaran terlebih dahulu.');
      return;
    }
    if (!newSemName.trim()) return;
    setSaving(true);
    setMessage('');
    try {
      await saveSemester({
        academicYearId: targetYearId,
        name: newSemName.trim(),
        isActive: true,
        createdBy: currentUserUid,
      });
      await onReload();
      setMessage('Semester berhasil ditambahkan.');
    } catch (err: any) {
      setMessage(err?.message || 'Gagal menambah semester.');
    } finally {
      setSaving(false);
    }
  };

  const startEditSemester = (s: Semester) => {
    setEditingSemId(s.id);
    setEditSemName(s.name);
    setEditSemYearId(s.academicYearId || academicYears[0]?.id || '');
    setEditSemActive(Boolean(s.isActive));
  };

  const handleSaveEditSemester = async (s: Semester) => {
    if (!editSemName.trim()) return;
    setSaving(true);
    setMessage('');
    try {
      await saveSemester(
        {
          academicYearId: editSemYearId || s.academicYearId || academicYears[0]?.id || 'ta-2026-2027',
          name: editSemName.trim(),
          isActive: editSemActive,
          createdBy: s.createdBy || currentUserUid,
        },
        s.id
      );
      setEditingSemId(null);
      await onReload();
      setMessage(`Semester "${editSemName.trim()}" berhasil diperbarui.`);
    } catch (err: any) {
      setMessage(err?.message || 'Gagal memperbarui semester.');
    } finally {
      setSaving(false);
    }
  };

  const handleAddClass = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newClassName.trim()) return;
    setSaving(true);
    setMessage('');
    try {
      await saveSchoolClass({
        name: newClassName.trim(),
        gradeLevel: newClassGrade,
        academicYearId: academicYears[0]?.id || 'ta-2026-2027',
        deleted: false,
      });
      setNewClassName('');
      await onReload();
      setMessage('Kelas berhasil disimpan.');
    } catch (err: any) {
      setMessage(err?.message || 'Gagal menyimpan kelas.');
    } finally {
      setSaving(false);
    }
  };

  const startEditClass = (c: SchoolClass) => {
    setEditingClassId(c.id);
    setEditClassName(c.name);
    setEditClassGrade(c.gradeLevel);
  };

  const handleSaveEditClass = async (c: SchoolClass) => {
    if (!editClassName.trim()) return;
    setSaving(true);
    setMessage('');
    try {
      await saveSchoolClass(
        {
          name: editClassName.trim(),
          gradeLevel: editClassGrade,
          academicYearId: c.academicYearId || academicYears[0]?.id || 'ta-2026-2027',
          homeroomTeacherName: c.homeroomTeacherName || '',
          deleted: false,
        },
        c.id
      );
      setEditingClassId(null);
      await onReload();
      setMessage(`Kelas "${editClassName.trim()}" berhasil diperbarui.`);
    } catch (err: any) {
      setMessage(err?.message || 'Gagal memperbarui kelas.');
    } finally {
      setSaving(false);
    }
  };

  const handleArchiveClass = async (c: SchoolClass) => {
    setSaving(true);
    setMessage('');
    try {
      await saveSchoolClass({ ...c, deleted: true }, c.id);
      await onReload();
      setMessage(`Kelas "${c.name}" diarsipkan.`);
    } catch (err: any) {
      setMessage(err?.message || 'Gagal mengarsipkan kelas.');
    } finally {
      setSaving(false);
    }
  };

  const handleAddSubject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSubjCode.trim() || !newSubjName.trim()) return;
    setSaving(true);
    setMessage('');
    try {
      await saveSubject({
        code: newSubjCode.trim().toUpperCase(),
        name: newSubjName.trim(),
        gradeLevel: newSubjGrade.trim() || 'VII-IX',
        deleted: false,
      });
      setNewSubjCode('');
      setNewSubjName('');
      await onReload();
      setMessage('Mata pelajaran berhasil disimpan.');
    } catch (err: any) {
      setMessage(err?.message || 'Gagal menyimpan mata pelajaran.');
    } finally {
      setSaving(false);
    }
  };

  const startEditSubject = (s: Subject) => {
    setEditingSubjId(s.id);
    setEditSubjCode(s.code);
    setEditSubjName(s.name);
    setEditSubjGrade(s.gradeLevel || 'VII-IX');
  };

  const handleSaveEditSubject = async (s: Subject) => {
    if (!editSubjCode.trim() || !editSubjName.trim()) return;
    setSaving(true);
    setMessage('');
    try {
      await saveSubject(
        {
          code: editSubjCode.trim().toUpperCase(),
          name: editSubjName.trim(),
          gradeLevel: editSubjGrade.trim() || 'VII-IX',
          deleted: false,
        },
        s.id
      );
      setEditingSubjId(null);
      await onReload();
      setMessage(`Mata pelajaran "${editSubjName.trim()}" berhasil diperbarui.`);
    } catch (err: any) {
      setMessage(err?.message || 'Gagal memperbarui mata pelajaran.');
    } finally {
      setSaving(false);
    }
  };

  const handleArchiveSubject = async (s: Subject) => {
    setSaving(true);
    setMessage('');
    try {
      await saveSubject({ ...s, deleted: true }, s.id);
      await onReload();
      setMessage(`Mata pelajaran "${s.name}" diarsipkan.`);
    } catch (err: any) {
      setMessage(err?.message || 'Gagal mengarsipkan mata pelajaran.');
    } finally {
      setSaving(false);
    }
  };

  const resetTeacherForm = () => {
    setEditingTeacherId(null);
    setTName('');
    setTNip('');
    setTEmail('');
    setTSubjects('');
    setTActive(true);
  };

  const startEditTeacher = (t: Teacher) => {
    setEditingTeacherId(t.id);
    setTName(t.fullName);
    setTNip(t.nip || '');
    setTEmail(t.email || '');
    setTSubjects((t.subjectNames || []).join(', '));
    setTActive(t.active);
    setConfirmDeleteTeacherId(null);
  };

  const handleSaveTeacherForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tName.trim()) return;
    setSaving(true);
    setMessage('');
    try {
      const existing = editingTeacherId
        ? teachers.find((item) => item.id === editingTeacherId)
        : undefined;
      const payload: Omit<Teacher, 'id'> = {
        userId: existing?.userId || '',
        fullName: tName.trim(),
        nip: tNip.trim(),
        email: tEmail.trim(),
        subjectNames: tSubjects
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        active: tActive,
        deleted: false,
      };

      if (authMode === 'lan') {
        const docId = editingTeacherId || makeSafeId('tch');
        await apiFetch('/api/lan/sync-teachers', {
          method: 'POST',
          body: JSON.stringify({ teachers: [{ id: docId, ...payload }] }),
        });
      } else {
        await saveTeacher(payload, editingTeacherId || undefined);
      }

      const wasEditing = Boolean(editingTeacherId);
      resetTeacherForm();
      await onReload();
      setMessage(
        wasEditing
          ? `Data guru "${payload.fullName}" berhasil diperbarui.`
          : 'Data guru berhasil disimpan.'
      );
    } catch (err: any) {
      setMessage(err?.message || 'Gagal menyimpan data guru.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteTeacher = async (t: Teacher) => {
    setSaving(true);
    setMessage('');
    try {
      const payload: Omit<Teacher, 'id'> = {
        userId: t.userId || '',
        nip: t.nip || '',
        fullName: t.fullName,
        email: t.email || '',
        subjectNames: t.subjectNames || [],
        active: false,
        deleted: true,
      };
      if (authMode === 'lan') {
        await apiFetch('/api/lan/sync-teachers', {
          method: 'POST',
          body: JSON.stringify({ teachers: [{ id: t.id, ...payload }] }),
        });
      } else {
        await saveTeacher(payload, t.id);
      }
      if (editingTeacherId === t.id) resetTeacherForm();
      setConfirmDeleteTeacherId(null);
      await onReload();
      setMessage(`Data guru "${t.fullName}" telah dihapus dari daftar aktif.`);
    } catch (err: any) {
      setMessage(err?.message || 'Gagal menghapus data guru.');
    } finally {
      setSaving(false);
    }
  };

  const resetStudentForm = () => {
    setEditingStudentId(null);
    setSPartNum('');
    setSNisn('');
    setSNis('');
    setSName('');
    setSClass(classes[0]?.name || 'VII-A');
    setSGender('L');
    setSActive(true);
  };

  const startEditStudent = (s: Student) => {
    setEditingStudentId(s.id);
    setSPartNum(s.participantNumber);
    setSNisn(s.nisn || '');
    setSNis(s.nis || '');
    setSName(s.fullName);
    setSClass(s.className || classes[0]?.name || 'VII-A');
    setSGender(s.gender === 'P' ? 'P' : 'L');
    setSActive(s.active);
    setConfirmDeleteStudentId(null);
  };

  const handleSaveStudentForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sPartNum.trim() || !sName.trim()) return;
    setSaving(true);
    setMessage('');
    try {
      const existing = editingStudentId
        ? students.find((item) => item.id === editingStudentId)
        : undefined;
      const matchedClass = classes.find(
        (c) => c.name.toLowerCase() === (sClass || '').trim().toLowerCase()
      );
      const payload: Omit<Student, 'id'> = {
        userId: existing?.userId || '',
        participantNumber: sPartNum.trim(),
        nisn: sNisn.trim(),
        nis: sNis.trim(),
        fullName: sName.trim(),
        classId: matchedClass?.id || existing?.classId || '',
        className: sClass || 'VII-A',
        gender: sGender,
        active: sActive,
        deleted: false,
      };

      let savedId = editingStudentId || '';
      if (authMode === 'lan') {
        savedId = savedId || makeSafeId('stu');
        await apiFetch('/api/lan/sync-students', {
          method: 'POST',
          body: JSON.stringify({ students: [{ id: savedId, ...payload }] }),
        });
      } else {
        savedId = (await saveStudent(payload, editingStudentId || undefined)) || savedId;
        await apiFetch('/api/lan/sync-students', {
          method: 'POST',
          body: JSON.stringify({ students: [{ id: savedId, ...payload }] }),
        }).catch(() => undefined);
      }

      const wasEditing = Boolean(editingStudentId);
      resetStudentForm();
      await onReload();
      setMessage(
        wasEditing
          ? `Data peserta "${payload.fullName}" berhasil diperbarui.`
          : 'Data peserta didik berhasil disimpan.'
      );
    } catch (err: any) {
      setMessage(err?.message || 'Gagal menyimpan data peserta didik.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteStudent = async (s: Student) => {
    setSaving(true);
    setMessage('');
    try {
      const payload: Omit<Student, 'id'> = {
        userId: s.userId || '',
        nis: s.nis || '',
        nisn: s.nisn || '',
        participantNumber: s.participantNumber,
        fullName: s.fullName,
        classId: s.classId || '',
        className: s.className,
        gender: s.gender || 'L',
        active: false,
        deleted: true,
      };
      if (authMode === 'lan') {
        await apiFetch('/api/lan/sync-students', {
          method: 'POST',
          body: JSON.stringify({ students: [{ id: s.id, ...payload }] }),
        });
      } else {
        await saveStudent(payload, s.id);
        await apiFetch('/api/lan/sync-students', {
          method: 'POST',
          body: JSON.stringify({ students: [{ id: s.id, ...payload }] }),
        }).catch(() => undefined);
      }
      if (editingStudentId === s.id) resetStudentForm();
      setConfirmDeleteStudentId(null);
      await onReload();
      setMessage(`Data peserta "${s.fullName}" telah dihapus dari daftar aktif.`);
    } catch (err: any) {
      setMessage(err?.message || 'Gagal menghapus data peserta.');
    } finally {
      setSaving(false);
    }
  };

  const handleSyncStudentsToLan = async () => {
    setSaving(true);
    setMessage('');
    try {
      const res = await apiFetch<{ ok: boolean; count: number }>('/api/lan/sync-students', {
        method: 'POST',
        body: JSON.stringify({ students }),
      });
      setMessage(`${res.count} data peserta didik disinkronkan ke server LAN sekolah.`);
    } catch (err: any) {
      setMessage(err?.message || 'Gagal sinkronisasi ke server LAN.');
    } finally {
      setSaving(false);
    }
  };

  const handleTeacherFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setMessage('');
    try {
      const buf = await file.arrayBuffer();
      const parsed = parseTeacherImportBuffer(buf, teachers);
      setTeacherFileName(file.name);
      setTeacherImportRows(parsed);
      if (parsed.length === 0) {
        setMessage('File template guru tidak berisi baris data.');
      }
    } catch (err: any) {
      setMessage(err?.message || 'Gagal membaca file template data guru.');
    }
  };

  const handleCommitTeacherImport = async () => {
    const targetRows = teacherImportRows.filter(
      (r) => r.status === 'new' || (overwriteTeachers && r.status === 'duplicate')
    );
    if (targetRows.length === 0) {
      setMessage('Tidak ada baris data guru yang memenuhi syarat untuk diimpor.');
      return;
    }
    setSaving(true);
    setMessage('');
    try {
      const entries = targetRows.map((r) => ({
        id: r.status === 'duplicate' ? r.matchedTeacherId : makeSafeId('tch'),
        data: {
          fullName: r.data.fullName,
          nip: r.data.nip,
          email: r.data.email,
          subjectNames: r.data.subjectNames,
          active: r.data.active,
          deleted: false,
        },
      }));

      if (authMode === 'lan') {
        const lanPayload: Teacher[] = entries.map((item) => ({
          id: item.id!,
          ...item.data,
        }));
        await apiFetch('/api/lan/sync-teachers', {
          method: 'POST',
          body: JSON.stringify({ teachers: lanPayload }),
        });
      } else {
        await saveTeachersBatch(entries);
        await logActivity(
          'import_teachers',
          'teachers',
          'batch',
          `Impor massal ${entries.length} data guru dari template (${teacherFileName}).`
        );
      }

      setTeacherImportRows([]);
      setTeacherFileName('');
      await onReload();
      setMessage(`${entries.length} data guru berhasil diimpor ke sistem.`);
    } catch (err: any) {
      setMessage(err?.message || 'Gagal menyimpan hasil impor data guru.');
    } finally {
      setSaving(false);
    }
  };

  const handleStudentFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setMessage('');
    try {
      const buf = await file.arrayBuffer();
      const parsed = parseStudentImportBuffer(buf, students, classes);
      setStudentFileName(file.name);
      setStudentImportRows(parsed);
      if (parsed.length === 0) {
        setMessage('File template peserta tidak berisi baris data.');
      }
    } catch (err: any) {
      setMessage(err?.message || 'Gagal membaca file template data peserta.');
    }
  };

  const handleCommitStudentImport = async () => {
    const targetRows = studentImportRows.filter(
      (r) => r.status === 'new' || (overwriteStudents && r.status === 'duplicate')
    );
    if (targetRows.length === 0) {
      setMessage('Tidak ada baris data peserta yang memenuhi syarat untuk diimpor.');
      return;
    }
    setSaving(true);
    setMessage('');
    try {
      const entries = targetRows.map((r) => ({
        id: r.status === 'duplicate' ? r.matchedStudentId : makeSafeId('stu'),
        data: {
          participantNumber: r.data.participantNumber,
          nisn: r.data.nisn,
          nis: r.data.nis,
          fullName: r.data.fullName,
          classId: r.data.classId || '',
          className: r.data.className,
          gender: r.data.gender,
          active: r.data.active,
          deleted: false,
        },
      }));

      let savedList: Student[] = [];
      if (authMode === 'lan') {
        savedList = entries.map((item) => ({ id: item.id!, ...item.data }));
        await apiFetch('/api/lan/sync-students', {
          method: 'POST',
          body: JSON.stringify({ students: savedList }),
        });
      } else {
        savedList = await saveStudentsBatch(entries);
        await logActivity(
          'import_students',
          'students',
          'batch',
          `Impor massal ${entries.length} data peserta didik dari template (${studentFileName}).`
        );
        // Best-effort auto-sync to local LAN store if active
        await apiFetch('/api/lan/sync-students', {
          method: 'POST',
          body: JSON.stringify({ students: savedList }),
        }).catch(() => undefined);
      }

      setStudentImportRows([]);
      setStudentFileName('');
      await onReload();
      setMessage(`${entries.length} data peserta didik berhasil diimpor.`);
    } catch (err: any) {
      setMessage(err?.message || 'Gagal menyimpan hasil impor data peserta didik.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-200/70 rounded-xl">
          {[
            { id: 'sekolah', label: 'Identitas Sekolah' },
            { id: 'akademik', label: 'Tahun, Kelas & Mapel' },
            { id: 'guru', label: `Guru (${teachers.length})` },
            { id: 'siswa', label: `Peserta Didik (${students.length})` },
            { id: 'akses', label: `Hak Akses (${users.length})` },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id as any)}
              className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                tab === item.id
                  ? 'bg-[#0B1F3A] text-white'
                  : 'text-slate-700 hover:text-[#0B1F3A]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={handleSyncStudentsToLan}
          disabled={saving}
          className="px-4 py-2 rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs font-semibold flex items-center gap-2 transition-colors whitespace-nowrap"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Sinkronkan Peserta ke Server LAN</span>
        </button>
      </div>

      {message && (
        <div className="p-3.5 rounded-xl bg-blue-50 border border-blue-200 text-xs text-[#0B1F3A] font-medium">
          {message}
        </div>
      )}

      {tab === 'sekolah' && (
        <form onSubmit={handleSaveSchool} className="bg-white border border-slate-200 rounded-xl p-6 space-y-5 max-w-3xl">
          <div className="flex items-center gap-2.5 text-base font-bold text-[#0B1F3A]">
            <Building2 className="w-5 h-5 text-[#1D4ED8]" />
            <span>Identitas Resmi Sekolah</span>
          </div>
          <p className="text-xs text-slate-600">
            Data kepala sekolah dan NIP dibiarkan kosong sampai diisi resmi oleh Administrator untuk digunakan pada kop berita acara dan laporan.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Nama Sekolah</label>
              <input
                type="text"
                required
                value={schoolName}
                onChange={(e) => setSchoolName(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">NPSN</label>
              <input
                type="text"
                value={npsn}
                onChange={(e) => setNpsn(e.target.value)}
                placeholder="Isi NPSN resmi"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Alamat Lengkap</label>
            <textarea
              rows={2}
              required
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Nama Kepala Sekolah (Opsional)</label>
              <input
                type="text"
                value={principalName}
                onChange={(e) => setPrincipalName(e.target.value)}
                placeholder="Diisi oleh Administrator"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">NIP Kepala Sekolah (Opsional)</label>
              <input
                type="text"
                value={principalNip}
                onChange={(e) => setPrincipalNip(e.target.value)}
                placeholder="Diisi oleh Administrator"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono"
              />
            </div>
          </div>
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2.5 bg-[#0B1F3A] text-white text-sm font-semibold rounded-lg hover:bg-[#16345E] transition-colors"
          >
            {saving ? 'Menyimpan...' : 'Simpan Identitas Sekolah'}
          </button>
        </form>
      )}

      {tab === 'akademik' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Tahun Pelajaran & Semester */}
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
            <h3 className="text-sm font-bold text-[#0B1F3A]">Tahun Pelajaran & Semester</h3>
            <form onSubmit={handleAddYear} className="flex gap-2">
              <input
                type="text"
                value={newYearName}
                onChange={(e) => setNewYearName(e.target.value)}
                placeholder="2026/2027"
                className="flex-1 px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
              <button
                type="submit"
                disabled={saving}
                className="px-3.5 py-2 bg-[#0B1F3A] text-white text-xs font-semibold rounded-lg whitespace-nowrap"
              >
                + Tahun
              </button>
            </form>
            <form onSubmit={handleAddSemester} className="flex flex-wrap gap-2">
              <select
                value={newSemYearId || academicYears[0]?.id || ''}
                onChange={(e) => setNewSemYearId(e.target.value)}
                className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                {academicYears.length === 0 ? (
                  <option value="">Pilih Tahun</option>
                ) : (
                  academicYears.map((y) => (
                    <option key={y.id} value={y.id}>{y.name}</option>
                  ))
                )}
              </select>
              <input
                type="text"
                value={newSemName}
                onChange={(e) => setNewSemName(e.target.value)}
                placeholder="Ganjil / Genap"
                className="flex-1 min-w-[120px] px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
              <button
                type="submit"
                disabled={saving}
                className="px-3.5 py-2 bg-[#1D4ED8] text-white text-xs font-semibold rounded-lg whitespace-nowrap"
              >
                + Semester
              </button>
            </form>

            <div className="space-y-4 pt-2 border-t border-slate-100">
              <div>
                <p className="text-xs font-semibold text-slate-700 mb-1.5">
                  Daftar Tahun Pelajaran ({academicYears.length})
                </p>
                <div className="divide-y divide-slate-100 text-xs">
                  {academicYears.map((y) => (
                    <div key={y.id} className="py-2">
                      {editingYearId === y.id ? (
                        <div className="flex flex-wrap items-center gap-2">
                          <input
                            type="text"
                            value={editYearName}
                            onChange={(e) => setEditYearName(e.target.value)}
                            className="flex-1 min-w-[120px] px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg"
                          />
                          <select
                            value={editYearActive ? 'active' : 'archived'}
                            onChange={(e) => setEditYearActive(e.target.value === 'active')}
                            className="px-2 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                          >
                            <option value="active">Aktif</option>
                            <option value="archived">Arsip</option>
                          </select>
                          <button
                            type="button"
                            disabled={saving}
                            onClick={() => handleSaveEditYear(y)}
                            className="px-2.5 py-1.5 bg-[#0B1F3A] text-white rounded-lg font-semibold inline-flex items-center gap-1"
                          >
                            <Check className="w-3.5 h-3.5" /> Simpan
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingYearId(null)}
                            className="px-2 py-1.5 border border-slate-300 rounded-lg text-slate-600 inline-flex items-center gap-1"
                          >
                            <X className="w-3.5 h-3.5" /> Batal
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center justify-between gap-2">
                          <div>
                            <span className="font-semibold text-[#0B1F3A]">{y.name}</span>
                            <span
                              className={`ml-2 px-2 py-0.5 rounded text-[11px] font-medium ${
                                y.isActive
                                  ? 'bg-emerald-50 text-emerald-700'
                                  : 'bg-slate-100 text-slate-600'
                              }`}
                            >
                              {y.isActive ? 'Aktif' : 'Arsip'}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => startEditYear(y)}
                            className="px-2.5 py-1 rounded-lg border border-slate-200 hover:bg-slate-50 text-[#1D4ED8] font-semibold inline-flex items-center gap-1"
                          >
                            <Pencil className="w-3 h-3" /> Edit
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <p className="text-xs font-semibold text-slate-700 mb-1.5">
                  Daftar Semester ({semesters.length})
                </p>
                <div className="divide-y divide-slate-100 text-xs">
                  {semesters.map((s) => {
                    const yearObj = academicYears.find((y) => y.id === s.academicYearId);
                    return (
                      <div key={s.id} className="py-2">
                        {editingSemId === s.id ? (
                          <div className="flex flex-wrap items-center gap-2">
                            <input
                              type="text"
                              value={editSemName}
                              onChange={(e) => setEditSemName(e.target.value)}
                              className="flex-1 min-w-[100px] px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg"
                            />
                            <select
                              value={editSemYearId}
                              onChange={(e) => setEditSemYearId(e.target.value)}
                              className="px-2 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                            >
                              {academicYears.map((y) => (
                                <option key={y.id} value={y.id}>{y.name}</option>
                              ))}
                            </select>
                            <select
                              value={editSemActive ? 'active' : 'archived'}
                              onChange={(e) => setEditSemActive(e.target.value === 'active')}
                              className="px-2 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                            >
                              <option value="active">Aktif</option>
                              <option value="archived">Arsip</option>
                            </select>
                            <button
                              type="button"
                              disabled={saving}
                              onClick={() => handleSaveEditSemester(s)}
                              className="px-2.5 py-1.5 bg-[#0B1F3A] text-white rounded-lg font-semibold inline-flex items-center gap-1"
                            >
                              <Check className="w-3.5 h-3.5" /> Simpan
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingSemId(null)}
                              className="px-2 py-1.5 border border-slate-300 rounded-lg text-slate-600 inline-flex items-center gap-1"
                            >
                              <X className="w-3.5 h-3.5" /> Batal
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-center justify-between gap-2">
                            <div>
                              <span className="font-semibold text-[#0B1F3A]">Semester {s.name}</span>
                              {yearObj && (
                                <span className="text-slate-500 ml-1.5">({yearObj.name})</span>
                              )}
                              <span
                                className={`ml-2 px-2 py-0.5 rounded text-[11px] font-medium ${
                                  s.isActive
                                    ? 'bg-emerald-50 text-emerald-700'
                                    : 'bg-slate-100 text-slate-600'
                                }`}
                              >
                                {s.isActive ? 'Aktif' : 'Arsip'}
                              </span>
                            </div>
                            <button
                              type="button"
                              onClick={() => startEditSemester(s)}
                              className="px-2.5 py-1 rounded-lg border border-slate-200 hover:bg-slate-50 text-[#1D4ED8] font-semibold inline-flex items-center gap-1"
                            >
                              <Pencil className="w-3 h-3" /> Edit
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          {/* Kelas & Mata Pelajaran */}
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
            <h3 className="text-sm font-bold text-[#0B1F3A]">Kelas & Mata Pelajaran</h3>
            <form onSubmit={handleAddClass} className="flex gap-2">
              <select
                value={newClassGrade}
                onChange={(e) => setNewClassGrade(e.target.value as 'VII' | 'VIII' | 'IX')}
                className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                <option value="VII">VII</option>
                <option value="VIII">VIII</option>
                <option value="IX">IX</option>
              </select>
              <input
                type="text"
                value={newClassName}
                onChange={(e) => setNewClassName(e.target.value)}
                placeholder="Nama kelas (mis. VII-C)"
                className="flex-1 px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
              <button
                type="submit"
                disabled={saving}
                className="px-3.5 py-2 bg-[#0B1F3A] text-white text-xs font-semibold rounded-lg whitespace-nowrap"
              >
                + Kelas
              </button>
            </form>

            <form onSubmit={handleAddSubject} className="flex flex-wrap gap-2">
              <input
                type="text"
                value={newSubjCode}
                onChange={(e) => setNewSubjCode(e.target.value)}
                placeholder="Kode (IPA)"
                className="w-24 px-3 py-2 text-sm border border-slate-300 rounded-lg uppercase"
              />
              <input
                type="text"
                value={newSubjName}
                onChange={(e) => setNewSubjName(e.target.value)}
                placeholder="Nama Mata Pelajaran"
                className="flex-1 min-w-[140px] px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
              <input
                type="text"
                value={newSubjGrade}
                onChange={(e) => setNewSubjGrade(e.target.value)}
                placeholder="Tingkat"
                className="w-20 px-2.5 py-2 text-sm border border-slate-300 rounded-lg"
              />
              <button
                type="submit"
                disabled={saving}
                className="px-3.5 py-2 bg-[#1D4ED8] text-white text-xs font-semibold rounded-lg whitespace-nowrap"
              >
                + Mapel
              </button>
            </form>

            <div className="space-y-4 text-xs pt-2 border-t border-slate-100">
              <div>
                <p className="font-semibold text-slate-700 mb-1.5">Daftar Kelas ({classes.length})</p>
                <div className="divide-y divide-slate-100 max-h-48 overflow-y-auto pr-1">
                  {classes.map((c) => (
                    <div key={c.id} className="py-1.5">
                      {editingClassId === c.id ? (
                        <div className="flex flex-wrap items-center gap-1.5">
                          <select
                            value={editClassGrade}
                            onChange={(e) => setEditClassGrade(e.target.value as 'VII' | 'VIII' | 'IX')}
                            className="px-2 py-1 border border-slate-300 rounded bg-white"
                          >
                            <option value="VII">VII</option>
                            <option value="VIII">VIII</option>
                            <option value="IX">IX</option>
                          </select>
                          <input
                            type="text"
                            value={editClassName}
                            onChange={(e) => setEditClassName(e.target.value)}
                            className="flex-1 min-w-[90px] px-2 py-1 border border-slate-300 rounded"
                          />
                          <button
                            type="button"
                            disabled={saving}
                            onClick={() => handleSaveEditClass(c)}
                            className="px-2 py-1 bg-[#0B1F3A] text-white rounded font-semibold"
                          >
                            Simpan
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingClassId(null)}
                            className="px-2 py-1 border border-slate-300 rounded text-slate-600"
                          >
                            Batal
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-slate-700">
                            <span className="font-semibold">{c.name}</span> · Tingkat {c.gradeLevel}
                          </span>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => startEditClass(c)}
                              className="px-2 py-0.5 rounded border border-slate-200 hover:bg-slate-50 text-[#1D4ED8] font-semibold inline-flex items-center gap-1"
                            >
                              <Pencil className="w-3 h-3" /> Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => handleArchiveClass(c)}
                              title="Arsipkan Kelas"
                              className="p-1 rounded border border-slate-200 hover:bg-red-50 text-red-600"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <p className="font-semibold text-slate-700 mb-1.5">Daftar Mapel ({subjects.length})</p>
                <div className="divide-y divide-slate-100 max-h-56 overflow-y-auto pr-1">
                  {subjects.map((s) => (
                    <div key={s.id} className="py-1.5">
                      {editingSubjId === s.id ? (
                        <div className="flex flex-wrap items-center gap-1.5">
                          <input
                            type="text"
                            value={editSubjCode}
                            onChange={(e) => setEditSubjCode(e.target.value)}
                            className="w-20 px-2 py-1 border border-slate-300 rounded font-mono uppercase"
                          />
                          <input
                            type="text"
                            value={editSubjName}
                            onChange={(e) => setEditSubjName(e.target.value)}
                            className="flex-1 min-w-[120px] px-2 py-1 border border-slate-300 rounded"
                          />
                          <input
                            type="text"
                            value={editSubjGrade}
                            onChange={(e) => setEditSubjGrade(e.target.value)}
                            placeholder="VII-IX"
                            className="w-16 px-2 py-1 border border-slate-300 rounded"
                          />
                          <button
                            type="button"
                            disabled={saving}
                            onClick={() => handleSaveEditSubject(s)}
                            className="px-2 py-1 bg-[#0B1F3A] text-white rounded font-semibold"
                          >
                            Simpan
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingSubjId(null)}
                            className="px-2 py-1 border border-slate-300 rounded text-slate-600"
                          >
                            Batal
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-slate-700">
                            <span className="font-mono font-semibold text-[#0B1F3A]">{s.code}</span> · {s.name}
                            {s.gradeLevel && <span className="text-slate-400 ml-1">({s.gradeLevel})</span>}
                          </span>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => startEditSubject(s)}
                              className="px-2 py-0.5 rounded border border-slate-200 hover:bg-slate-50 text-[#1D4ED8] font-semibold inline-flex items-center gap-1"
                            >
                              <Pencil className="w-3 h-3" /> Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => handleArchiveSubject(s)}
                              title="Arsipkan Mapel"
                              className="p-1 rounded border border-slate-200 hover:bg-red-50 text-red-600"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {tab === 'guru' && (
        <div className="space-y-6">
          {/* Panel Template & Impor Massal Data Guru */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h3 className="text-sm font-bold text-[#0B1F3A] flex items-center gap-2">
                  <FileSpreadsheet className="w-4 h-4 text-[#1D4ED8]" />
                  <span>Template & Impor Massal Data Guru</span>
                </h3>
                <p className="text-xs text-slate-600 mt-0.5">
                  Unduh template resmi Excel atau CSV, isi daftar guru beserta mata pelajaran, lalu unggah untuk validasi & impor otomatis.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={downloadTeacherTemplateXlsx}
                  className="px-3.5 py-2 rounded-lg border border-slate-300 hover:bg-slate-50 text-xs font-semibold text-[#0B1F3A] flex items-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5 text-[#1D4ED8]" />
                  <span>Template Guru (.xlsx)</span>
                </button>
                <button
                  type="button"
                  onClick={downloadTeacherTemplateCsv}
                  className="px-3.5 py-2 rounded-lg border border-slate-300 hover:bg-slate-50 text-xs font-semibold text-[#0B1F3A] flex items-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5 text-slate-600" />
                  <span>Template CSV (.csv)</span>
                </button>
                <label className="px-4 py-2 rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  <span>Unggah File Guru</span>
                  <input
                    type="file"
                    accept=".xlsx,.xls,.csv"
                    onChange={handleTeacherFileUpload}
                    className="hidden"
                  />
                </label>
              </div>
            </div>

            {teacherImportRows.length > 0 && (
              <div className="border-t border-slate-200 pt-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
                  <div className="flex flex-wrap items-center gap-4">
                    <span className="font-semibold text-[#0B1F3A]">Berkas: {teacherFileName}</span>
                    <span className="text-emerald-700 font-semibold">
                      Baru Valid: {teacherImportRows.filter((r) => r.status === 'new').length}
                    </span>
                    <span className="text-amber-700 font-semibold">
                      Duplikat: {teacherImportRows.filter((r) => r.status === 'duplicate').length}
                    </span>
                    <span className="text-red-700 font-semibold">
                      Tidak Valid: {teacherImportRows.filter((r) => r.status === 'invalid').length}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-3">
                    <label className="flex items-center gap-1.5 text-slate-700">
                      <input
                        type="checkbox"
                        checked={overwriteTeachers}
                        onChange={(e) => setOverwriteTeachers(e.target.checked)}
                      />
                      <span>Perbarui guru yang sudah terdaftar</span>
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setTeacherImportRows([]);
                        setTeacherFileName('');
                      }}
                      className="px-3 py-1.5 rounded-lg border border-slate-300 text-slate-700 font-semibold"
                    >
                      Batal
                    </button>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={handleCommitTeacherImport}
                      className="px-4 py-1.5 rounded-lg bg-[#0B1F3A] text-white font-semibold disabled:opacity-50"
                    >
                      {saving ? 'Mengimpor...' : 'Impor Data Guru'}
                    </button>
                  </div>
                </div>

                <div className="max-h-60 overflow-auto border border-slate-200 rounded-lg">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 sticky top-0">
                      <tr>
                        <th className="py-2 px-3">Baris</th>
                        <th className="py-2 px-3">Nama Guru</th>
                        <th className="py-2 px-3">NIP</th>
                        <th className="py-2 px-3">Mapel</th>
                        <th className="py-2 px-3">Validasi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {teacherImportRows.slice(0, 50).map((row) => (
                        <tr key={row.rowNumber}>
                          <td className="py-2 px-3 font-mono text-slate-500">{row.rowNumber}</td>
                          <td className="py-2 px-3 font-medium">{row.data.fullName || '-'}</td>
                          <td className="py-2 px-3 font-mono">{row.data.nip || '-'}</td>
                          <td className="py-2 px-3">{row.data.subjectNames.join(', ') || '-'}</td>
                          <td className="py-2 px-3">
                            <span
                              className={`inline-flex items-center gap-1 font-semibold ${
                                row.status === 'new'
                                  ? 'text-emerald-700'
                                  : row.status === 'duplicate'
                                  ? 'text-amber-700'
                                  : 'text-red-700'
                              }`}
                            >
                              {row.status === 'new' ? (
                                <CheckCircle2 className="w-3.5 h-3.5" />
                              ) : (
                                <AlertTriangle className="w-3.5 h-3.5" />
                              )}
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

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <form onSubmit={handleSaveTeacherForm} className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-6 space-y-4 h-fit">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-[#0B1F3A] flex items-center gap-2">
                  {editingTeacherId ? (
                    <Pencil className="w-4 h-4 text-[#1D4ED8]" />
                  ) : (
                    <Plus className="w-4 h-4 text-[#1D4ED8]" />
                  )}
                  <span>{editingTeacherId ? 'Edit Data Guru' : 'Tambah Data Guru Manual'}</span>
                </h3>
                {editingTeacherId && (
                  <button
                    type="button"
                    onClick={resetTeacherForm}
                    className="text-xs font-semibold text-slate-500 hover:text-slate-800"
                  >
                    Batal
                  </button>
                )}
              </div>
              <input
                type="text"
                required
                value={tName}
                onChange={(e) => setTName(e.target.value)}
                placeholder="Nama lengkap guru beserta gelar"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
              <input
                type="text"
                value={tNip}
                onChange={(e) => setTNip(e.target.value)}
                placeholder="NIP / NUPTK (opsional)"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono"
              />
              <input
                type="email"
                value={tEmail}
                onChange={(e) => setTEmail(e.target.value)}
                placeholder="Email akun guru (opsional)"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
              <input
                type="text"
                value={tSubjects}
                onChange={(e) => setTSubjects(e.target.value)}
                placeholder="Mata pelajaran (pisahkan koma)"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
              {editingTeacherId && (
                <label className="flex items-center gap-2 text-xs text-slate-700">
                  <input
                    type="checkbox"
                    checked={tActive}
                    onChange={(e) => setTActive(e.target.checked)}
                  />
                  <span>Status Guru Aktif</span>
                </label>
              )}
              <button
                type="submit"
                disabled={saving}
                className="w-full py-2.5 bg-[#0B1F3A] text-white text-sm font-semibold rounded-lg disabled:opacity-50"
              >
                {saving
                  ? 'Menyimpan...'
                  : editingTeacherId
                  ? 'Simpan Perubahan Guru'
                  : 'Simpan Guru'}
              </button>
            </form>

            <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="p-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
                <span className="text-xs font-semibold text-slate-600">
                  Menampilkan {teachers.filter((t) => {
                    const q = teacherSearch.trim().toLowerCase();
                    if (!q) return true;
                    return (
                      t.fullName.toLowerCase().includes(q) ||
                      (t.nip || '').toLowerCase().includes(q) ||
                      (t.subjectNames || []).join(', ').toLowerCase().includes(q)
                    );
                  }).length} dari {teachers.length} guru
                </span>
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2" />
                  <input
                    type="text"
                    value={teacherSearch}
                    onChange={(e) => setTeacherSearch(e.target.value)}
                    placeholder="Cari nama, NIP, mapel..."
                    className="pl-8 pr-3 py-1.5 text-xs border border-slate-300 rounded-lg w-56"
                  />
                </div>
              </div>
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
                  <tr>
                    <th className="py-3 px-4 font-semibold">Nama Guru</th>
                    <th className="py-3 px-4 font-semibold">NIP</th>
                    <th className="py-3 px-4 font-semibold">Mata Pelajaran</th>
                    <th className="py-3 px-4 font-semibold text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {teachers.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="py-8 text-center text-xs text-slate-500">
                        Belum ada data guru terdaftar. Tambahkan manual atau gunakan Template Impor Guru di atas.
                      </td>
                    </tr>
                  ) : (
                    teachers
                      .filter((t) => {
                        const q = teacherSearch.trim().toLowerCase();
                        if (!q) return true;
                        return (
                          t.fullName.toLowerCase().includes(q) ||
                          (t.nip || '').toLowerCase().includes(q) ||
                          (t.subjectNames || []).join(', ').toLowerCase().includes(q)
                        );
                      })
                      .map((t) => (
                        <tr
                          key={t.id}
                          className={`hover:bg-slate-50/60 ${
                            editingTeacherId === t.id ? 'bg-blue-50/60' : ''
                          }`}
                        >
                          <td className="py-2.5 px-4 font-medium">
                            <div>{t.fullName}</div>
                            {t.email && (
                              <div className="text-[11px] text-slate-500">{t.email}</div>
                            )}
                          </td>
                          <td className="py-2.5 px-4 font-mono text-xs text-slate-600">{t.nip || '-'}</td>
                          <td className="py-2.5 px-4 text-xs text-slate-600">
                            {(t.subjectNames || []).join(', ') || '-'}
                          </td>
                          <td className="py-2.5 px-4 text-right whitespace-nowrap">
                            {confirmDeleteTeacherId === t.id ? (
                              <span className="inline-flex items-center gap-1.5 text-xs">
                                <button
                                  type="button"
                                  disabled={saving}
                                  onClick={() => handleDeleteTeacher(t)}
                                  className="px-2 py-1 rounded bg-red-600 text-white font-semibold"
                                >
                                  Hapus
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteTeacherId(null)}
                                  className="px-2 py-1 rounded border border-slate-300 text-slate-600"
                                >
                                  Batal
                                </button>
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => startEditTeacher(t)}
                                  className="px-2.5 py-1 rounded-lg border border-slate-200 hover:bg-white text-xs font-semibold text-[#1D4ED8] inline-flex items-center gap-1"
                                >
                                  <Pencil className="w-3 h-3" /> Edit
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteTeacherId(t.id)}
                                  title="Hapus Data Guru"
                                  className="p-1.5 rounded-lg border border-slate-200 hover:bg-red-50 text-red-600"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </span>
                            )}
                          </td>
                        </tr>
                      ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {tab === 'siswa' && (
        <div className="space-y-6">
          {/* Panel Template & Impor Massal Data Peserta */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h3 className="text-sm font-bold text-[#0B1F3A] flex items-center gap-2">
                  <FileSpreadsheet className="w-4 h-4 text-[#1D4ED8]" />
                  <span>Template & Impor Massal Data Peserta Didik</span>
                </h3>
                <p className="text-xs text-slate-600 mt-0.5">
                  Unduh template Excel atau CSV untuk mengisi No. Peserta CBT, NISN, Nama, dan Kelas lalu unggah untuk impor massal sekaligus sinkronisasi LAN.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => downloadStudentTemplateXlsx(classes)}
                  className="px-3.5 py-2 rounded-lg border border-slate-300 hover:bg-slate-50 text-xs font-semibold text-[#0B1F3A] flex items-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5 text-[#1D4ED8]" />
                  <span>Template Peserta (.xlsx)</span>
                </button>
                <button
                  type="button"
                  onClick={downloadStudentTemplateCsv}
                  className="px-3.5 py-2 rounded-lg border border-slate-300 hover:bg-slate-50 text-xs font-semibold text-[#0B1F3A] flex items-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5 text-slate-600" />
                  <span>Template CSV (.csv)</span>
                </button>
                <label className="px-4 py-2 rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  <span>Unggah File Peserta</span>
                  <input
                    type="file"
                    accept=".xlsx,.xls,.csv"
                    onChange={handleStudentFileUpload}
                    className="hidden"
                  />
                </label>
              </div>
            </div>

            {studentImportRows.length > 0 && (
              <div className="border-t border-slate-200 pt-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
                  <div className="flex flex-wrap items-center gap-4">
                    <span className="font-semibold text-[#0B1F3A]">Berkas: {studentFileName}</span>
                    <span className="text-emerald-700 font-semibold">
                      Baru Valid: {studentImportRows.filter((r) => r.status === 'new').length}
                    </span>
                    <span className="text-amber-700 font-semibold">
                      Duplikat: {studentImportRows.filter((r) => r.status === 'duplicate').length}
                    </span>
                    <span className="text-red-700 font-semibold">
                      Tidak Valid: {studentImportRows.filter((r) => r.status === 'invalid').length}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-3">
                    <label className="flex items-center gap-1.5 text-slate-700">
                      <input
                        type="checkbox"
                        checked={overwriteStudents}
                        onChange={(e) => setOverwriteStudents(e.target.checked)}
                      />
                      <span>Perbarui peserta yang sudah terdaftar</span>
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setStudentImportRows([]);
                        setStudentFileName('');
                      }}
                      className="px-3 py-1.5 rounded-lg border border-slate-300 text-slate-700 font-semibold"
                    >
                      Batal
                    </button>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={handleCommitStudentImport}
                      className="px-4 py-1.5 rounded-lg bg-[#0B1F3A] text-white font-semibold disabled:opacity-50"
                    >
                      {saving ? 'Mengimpor...' : 'Impor Data Peserta'}
                    </button>
                  </div>
                </div>

                <div className="max-h-60 overflow-auto border border-slate-200 rounded-lg">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 sticky top-0">
                      <tr>
                        <th className="py-2 px-3">Baris</th>
                        <th className="py-2 px-3">No. Peserta</th>
                        <th className="py-2 px-3">Nama Lengkap</th>
                        <th className="py-2 px-3">Kelas</th>
                        <th className="py-2 px-3">L/P</th>
                        <th className="py-2 px-3">Validasi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {studentImportRows.slice(0, 60).map((row) => (
                        <tr key={row.rowNumber}>
                          <td className="py-2 px-3 font-mono text-slate-500">{row.rowNumber}</td>
                          <td className="py-2 px-3 font-mono">{row.data.participantNumber || '-'}</td>
                          <td className="py-2 px-3 font-medium">{row.data.fullName || '-'}</td>
                          <td className="py-2 px-3">{row.data.className || '-'}</td>
                          <td className="py-2 px-3 font-mono">{row.data.gender}</td>
                          <td className="py-2 px-3">
                            <span
                              className={`inline-flex items-center gap-1 font-semibold ${
                                row.status === 'new'
                                  ? 'text-emerald-700'
                                  : row.status === 'duplicate'
                                  ? 'text-amber-700'
                                  : 'text-red-700'
                              }`}
                            >
                              {row.status === 'new' ? (
                                <CheckCircle2 className="w-3.5 h-3.5" />
                              ) : (
                                <AlertTriangle className="w-3.5 h-3.5" />
                              )}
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

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <form onSubmit={handleSaveStudentForm} className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-6 space-y-4 h-fit">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-[#0B1F3A] flex items-center gap-2">
                  {editingStudentId ? (
                    <Pencil className="w-4 h-4 text-[#1D4ED8]" />
                  ) : (
                    <Plus className="w-4 h-4 text-[#1D4ED8]" />
                  )}
                  <span>{editingStudentId ? 'Edit Data Peserta Didik' : 'Tambah Peserta Didik Manual'}</span>
                </h3>
                {editingStudentId && (
                  <button
                    type="button"
                    onClick={resetStudentForm}
                    className="text-xs font-semibold text-slate-500 hover:text-slate-800"
                  >
                    Batal
                  </button>
                )}
              </div>
              <input
                type="text"
                required
                value={sPartNum}
                onChange={(e) => setSPartNum(e.target.value)}
                placeholder="Nomor Peserta CBT (mis. 26-07-001)"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={sNisn}
                  onChange={(e) => setSNisn(e.target.value)}
                  placeholder="NISN (opsional)"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono"
                />
                <input
                  type="text"
                  value={sNis}
                  onChange={(e) => setSNis(e.target.value)}
                  placeholder="NIS (opsional)"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono"
                />
              </div>
              <input
                type="text"
                required
                value={sName}
                onChange={(e) => setSName(e.target.value)}
                placeholder="Nama lengkap peserta didik"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={sClass}
                  onChange={(e) => setSClass(e.target.value)}
                  className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  {classes.map((c) => (
                    <option key={c.id} value={c.name}>{c.name}</option>
                  ))}
                  {sClass && !classes.some((c) => c.name === sClass) && (
                    <option value={sClass}>{sClass}</option>
                  )}
                  {classes.length === 0 && !sClass && <option value="VII-A">VII-A</option>}
                </select>
                <select
                  value={sGender}
                  onChange={(e) => setSGender(e.target.value as 'L' | 'P')}
                  className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  <option value="L">Laki-laki</option>
                  <option value="P">Perempuan</option>
                </select>
              </div>
              {editingStudentId && (
                <label className="flex items-center gap-2 text-xs text-slate-700">
                  <input
                    type="checkbox"
                    checked={sActive}
                    onChange={(e) => setSActive(e.target.checked)}
                  />
                  <span>Peserta Aktif Mengikuti Ujian</span>
                </label>
              )}
              <button
                type="submit"
                disabled={saving}
                className="w-full py-2.5 bg-[#0B1F3A] text-white text-sm font-semibold rounded-lg disabled:opacity-50"
              >
                {saving
                  ? 'Menyimpan...'
                  : editingStudentId
                  ? 'Simpan Perubahan Peserta'
                  : 'Simpan Peserta Didik'}
              </button>
            </form>

            <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="p-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={studentClassFilter}
                    onChange={(e) => setStudentClassFilter(e.target.value)}
                    className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="ALL">Semua Kelas ({students.length})</option>
                    {classes.map((c) => (
                      <option key={c.id} value={c.name}>Kelas {c.name}</option>
                    ))}
                  </select>
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2" />
                    <input
                      type="text"
                      value={studentSearch}
                      onChange={(e) => setStudentSearch(e.target.value)}
                      placeholder="Cari nama / No. Peserta / NISN..."
                      className="pl-8 pr-3 py-1.5 text-xs border border-slate-300 rounded-lg w-56"
                    />
                  </div>
                </div>
                <span className="text-xs text-slate-500">
                  Menampilkan {students.filter((s) => {
                    if (studentClassFilter !== 'ALL' && s.className !== studentClassFilter) return false;
                    const q = studentSearch.trim().toLowerCase();
                    if (!q) return true;
                    return (
                      s.fullName.toLowerCase().includes(q) ||
                      s.participantNumber.toLowerCase().includes(q) ||
                      (s.nisn || '').toLowerCase().includes(q)
                    );
                  }).length} peserta
                </span>
              </div>
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
                  <tr>
                    <th className="py-3 px-4 font-semibold">No. Peserta</th>
                    <th className="py-3 px-4 font-semibold">Nama Lengkap</th>
                    <th className="py-3 px-4 font-semibold">Kelas</th>
                    <th className="py-3 px-4 font-semibold">NISN</th>
                    <th className="py-3 px-4 font-semibold text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {students.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-xs text-slate-500">
                        Belum ada data peserta didik. Tambahkan manual atau gunakan Template Impor Peserta di atas.
                      </td>
                    </tr>
                  ) : (
                    students
                      .filter((s) => {
                        if (studentClassFilter !== 'ALL' && s.className !== studentClassFilter) return false;
                        const q = studentSearch.trim().toLowerCase();
                        if (!q) return true;
                        return (
                          s.fullName.toLowerCase().includes(q) ||
                          s.participantNumber.toLowerCase().includes(q) ||
                          (s.nisn || '').toLowerCase().includes(q)
                        );
                      })
                      .map((s) => (
                        <tr
                          key={s.id}
                          className={`hover:bg-slate-50/60 ${
                            editingStudentId === s.id ? 'bg-blue-50/60' : ''
                          }`}
                        >
                          <td className="py-2.5 px-4 font-mono text-xs">{s.participantNumber}</td>
                          <td className="py-2.5 px-4 font-medium">
                            <span>{s.fullName}</span>
                            {!s.active && (
                              <span className="ml-1.5 text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-500">
                                Nonaktif
                              </span>
                            )}
                          </td>
                          <td className="py-2.5 px-4 text-xs text-slate-600">{s.className}</td>
                          <td className="py-2.5 px-4 font-mono text-xs text-slate-600">{s.nisn || '-'}</td>
                          <td className="py-2.5 px-4 text-right whitespace-nowrap">
                            {confirmDeleteStudentId === s.id ? (
                              <span className="inline-flex items-center gap-1.5 text-xs">
                                <button
                                  type="button"
                                  disabled={saving}
                                  onClick={() => handleDeleteStudent(s)}
                                  className="px-2 py-1 rounded bg-red-600 text-white font-semibold"
                                >
                                  Hapus
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteStudentId(null)}
                                  className="px-2 py-1 rounded border border-slate-300 text-slate-600"
                                >
                                  Batal
                                </button>
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => startEditStudent(s)}
                                  className="px-2.5 py-1 rounded-lg border border-slate-200 hover:bg-white text-xs font-semibold text-[#1D4ED8] inline-flex items-center gap-1"
                                >
                                  <Pencil className="w-3 h-3" /> Edit
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteStudentId(s.id)}
                                  title="Hapus Peserta"
                                  className="p-1.5 rounded-lg border border-slate-200 hover:bg-red-50 text-red-600"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </span>
                            )}
                          </td>
                        </tr>
                      ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {tab === 'akses' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="p-4 border-b border-slate-200 flex items-center gap-2 text-sm font-bold text-[#0B1F3A]">
            <Users className="w-4 h-4 text-[#1D4ED8]" />
            <span>Manajemen Peran Pengguna (Role-Based Access Control)</span>
          </div>
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
              <tr>
                <th className="py-3 px-4 font-semibold">Nama</th>
                <th className="py-3 px-4 font-semibold">Email</th>
                <th className="py-3 px-4 font-semibold">Peran</th>
                <th className="py-3 px-4 font-semibold">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {users.map((u) => (
                <tr key={u.uid}>
                  <td className="py-2.5 px-4 font-medium">{u.displayName}</td>
                  <td className="py-2.5 px-4 text-xs text-slate-600">{u.email}</td>
                  <td className="py-2.5 px-4">
                    <select
                      value={u.role}
                      disabled={u.email === 'smpnduadarmaraja@gmail.com'}
                      onChange={async (e) => {
                        await updateUserRole(u.uid, e.target.value as UserRole, u.active);
                        await onReload();
                      }}
                      className="px-2.5 py-1 text-xs border border-slate-300 rounded-lg bg-white"
                    >
                      <option value="admin">Administrator</option>
                      <option value="wakakur">Wakasek Kurikulum</option>
                      <option value="guru">Guru</option>
                      <option value="peserta">Peserta Didik</option>
                    </select>
                  </td>
                  <td className="py-2.5 px-4 text-xs text-slate-600">
                    {u.active ? 'Aktif' : 'Nonaktif'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
