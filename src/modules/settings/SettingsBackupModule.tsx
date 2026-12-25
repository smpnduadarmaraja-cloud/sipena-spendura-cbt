import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  CloudDownload,
  DatabaseBackup,
  RefreshCw,
  Server,
  Trash2,
  Upload,
  UserPlus,
} from 'lucide-react';
import { apiFetch, getApiAuthToken } from '../../services/apiClient';
import {
  saveAppSettings,
  saveBackupLog,
  saveExamSessionDoc,
} from '../../services/firestoreData';
import { AppSettings, BackupLog, ExamSession, UserRole } from '../../types/sipena';

interface LanStaffSummary {
  uid: string;
  username: string;
  displayName: string;
  role: 'admin' | 'wakakur' | 'guru' | 'peserta';
  active: boolean;
}

interface SettingsBackupModuleProps {
  role?: UserRole;
  authMode?: 'cloud' | 'lan';
  currentUserUid: string;
  appSettings: AppSettings | null;
  backupLogs: BackupLog[];
  onReload: () => Promise<void>;
}

export const SettingsBackupModule: React.FC<SettingsBackupModuleProps> = ({
  role = 'admin',
  authMode = 'cloud',
  currentUserUid,
  appSettings,
  backupLogs,
  onReload,
}) => {
  const [schoolServerIp, setSchoolServerIp] = useState(
    appSettings?.schoolServerIp || 'http://IP-SERVER-SEKOLAH'
  );
  const [lanPort, setLanPort] = useState(appSettings?.lanPort || 3000);
  const [hybridSyncEnabled, setHybridSyncEnabled] = useState(
    appSettings?.hybridSyncEnabled ?? true
  );
  const [autoBackupMinutes, setAutoBackupMinutes] = useState(
    appSettings?.autoBackupMinutes || 60
  );

  const [lanHealth, setLanHealth] = useState<{
    status: string;
    lanExamsCount: number;
    lanSessionsCount: number;
  } | null>(null);
  const [lanSessions, setLanSessions] = useState<ExamSession[]>([]);

  const [newLanUser, setNewLanUser] = useState('');
  const [newLanName, setNewLanName] = useState('');
  const [newLanRole, setNewLanRole] = useState<'guru' | 'wakakur' | 'admin'>('guru');
  const [newLanPass, setNewLanPass] = useState('');
  const [lanUsers, setLanUsers] = useState<LanStaffSummary[]>([]);
  const [confirmDeleteUser, setConfirmDeleteUser] = useState<string | null>(null);
  const [lanUserFeedback, setLanUserFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');

  const isAdmin = role === 'admin';

  const loadLanUsers = async () => {
    if (!isAdmin || !getApiAuthToken()) return;
    try {
      const res = await apiFetch<{ users: LanStaffSummary[] }>('/api/lan/users');
      setLanUsers(res.users || []);
    } catch {
      // Keep current list if offline/unauthorized
    }
  };

  const loadLanOverview = async () => {
    try {
      const health = await apiFetch<{
        status: string;
        lanExamsCount: number;
        lanSessionsCount: number;
      }>('/api/health');
      setLanHealth(health);
      if (getApiAuthToken()) {
        const res = await apiFetch<{ sessions: ExamSession[] }>('/api/lan/sessions');
        setLanSessions(res.sessions || []);
        await loadLanUsers();
      }
    } catch {
      // Ignore if offline
    }
  };

  useEffect(() => {
    loadLanOverview();
  }, [role, authMode]);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (authMode !== 'cloud') {
      setNotice('Pengaturan koneksi Cloud hanya dapat disimpan saat masuk menggunakan Mode Cloud (Google).');
      return;
    }
    setBusy(true);
    try {
      await saveAppSettings({
        schoolServerIp: schoolServerIp.trim(),
        lanPort: Number(lanPort) || 3000,
        hybridSyncEnabled,
        autoBackupMinutes: Number(autoBackupMinutes) || 60,
      });
      await onReload();
      setNotice('Konfigurasi server lokal sekolah berhasil disimpan.');
    } catch (err: any) {
      setNotice(err?.message || 'Gagal menyimpan pengaturan LAN.');
    } finally {
      setBusy(false);
    }
  };

  const handleManualBackup = async () => {
    setBusy(true);
    setNotice('');
    try {
      const res = await apiFetch<{ backup: BackupLog }>('/api/lan/backup', {
        method: 'POST',
        body: JSON.stringify({ backupType: 'manual', notes: 'Backup manual oleh Administrator' }),
      });
      if (authMode === 'cloud') {
        await saveBackupLog(res.backup);
      }
      await onReload();
      setNotice(`Backup selesai. Checksum SHA-256: ${res.backup.checksum.slice(0, 16)}...`);
    } catch (err: any) {
      setNotice(err?.message || 'Gagal menjalankan backup.');
    } finally {
      setBusy(false);
    }
  };

  const handleDownloadBackupFile = async () => {
    try {
      const token = getApiAuthToken();
      const resp = await fetch('/api/lan/backup/export', {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!resp.ok) throw new Error('Gagal mengunduh berkas backup.');
      const blob = await resp.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `sipena-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err: any) {
      setNotice(err?.message || 'Gagal mengunduh cadangan.');
    }
  };

  const handleRestoreFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    try {
      const form = new FormData();
      form.append('file', file);
      const res = await apiFetch<{ recordCount: number; checksum: string }>('/api/lan/restore', {
        method: 'POST',
        body: form,
      });
      if (authMode === 'cloud') {
        await saveBackupLog({
          backupType: 'manual',
          recordCount: res.recordCount,
          checksum: res.checksum,
          status: 'success',
          notes: `Restore dari berkas ${file.name}`,
          createdBy: currentUserUid,
        });
      }
      await loadLanOverview();
      await onReload();
      setNotice(`Pemulihan database lokal berhasil (${res.recordCount} entitas dipulihkan).`);
    } catch (err: any) {
      setNotice(err?.message || 'Gagal memulihkan database.');
    } finally {
      setBusy(false);
    }
  };

  const handleSyncLanSessionsToCloud = async () => {
    if (authMode !== 'cloud') {
      setNotice('Tarik sesi LAN ke Cloud memerlukan sesi login Google (Mode Cloud).');
      return;
    }
    setBusy(true);
    setNotice('');
    try {
      let synced = 0;
      for (const s of lanSessions) {
        await saveExamSessionDoc(s);
        synced += 1;
      }
      await saveBackupLog({
        backupType: 'sync',
        recordCount: synced,
        checksum: `sync-${Date.now()}`,
        status: 'success',
        notes: `Sinkronisasi ${synced} sesi CBT LAN ke Cloud Firestore`,
        createdBy: currentUserUid,
      });
      await onReload();
      setNotice(`${synced} sesi ujian CBT dari Server Lokal berhasil disinkronkan ke Cloud.`);
    } catch (err: any) {
      setNotice(err?.message || 'Gagal sinkronisasi sesi LAN ke Cloud.');
    } finally {
      setBusy(false);
    }
  };

  const handleCreateLanUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setLanUserFeedback(null);
    setBusy(true);
    try {
      const res = await apiFetch<{ username: string; user?: LanStaffSummary }>('/api/lan/users', {
        method: 'POST',
        body: JSON.stringify({
          username: newLanUser.trim(),
          displayName: newLanName.trim(),
          role: newLanRole,
          password: newLanPass.trim(),
        }),
      });
      setNewLanUser('');
      setNewLanName('');
      setNewLanPass('');
      await loadLanUsers();
      setLanUserFeedback({
        type: 'success',
        text: `Akun server lokal "${res.username}" berhasil disimpan. Gunakan username ini saat login Staf di Server Lokal (Offline LAN).`,
      });
    } catch (err: any) {
      setLanUserFeedback({
        type: 'error',
        text: err?.message || 'Gagal menambahkan akun server lokal.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteLanUser = async (username: string) => {
    setLanUserFeedback(null);
    setBusy(true);
    try {
      await apiFetch(`/api/lan/users/${encodeURIComponent(username)}`, {
        method: 'DELETE',
      });
      setConfirmDeleteUser(null);
      await loadLanUsers();
      setLanUserFeedback({
        type: 'success',
        text: `Akun server lokal "${username}" dihapus.`,
      });
    } catch (err: any) {
      setLanUserFeedback({
        type: 'error',
        text: err?.message || 'Gagal menghapus akun server lokal.',
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {notice && (
        <div className="p-3.5 rounded-xl bg-blue-50 border border-blue-200 text-xs text-[#0B1F3A] font-medium">
          {notice}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Konfigurasi Server Lokal & LAN */}
        <form onSubmit={handleSaveSettings} className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-[#0B1F3A] flex items-center gap-2">
              <Server className="w-4 h-4 text-[#1D4ED8]" />
              <span>Konfigurasi Server Lokal Sekolah (LAN)</span>
            </h2>
            {lanHealth && (
              <span className="text-xs font-semibold text-emerald-700">
                Server Aktif · {lanHealth.lanExamsCount} Ujian LAN
              </span>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Alamat Akses LAN Sekolah (Ditetapkan Administrator)
            </label>
            <input
              type="text"
              required
              value={schoolServerIp}
              onChange={(e) => setSchoolServerIp(e.target.value)}
              placeholder="http://IP-SERVER-SEKOLAH"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Port Layanan</label>
              <input
                type="number"
                value={lanPort}
                onChange={(e) => setLanPort(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Interval Backup (menit)</label>
              <input
                type="number"
                value={autoBackupMinutes}
                onChange={(e) => setAutoBackupMinutes(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono"
              />
            </div>
          </div>

          <label className="flex items-center gap-2 text-xs text-slate-700">
            <input
              type="checkbox"
              checked={hybridSyncEnabled}
              onChange={(e) => setHybridSyncEnabled(e.target.checked)}
            />
            <span>Aktifkan Sinkronisasi Hybrid Cloud–Local Otomatis</span>
          </label>

          <button
            type="submit"
            disabled={busy}
            className="px-5 py-2.5 bg-[#0B1F3A] text-white text-xs font-semibold rounded-lg"
          >
            Simpan Pengaturan LAN
          </button>
        </form>

        {/* Backup, Restore & Sinkronisasi */}
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <h2 className="text-base font-bold text-[#0B1F3A] flex items-center gap-2">
            <DatabaseBackup className="w-4 h-4 text-[#C9972C]" />
            <span>Backup, Restore & Sinkronisasi</span>
          </h2>
          <p className="text-xs text-slate-600">
            Sesi CBT pada server LAN ({lanSessions.length} sesi tercatat) dapat ditarik ke Cloud tanpa menghentikan ujian lokal yang sedang berjalan.
          </p>

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              disabled={busy}
              onClick={handleManualBackup}
              className="px-4 py-2.5 rounded-lg bg-[#0B1F3A] text-white text-xs font-semibold flex items-center gap-1.5"
            >
              <DatabaseBackup className="w-3.5 h-3.5" /> Buat Snapshot Backup
            </button>
            <button
              type="button"
              onClick={handleDownloadBackupFile}
              className="px-4 py-2.5 rounded-lg border border-slate-300 bg-white text-[#0B1F3A] text-xs font-semibold flex items-center gap-1.5"
            >
              <CloudDownload className="w-3.5 h-3.5" /> Unduh Berkas JSON
            </button>
            <label className="cursor-pointer px-4 py-2.5 rounded-lg border border-slate-300 bg-white text-[#0B1F3A] text-xs font-semibold flex items-center gap-1.5">
              <Upload className="w-3.5 h-3.5" /> Restore Backup
              <input type="file" accept=".json" onChange={handleRestoreFile} className="hidden" />
            </label>
            <button
              type="button"
              disabled={busy}
              onClick={handleSyncLanSessionsToCloud}
              className="px-4 py-2.5 rounded-lg bg-[#1D4ED8] text-white text-xs font-semibold flex items-center gap-1.5"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Tarik Sesi LAN ke Cloud ({lanSessions.length})
            </button>
          </div>
        </div>
      </div>

      {/* Tambah & Daftar Akun Staf Server Lokal */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-[#0B1F3A] flex items-center gap-2">
              <UserPlus className="w-4 h-4 text-[#1D4ED8]" />
              <span>Akun Staf Server Lokal (Offline LAN)</span>
            </h3>
            <p className="text-xs text-slate-600 mt-0.5">
              Akun tersimpan di server lokal komputer ini agar Guru, Wakasek Kurikulum, atau Admin tambahan dapat login tanpa koneksi internet.
            </p>
          </div>
          {isAdmin && (
            <span className="text-xs font-semibold text-[#0B1F3A]">
              {lanUsers.length} Akun Tersimpan
            </span>
          )}
        </div>

        {lanUserFeedback && (
          <div
            className={`p-3 rounded-lg border text-xs font-medium flex items-center gap-2 ${
              lanUserFeedback.type === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                : 'bg-red-50 border-red-200 text-red-900'
            }`}
          >
            {lanUserFeedback.type === 'success' && <CheckCircle2 className="w-4 h-4 shrink-0" />}
            <span>{lanUserFeedback.text}</span>
          </div>
        )}

        {!isAdmin ? (
          <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900">
            Penambahan dan pengelolaan akun staf server lokal hanya dapat dilakukan oleh akun <strong>Administrator</strong>.
          </div>
        ) : (
          <>
            <form onSubmit={handleCreateLanUser} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <input
                  type="text"
                  required
                  minLength={3}
                  value={newLanUser}
                  onChange={(e) => setNewLanUser(e.target.value)}
                  placeholder="Username (mis. guru_ipa)"
                  className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
                <input
                  type="text"
                  required
                  value={newLanName}
                  onChange={(e) => setNewLanName(e.target.value)}
                  placeholder="Nama Lengkap"
                  className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
                <select
                  value={newLanRole}
                  onChange={(e) => setNewLanRole(e.target.value as 'guru' | 'wakakur' | 'admin')}
                  className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  <option value="guru">Guru</option>
                  <option value="wakakur">Wakasek Kurikulum</option>
                  <option value="admin">Administrator</option>
                </select>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={newLanPass}
                  onChange={(e) => setNewLanPass(e.target.value)}
                  placeholder="Kata sandi (min 6 karakter)"
                  className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <button
                type="submit"
                disabled={busy}
                className="px-4 py-2 bg-[#0B1F3A] hover:bg-[#16345E] text-white text-xs font-semibold rounded-lg disabled:opacity-50"
              >
                {busy ? 'Menyimpan...' : 'Simpan Akun Server Lokal'}
              </button>
            </form>

            <div className="border border-slate-200 rounded-lg overflow-hidden">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <tr>
                    <th className="py-2 px-3">Username Login</th>
                    <th className="py-2 px-3">Nama Lengkap</th>
                    <th className="py-2 px-3">Peran</th>
                    <th className="py-2 px-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {lanUsers.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="py-4 text-center text-slate-500">
                        Belum ada akun staf tambahan. Akun utama &quot;admin&quot; tetap aktif melalui Passcode Server Lokal.
                      </td>
                    </tr>
                  ) : (
                    lanUsers.map((u) => (
                      <tr key={u.username}>
                        <td className="py-2 px-3 font-mono font-semibold text-[#0B1F3A]">
                          {u.username}
                        </td>
                        <td className="py-2 px-3">{u.displayName}</td>
                        <td className="py-2 px-3 capitalize">
                          {u.role === 'wakakur'
                            ? 'Wakasek Kurikulum'
                            : u.role === 'admin'
                              ? 'Administrator'
                              : 'Guru'}
                        </td>
                        <td className="py-2 px-3 text-right">
                          {confirmDeleteUser === u.username ? (
                            <span className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteUser(null)}
                                className="text-slate-600 hover:underline font-semibold"
                              >
                                Batal
                              </button>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => handleDeleteLanUser(u.username)}
                                className="text-red-600 hover:underline font-semibold"
                              >
                                Ya, Hapus
                              </button>
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteUser(u.username)}
                              className="text-red-600 hover:underline font-semibold inline-flex items-center gap-1"
                            >
                              <Trash2 className="w-3 h-3" /> Hapus
                            </button>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      {/* Riwayat Backup & Sinkronisasi */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="p-4 border-b border-slate-200 text-sm font-bold text-[#0B1F3A]">
          Log Backup & Sinkronisasi ({backupLogs.length})
        </div>
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
            <tr>
              <th className="py-2.5 px-4">Jenis</th>
              <th className="py-2.5 px-4">Jumlah Entitas</th>
              <th className="py-2.5 px-4">Checksum SHA-256</th>
              <th className="py-2.5 px-4">Catatan</th>
              <th className="py-2.5 px-4">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {backupLogs.length === 0 ? (
              <tr>
                <td colSpan={5} className="py-6 text-center text-slate-500">
                  Belum ada log backup tercatat.
                </td>
              </tr>
            ) : (
              backupLogs.map((b) => (
                <tr key={b.id}>
                  <td className="py-2.5 px-4 font-semibold uppercase">{b.backupType}</td>
                  <td className="py-2.5 px-4 font-mono tabular-nums">{b.recordCount}</td>
                  <td className="py-2.5 px-4 font-mono text-slate-600">{b.checksum.slice(0, 18)}...</td>
                  <td className="py-2.5 px-4">{b.notes}</td>
                  <td className="py-2.5 px-4 font-semibold text-emerald-700">{b.status}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
