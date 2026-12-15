import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  Bookmark,
  Download,
  Edit3,
  History,
  LogOut,
  Plus,
  Trash2,
  UploadCloud,
  User as UserIcon,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { NoteCard } from '../components/NoteCard.tsx';
import { StatusIndicator } from '../components/StatusIndicator.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { useToast } from '../context/ToastContext.tsx';
import { DEPARTMENTS, SEMESTERS, formatBytes, formatDateShort } from '../lib/constants.ts';
import type { NoteItem } from '../types/index.ts';

interface DownloadHistoryItem {
  id: number;
  downloadedAt: string;
  noteId: number;
  title: string;
  subjectName: string;
  department: string;
  semester: number;
  fileType: string;
}

interface DashboardSummary {
  totalUploaded: number;
  verifiedUploaded: number;
  pendingUploaded: number;
  totalDownloadsReceived: number;
  savedCount: number;
  downloadsMade: number;
}

type TabKey = 'uploads' | 'saved' | 'history' | 'profile';

export function StudentDashboardPage() {
  const navigate = useNavigate();
  const { profile, authFetch, logout, setProfileDirect, isFirebaseUser } = useAuth();
  const { showToast } = useToast();

  const [activeTab, setActiveTab] = useState<TabKey>('uploads');
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [uploadedNotes, setUploadedNotes] = useState<NoteItem[]>([]);
  const [savedNotes, setSavedNotes] = useState<NoteItem[]>([]);
  const [downloadHistory, setDownloadHistory] = useState<DownloadHistoryItem[]>([]);
  const [loading, setLoading] = useState(true);

  // Edit Profile form
  const [fullName, setFullName] = useState(profile?.fullName || '');
  const [department, setDepartment] = useState(profile?.department || 'CSE');
  const [semester, setSemester] = useState(profile?.semester || 1);
  const [college, setCollege] = useState(profile?.college || '');
  const [bio, setBio] = useState(profile?.bio || '');
  const [savingProfile, setSavingProfile] = useState(false);

  // Change password form (for email/password accounts)
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [changingPass, setChangingPass] = useState(false);

  // Edit uploaded note modal
  const [editingNote, setEditingNote] = useState<NoteItem | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [savingNoteEdit, setSavingNoteEdit] = useState(false);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    try {
      const res = await authFetch('/api/dashboard/student');
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'Could not load dashboard.');
      setSummary(data.summary);
      setUploadedNotes(data.uploadedNotes ?? []);
      setSavedNotes(data.savedNotes ?? []);
      setDownloadHistory(data.downloadHistory ?? []);
      if (data.profile) {
        setFullName(data.profile.fullName);
        setDepartment(data.profile.department);
        setSemester(data.profile.semester);
        setCollege(data.profile.college);
        setBio(data.profile.bio);
      }
    } catch (err) {
      showToast('error', 'Dashboard error', err instanceof Error ? err.message : 'Please retry.');
    } finally {
      setLoading(false);
    }
  }, [authFetch, showToast]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const handleProfileSave = async (e: FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const res = await authFetch('/api/auth/me', {
        method: 'PATCH',
        body: JSON.stringify({
          fullName: fullName.trim(),
          department,
          semester,
          college: college.trim(),
          bio: bio.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'Could not update profile.');
      setProfileDirect(data.profile);
      showToast('success', 'Profile updated');
    } catch (err) {
      showToast('error', 'Update failed', err instanceof Error ? err.message : 'Try again.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handlePasswordChange = async (e: FormEvent) => {
    e.preventDefault();
    setChangingPass(true);
    try {
      const res = await authFetch('/api/auth/change-password', {
        method: 'POST',
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'Password update failed.');
      setCurrentPassword('');
      setNewPassword('');
      showToast('success', 'Password updated');
    } catch (err) {
      showToast('error', 'Error', err instanceof Error ? err.message : 'Try again.');
    } finally {
      setChangingPass(false);
    }
  };

  const handleDeleteNote = async (noteId: number) => {
    try {
      const res = await authFetch(`/api/notes/${noteId}`, { method: 'DELETE' });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'Could not delete note.');
      showToast('success', 'Note deleted');
      await loadDashboard();
    } catch (err) {
      showToast('error', 'Delete failed', err instanceof Error ? err.message : 'Try again.');
    }
  };

  const handleSaveNoteEdit = async (e: FormEvent) => {
    e.preventDefault();
    if (!editingNote) return;
    setSavingNoteEdit(true);
    try {
      const res = await authFetch(`/api/notes/${editingNote.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          title: editTitle.trim(),
          description: editDesc.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'Could not update note.');
      showToast('success', 'Note updated', 'Submitted for verification review.');
      setEditingNote(null);
      await loadDashboard();
    } catch (err) {
      showToast('error', 'Edit failed', err instanceof Error ? err.message : 'Try again.');
    } finally {
      setSavingNoteEdit(false);
    }
  };

  const handleToggleUnsave = async (noteId: number) => {
    try {
      const res = await authFetch(`/api/notes/${noteId}/save`, { method: 'POST' });
      if (!res.ok) throw new Error('Could not remove bookmark');
      setSavedNotes((prev) => prev.filter((n) => n.id !== noteId));
      setSummary((prev) => (prev ? { ...prev, savedCount: Math.max(0, prev.savedCount - 1) } : prev));
      showToast('success', 'Removed from Saved Notes');
    } catch (err) {
      showToast('error', 'Action failed', err instanceof Error ? err.message : 'Try again.');
    }
  };

  const handleLogout = async () => {
    await logout();
    showToast('info', 'Signed out');
    navigate('/');
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-6 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-tight text-slate-950">
            Student Dashboard
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            {profile?.fullName} · {profile?.department} · Semester {profile?.semester}
            {profile?.college ? ` · ${profile.college}` : ''}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {profile?.role === 'admin' && (
            <Link
              to="/admin"
              className="inline-flex items-center rounded-xl border border-violet-300 bg-violet-50 px-4 py-2 text-xs font-semibold text-violet-900 hover:bg-violet-100"
            >
              Open Admin Console
            </Link>
          )}
          <Link
            to="/upload"
            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-900 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800"
          >
            <Plus className="h-4 w-4" />
            <span>Upload Notes</span>
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Log Out</span>
          </button>
        </div>
      </div>

      {/* Summary Stats */}
      <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Uploaded Notes</p>
          <p className="mt-1 font-display text-2xl font-bold text-slate-950 tabular-nums">
            {summary?.totalUploaded ?? '—'}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Downloads Received</p>
          <p className="mt-1 font-display text-2xl font-bold text-blue-900 tabular-nums">
            {summary?.totalDownloadsReceived ?? '—'}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Saved Bookmarks</p>
          <p className="mt-1 font-display text-2xl font-bold text-sky-700 tabular-nums">
            {summary?.savedCount ?? '—'}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Pending Review</p>
          <p className="mt-1 font-display text-2xl font-bold text-amber-700 tabular-nums">
            {summary?.pendingUploaded ?? '—'}
          </p>
        </div>
      </div>

      {/* Segmented Tabs */}
      <div className="mt-8 flex flex-wrap gap-1 rounded-xl border border-slate-200 bg-white p-1.5 w-fit">
        <button
          type="button"
          onClick={() => setActiveTab('uploads')}
          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition-colors ${
            activeTab === 'uploads'
              ? 'bg-blue-900 text-white'
              : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
          }`}
        >
          <UploadCloud className="h-3.5 w-3.5" />
          <span>My Uploads ({uploadedNotes.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('saved')}
          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition-colors ${
            activeTab === 'saved'
              ? 'bg-blue-900 text-white'
              : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
          }`}
        >
          <Bookmark className="h-3.5 w-3.5" />
          <span>Saved Notes ({savedNotes.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('history')}
          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition-colors ${
            activeTab === 'history'
              ? 'bg-blue-900 text-white'
              : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
          }`}
        >
          <History className="h-3.5 w-3.5" />
          <span>Download History ({downloadHistory.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('profile')}
          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition-colors ${
            activeTab === 'profile'
              ? 'bg-blue-900 text-white'
              : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
          }`}
        >
          <UserIcon className="h-3.5 w-3.5" />
          <span>Edit Profile</span>
        </button>
      </div>

      {/* Tab Content */}
      <div className="mt-6">
        {loading ? (
          <div className="h-48 rounded-xl border border-slate-200 bg-white animate-pulse" />
        ) : activeTab === 'uploads' ? (
          uploadedNotes.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center">
              <UploadCloud className="mx-auto h-10 w-10 text-slate-300" />
              <h2 className="mt-3 font-display text-lg font-semibold text-slate-900">
                You haven&apos;t uploaded any study notes yet
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Share your module notes or past question papers with your classmates.
              </p>
              <Link
                to="/upload"
                className="mt-5 inline-flex items-center rounded-xl bg-blue-900 px-5 py-2.5 text-sm font-semibold text-white"
              >
                Upload First PDF
              </Link>
            </div>
          ) : (
            <div className="space-y-4">
              {uploadedNotes.map((note) => (
                <div
                  key={note.id}
                  className="flex flex-col justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5 sm:flex-row sm:items-center"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
                      <span className="font-medium text-slate-700">
                        {note.department} · Sem {note.semester} · {note.subjectName}
                      </span>
                      <StatusIndicator status={note.verificationStatus} />
                    </div>
                    <Link
                      to={`/notes/${note.id}`}
                      className="mt-1.5 block font-display text-base font-semibold text-slate-950 hover:text-blue-900"
                    >
                      {note.title}
                    </Link>
                    <p className="mt-1 text-xs text-slate-500 tabular-nums">
                      {note.fileName} ({formatBytes(note.fileSize)}) · Uploaded{' '}
                      {formatDateShort(note.createdAt)} · {note.downloadCount} downloads
                    </p>
                    {note.verificationStatus === 'Rejected' && note.rejectionReason && (
                      <p className="mt-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
                        Rejection reason: {note.rejectionReason}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <Link
                      to={`/notes/${note.id}`}
                      className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      Preview
                    </Link>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingNote(note);
                        setEditTitle(note.title);
                        setEditDesc(note.description);
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      <span>Edit</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteNote(note.id)}
                      className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Delete</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )
        ) : activeTab === 'saved' ? (
          savedNotes.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center">
              <Bookmark className="mx-auto h-10 w-10 text-slate-300" />
              <h2 className="mt-3 font-display text-lg font-semibold text-slate-900">
                No saved bookmarks yet
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Bookmark verified study notes while browsing so you can revise them quickly later.
              </p>
              <Link
                to="/explore"
                className="mt-5 inline-flex items-center rounded-xl bg-blue-900 px-5 py-2.5 text-sm font-semibold text-white"
              >
                Explore Notes
              </Link>
            </div>
          ) : (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {savedNotes.map((note) => (
                <NoteCard key={note.id} note={note} onToggleSave={handleToggleUnsave} />
              ))}
            </div>
          )
        ) : activeTab === 'history' ? (
          downloadHistory.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center">
              <Download className="mx-auto h-10 w-10 text-slate-300" />
              <h2 className="mt-3 font-display text-lg font-semibold text-slate-900">
                No download history yet
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Any verified PDFs you download while signed in appear here.
              </p>
            </div>
          ) : (
            <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <tr>
                    <th className="px-4 py-3">Note Title</th>
                    <th className="px-4 py-3">Subject</th>
                    <th className="px-4 py-3">Department</th>
                    <th className="px-4 py-3 text-right">Downloaded</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {downloadHistory.map((item) => (
                    <tr key={item.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-medium text-slate-900">
                        <Link to={`/notes/${item.noteId}`} className="hover:text-blue-900">
                          {item.title}
                        </Link>
                      </td>
                      <td className="px-4 py-3 text-slate-600">{item.subjectName}</td>
                      <td className="px-4 py-3 text-slate-600">
                        {item.department} · Sem {item.semester}
                      </td>
                      <td className="px-4 py-3 text-right text-xs text-slate-500 tabular-nums">
                        {formatDateShort(item.downloadedAt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        ) : (
          <div className="grid gap-6 lg:grid-cols-12">
            <form
              onSubmit={handleProfileSave}
              className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 lg:col-span-7"
            >
              <h2 className="font-display text-lg font-bold text-slate-950">Edit Profile</h2>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="prof-name" className="block text-xs font-medium text-slate-700">
                    Full Name
                  </label>
                  <input
                    id="prof-name"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="mt-1 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="prof-email" className="block text-xs font-medium text-slate-700">
                    Email
                  </label>
                  <input
                    id="prof-email"
                    disabled
                    value={profile?.email || ''}
                    className="mt-1 h-10 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm text-slate-500"
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="prof-dept" className="block text-xs font-medium text-slate-700">
                    Department
                  </label>
                  <select
                    id="prof-dept"
                    value={department}
                    onChange={(e) => setDepartment(e.target.value)}
                    className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
                  >
                    {DEPARTMENTS.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="prof-sem" className="block text-xs font-medium text-slate-700">
                    Semester
                  </label>
                  <select
                    id="prof-sem"
                    value={semester}
                    onChange={(e) => setSemester(Number(e.target.value))}
                    className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
                  >
                    {SEMESTERS.map((s) => (
                      <option key={s} value={s}>
                        Semester {s}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="prof-college" className="block text-xs font-medium text-slate-700">
                  College / University
                </label>
                <input
                  id="prof-college"
                  value={college}
                  onChange={(e) => setCollege(e.target.value)}
                  className="mt-1 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm"
                />
              </div>

              <div>
                <label htmlFor="prof-bio" className="block text-xs font-medium text-slate-700">
                  Academic Bio
                </label>
                <textarea
                  id="prof-bio"
                  rows={3}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 p-3 text-sm"
                />
              </div>

              <button
                type="submit"
                disabled={savingProfile}
                className="rounded-xl bg-blue-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-60"
              >
                {savingProfile ? 'Saving...' : 'Save Profile Changes'}
              </button>
            </form>

            <div className="rounded-2xl border border-slate-200 bg-white p-6 lg:col-span-5">
              <h2 className="font-display text-lg font-bold text-slate-950">Security Settings</h2>
              {isFirebaseUser ? (
                <p className="mt-3 text-sm text-slate-600">
                  Your account is authenticated via Google Sign-In. Password and multi-factor
                  security are managed through your Google Account.
                </p>
              ) : (
                <form onSubmit={handlePasswordChange} className="mt-4 space-y-4">
                  <div>
                    <label htmlFor="cur-pass" className="block text-xs font-medium text-slate-700">
                      Current Password
                    </label>
                    <input
                      id="cur-pass"
                      type="password"
                      required
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      className="mt-1 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm"
                    />
                  </div>
                  <div>
                    <label htmlFor="new-pass" className="block text-xs font-medium text-slate-700">
                      New Password (8+ chars)
                    </label>
                    <input
                      id="new-pass"
                      type="password"
                      required
                      minLength={8}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      className="mt-1 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={changingPass}
                    className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50"
                  >
                    {changingPass ? 'Updating...' : 'Update Password'}
                  </button>
                </form>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Edit Note Modal */}
      {editingNote && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4"
        >
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <h2 className="font-display text-lg font-bold text-slate-950">Edit Note Metadata</h2>
            <p className="mt-1 text-xs text-slate-500">
              Updating metadata returns the submission to Pending Verification until reviewed.
            </p>
            <form onSubmit={handleSaveNoteEdit} className="mt-4 space-y-4">
              <div>
                <label htmlFor="edit-note-title" className="block text-xs font-medium text-slate-700">
                  Title
                </label>
                <input
                  id="edit-note-title"
                  required
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="mt-1 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm"
                />
              </div>
              <div>
                <label htmlFor="edit-note-desc" className="block text-xs font-medium text-slate-700">
                  Description
                </label>
                <textarea
                  id="edit-note-desc"
                  rows={4}
                  required
                  value={editDesc}
                  onChange={(e) => setEditDesc(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 p-3 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingNote(null)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-medium text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingNoteEdit}
                  className="rounded-lg bg-blue-900 px-4 py-2 text-xs font-semibold text-white"
                >
                  {savingNoteEdit ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
