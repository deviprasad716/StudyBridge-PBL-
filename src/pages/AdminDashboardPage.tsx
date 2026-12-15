import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  CheckCircle2,
  Eye,
  Flag,
  ShieldCheck,
  Trash2,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import { PdfViewer } from '../components/PdfViewer.tsx';
import { StatusIndicator } from '../components/StatusIndicator.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { useToast } from '../context/ToastContext.tsx';
import { formatBytes, formatDateShort } from '../lib/constants.ts';
import type { AdminReportItem, AdminUserItem, NoteItem } from '../types/index.ts';

interface AdminOverview {
  metrics: {
    totalStudents: number;
    totalNotes: number;
    pendingNotes: number;
    verifiedNotes: number;
    rejectedNotes: number;
    openReports: number;
    totalReports: number;
  };
  deptBreakdown: { department: string; total: number; downloads: number }[];
  statusBreakdown: { status: string; total: number }[];
}

type AdminTab = 'verification' | 'reports' | 'users';

export function AdminDashboardPage() {
  const { authFetch, profile } = useAuth();
  const { showToast } = useToast();

  const [tab, setTab] = useState<AdminTab>('verification');
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [notesList, setNotesList] = useState<NoteItem[]>([]);
  const [reportsList, setReportsList] = useState<AdminReportItem[]>([]);
  const [usersList, setUsersList] = useState<AdminUserItem[]>([]);
  const [statusFilter, setStatusFilter] = useState<string>('Pending Verification');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);

  // PDF Preview Modal
  const [previewNote, setPreviewNote] = useState<NoteItem | null>(null);

  // Reject Modal
  const [rejectTarget, setRejectTarget] = useState<NoteItem | null>(null);
  const [rejectionReason, setRejectionReason] = useState('');
  const [processingId, setProcessingId] = useState<number | null>(null);

  const loadOverview = useCallback(async () => {
    const res = await authFetch('/api/admin/overview');
    if (res.ok) {
      setOverview(await res.json());
    }
  }, [authFetch]);

  const loadNotes = useCallback(async () => {
    const params = new URLSearchParams();
    if (statusFilter !== 'All') params.set('status', statusFilter);
    if (searchQuery.trim()) params.set('q', searchQuery.trim());
    const res = await authFetch(`/api/admin/notes?${params.toString()}`);
    if (res.ok) {
      const data = await res.json();
      setNotesList(data.notes ?? []);
    }
  }, [authFetch, statusFilter, searchQuery]);

  const loadReports = useCallback(async () => {
    const res = await authFetch('/api/admin/reports');
    if (res.ok) {
      const data = await res.json();
      setReportsList(data.reports ?? []);
    }
  }, [authFetch]);

  const loadUsers = useCallback(async () => {
    const res = await authFetch('/api/admin/users');
    if (res.ok) {
      const data = await res.json();
      setUsersList(data.users ?? []);
    }
  }, [authFetch]);

  const refreshAll = useCallback(async () => {
    setLoading(true);
    try {
      await Promise.all([loadOverview(), loadNotes(), loadReports(), loadUsers()]);
    } finally {
      setLoading(false);
    }
  }, [loadOverview, loadNotes, loadReports, loadUsers]);

  useEffect(() => {
    refreshAll();
  }, [refreshAll]);

  useEffect(() => {
    loadNotes();
  }, [loadNotes]);

  const handleApprove = async (note: NoteItem) => {
    setProcessingId(note.id);
    try {
      const res = await authFetch(`/api/admin/notes/${note.id}/verify`, {
        method: 'PATCH',
        body: JSON.stringify({ status: 'Verified' }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'Approval failed.');
      showToast('success', 'Note approved', `"${note.title}" is now public.`);
      await Promise.all([loadOverview(), loadNotes()]);
    } catch (err) {
      showToast('error', 'Action failed', err instanceof Error ? err.message : 'Try again.');
    } finally {
      setProcessingId(null);
    }
  };

  const handleRejectSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!rejectTarget) return;
    setProcessingId(rejectTarget.id);
    try {
      const res = await authFetch(`/api/admin/notes/${rejectTarget.id}/verify`, {
        method: 'PATCH',
        body: JSON.stringify({
          status: 'Rejected',
          rejectionReason: rejectionReason.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'Rejection failed.');
      showToast('info', 'Note rejected', 'Feedback saved for the uploader.');
      setRejectTarget(null);
      setRejectionReason('');
      await Promise.all([loadOverview(), loadNotes()]);
    } catch (err) {
      showToast('error', 'Rejection failed', err instanceof Error ? err.message : 'Try again.');
    } finally {
      setProcessingId(null);
    }
  };

  const handleDeleteNote = async (note: NoteItem) => {
    setProcessingId(note.id);
    try {
      const res = await authFetch(`/api/notes/${note.id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Delete failed.');
      showToast('success', 'Note removed');
      await Promise.all([loadOverview(), loadNotes()]);
    } catch (err) {
      showToast('error', 'Delete failed', err instanceof Error ? err.message : 'Try again.');
    } finally {
      setProcessingId(null);
    }
  };

  const handleResolveReport = async (
    report: AdminReportItem,
    status: 'Resolved' | 'Dismissed',
    rejectNote = false,
  ) => {
    try {
      const res = await authFetch(`/api/admin/reports/${report.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          status,
          rejectNote,
          adminNote: rejectNote
            ? `Rejected due to report: ${report.reason}`
            : `Marked ${status.toLowerCase()} by moderator.`,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'Failed to update report.');
      showToast('success', `Report marked ${status}`);
      await Promise.all([loadOverview(), loadReports(), loadNotes()]);
    } catch (err) {
      showToast('error', 'Update failed', err instanceof Error ? err.message : 'Try again.');
    }
  };

  const handleToggleUser = async (
    user: AdminUserItem,
    patch: { role?: 'student' | 'admin'; isActive?: boolean },
  ) => {
    try {
      const res = await authFetch(`/api/admin/users/${user.id}`, {
        method: 'PATCH',
        body: JSON.stringify(patch),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'User update failed.');
      showToast('success', 'User updated');
      await loadUsers();
    } catch (err) {
      showToast('error', 'Update failed', err instanceof Error ? err.message : 'Try again.');
    }
  };

  const maxDeptCount = Math.max(
    1,
    ...(overview?.deptBreakdown.map((d) => d.total) ?? [1]),
  );

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="border-b border-slate-200 pb-6">
        <h1 className="font-display text-3xl font-bold tracking-tight text-slate-950">
          Academic Administration Console
        </h1>
        <p className="mt-1.5 text-sm text-slate-600">
          Verify uploaded PDFs, resolve community reports, monitor repository metrics, and manage user accounts.
        </p>
      </div>

      {/* 6 KPI Cards */}
      <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Students</p>
          <p className="mt-1 font-display text-2xl font-bold text-slate-950 tabular-nums">
            {overview?.metrics.totalStudents ?? '—'}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Total Notes</p>
          <p className="mt-1 font-display text-2xl font-bold text-slate-950 tabular-nums">
            {overview?.metrics.totalNotes ?? '—'}
          </p>
        </div>
        <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-4">
          <p className="text-xs font-medium text-amber-800">Pending Queue</p>
          <p className="mt-1 font-display text-2xl font-bold text-amber-700 tabular-nums">
            {overview?.metrics.pendingNotes ?? '—'}
          </p>
        </div>
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-4">
          <p className="text-xs font-medium text-emerald-800">Verified</p>
          <p className="mt-1 font-display text-2xl font-bold text-emerald-700 tabular-nums">
            {overview?.metrics.verifiedNotes ?? '—'}
          </p>
        </div>
        <div className="rounded-xl border border-red-200 bg-red-50/40 p-4">
          <p className="text-xs font-medium text-red-800">Rejected</p>
          <p className="mt-1 font-display text-2xl font-bold text-red-700 tabular-nums">
            {overview?.metrics.rejectedNotes ?? '—'}
          </p>
        </div>
        <div className="rounded-xl border border-violet-200 bg-violet-50/40 p-4">
          <p className="text-xs font-medium text-violet-800">Open Reports</p>
          <p className="mt-1 font-display text-2xl font-bold text-violet-800 tabular-nums">
            {overview?.metrics.openReports ?? '—'}
          </p>
        </div>
      </div>

      {/* Analytics Charts */}
      {overview && (
        <div className="mt-6 grid gap-6 lg:grid-cols-12">
          <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-7">
            <h2 className="font-display text-sm font-semibold text-slate-900">
              Notes &amp; Downloads by Department
            </h2>
            <div className="mt-4 space-y-3">
              {overview.deptBreakdown.map((d) => {
                const widthPct = Math.round((d.total / maxDeptCount) * 100);
                return (
                  <div key={d.department} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="font-mono-tabular font-semibold text-slate-800">
                        {d.department}
                      </span>
                      <span className="text-slate-600 tabular-nums">
                        {d.total} notes · {d.downloads.toLocaleString()} downloads
                      </span>
                    </div>
                    <div className="h-2.5 overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full bg-blue-900"
                        style={{ width: `${widthPct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-5">
            <h2 className="font-display text-sm font-semibold text-slate-900">
              Verification Status Distribution
            </h2>
            <div className="mt-4 space-y-3">
              {overview.statusBreakdown.map((s) => {
                const total = Math.max(1, overview.metrics.totalNotes);
                const pct = Math.round((s.total / total) * 100);
                const barColor =
                  s.status === 'Verified'
                    ? 'bg-emerald-600'
                    : s.status === 'Rejected'
                      ? 'bg-red-600'
                      : 'bg-amber-500';
                return (
                  <div key={s.status} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="font-medium text-slate-800">{s.status}</span>
                      <span className="text-slate-600 tabular-nums">
                        {s.total} ({pct}%)
                      </span>
                    </div>
                    <div className="h-2.5 overflow-hidden rounded-full bg-slate-100">
                      <div className={`h-full rounded-full ${barColor}`} style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Workspace Tabs */}
      <div className="mt-8 flex flex-wrap gap-1 rounded-xl border border-slate-200 bg-white p-1.5 w-fit">
        <button
          type="button"
          onClick={() => setTab('verification')}
          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition-colors ${
            tab === 'verification'
              ? 'bg-blue-900 text-white'
              : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
          }`}
        >
          <ShieldCheck className="h-3.5 w-3.5" />
          <span>Verification &amp; Notes ({overview?.metrics.pendingNotes ?? 0} pending)</span>
        </button>
        <button
          type="button"
          onClick={() => setTab('reports')}
          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition-colors ${
            tab === 'reports'
              ? 'bg-blue-900 text-white'
              : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
          }`}
        >
          <Flag className="h-3.5 w-3.5" />
          <span>Reported Notes ({overview?.metrics.openReports ?? 0} open)</span>
        </button>
        <button
          type="button"
          onClick={() => setTab('users')}
          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition-colors ${
            tab === 'users'
              ? 'bg-blue-900 text-white'
              : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
          }`}
        >
          <Users className="h-3.5 w-3.5" />
          <span>User Management ({usersList.length})</span>
        </button>
      </div>

      {/* Tab Views */}
      <div className="mt-6">
        {loading && !overview ? (
          <div className="h-48 rounded-xl border border-slate-200 bg-white animate-pulse" />
        ) : tab === 'verification' ? (
          <div className="space-y-4">
            <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-wrap gap-1.5">
                {['Pending Verification', 'Verified', 'Rejected', 'All'].map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setStatusFilter(st)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                      statusFilter === st
                        ? 'bg-slate-900 text-white'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter notes by title, subject, uploader..."
                className="h-9 w-full rounded-lg border border-slate-300 px-3 text-xs sm:w-72"
              />
            </div>

            {notesList.length === 0 ? (
              <div className="rounded-xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-500">
                No notes matching the selected status filter.
              </div>
            ) : (
              <div className="space-y-3">
                {notesList.map((note) => (
                  <div
                    key={note.id}
                    className="flex flex-col justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5 lg:flex-row lg:items-center"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
                        <span className="font-medium text-slate-700">
                          {note.department} · Sem {note.semester} · {note.subjectName} · {note.module}
                        </span>
                        <StatusIndicator status={note.verificationStatus} />
                      </div>
                      <h3 className="mt-1.5 font-display text-base font-semibold text-slate-950">
                        {note.title}
                      </h3>
                      <p className="mt-1 text-xs text-slate-600 line-clamp-2">{note.description}</p>
                      <p className="mt-1.5 text-xs text-slate-500 tabular-nums">
                        Uploaded by <strong>{note.uploaderName}</strong> · {formatDateShort(note.createdAt)} ·{' '}
                        {note.fileName} ({formatBytes(note.fileSize)})
                      </p>
                      {note.rejectionReason && (
                        <p className="mt-2 text-xs text-red-700">
                          Rejection reason: {note.rejectionReason}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => setPreviewNote(note)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        <span>Preview PDF</span>
                      </button>

                      {note.verificationStatus !== 'Verified' && (
                        <button
                          type="button"
                          disabled={processingId === note.id}
                          onClick={() => handleApprove(note)}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          <span>Approve</span>
                        </button>
                      )}

                      {note.verificationStatus !== 'Rejected' && (
                        <button
                          type="button"
                          disabled={processingId === note.id}
                          onClick={() => {
                            setRejectTarget(note);
                            setRejectionReason('');
                          }}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-red-300 bg-white px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50"
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          <span>Reject</span>
                        </button>
                      )}

                      <button
                        type="button"
                        disabled={processingId === note.id}
                        onClick={() => handleDeleteNote(note)}
                        aria-label="Delete note"
                        className="inline-flex items-center rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:border-red-200 hover:text-red-700"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : tab === 'reports' ? (
          reportsList.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-500">
              No student reports filed yet.
            </div>
          ) : (
            <div className="space-y-3">
              {reportsList.map((rep) => (
                <div
                  key={rep.id}
                  className="flex flex-col justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5 lg:flex-row lg:items-center"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-3 text-xs">
                      <span className="font-semibold text-red-700">{rep.reason}</span>
                      <span className="text-slate-400">·</span>
                      <span className="font-medium text-slate-700">Status: {rep.status}</span>
                      <span className="text-slate-400">·</span>
                      <span className="text-slate-500">{formatDateShort(rep.createdAt)}</span>
                    </div>
                    <p className="mt-1.5 font-display text-base font-semibold text-slate-950">
                      {rep.noteTitle}
                    </p>
                    <p className="mt-1 text-xs text-slate-600">
                      Reported by {rep.reporterName} ({rep.reporterEmail}) · Subject: {rep.noteSubject}
                    </p>
                    {rep.details && (
                      <p className="mt-2 rounded-lg bg-slate-50 p-2.5 text-xs text-slate-700">
                        {rep.details}
                      </p>
                    )}
                  </div>

                  {rep.status === 'Open' && (
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleResolveReport(rep, 'Dismissed', false)}
                        className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        Dismiss Report
                      </button>
                      <button
                        type="button"
                        onClick={() => handleResolveReport(rep, 'Resolved', true)}
                        className="rounded-lg bg-red-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-800"
                      >
                        Reject Flagged Note
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )
        ) : (
          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <tr>
                  <th className="px-4 py-3">User</th>
                  <th className="px-4 py-3">Department</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3 text-right">Uploads</th>
                  <th className="px-4 py-3">Account Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {usersList.map((u) => {
                  const isSelf = u.id === profile?.id;
                  return (
                    <tr key={u.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3">
                        <p className="font-semibold text-slate-900">{u.fullName}</p>
                        <p className="text-xs text-slate-500">{u.email}</p>
                      </td>
                      <td className="px-4 py-3 text-slate-700">
                        {u.department} · Sem {u.semester}
                      </td>
                      <td className="px-4 py-3 font-mono-tabular text-xs font-semibold text-slate-800">
                        {u.role}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums text-slate-700">
                        {u.uploadCount}
                      </td>
                      <td className="px-4 py-3 text-xs font-medium">
                        {u.isActive ? (
                          <span className="text-emerald-700">Active</span>
                        ) : (
                          <span className="text-red-700">Suspended</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        {isSelf ? (
                          <span className="text-xs text-slate-400">Current Admin</span>
                        ) : (
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                handleToggleUser(u, {
                                  role: u.role === 'admin' ? 'student' : 'admin',
                                })
                              }
                              className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                            >
                              {u.role === 'admin' ? 'Set Student' : 'Make Admin'}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleToggleUser(u, { isActive: !u.isActive })}
                              className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                            >
                              {u.isActive ? 'Suspend' : 'Reactivate'}
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* PDF Preview Modal */}
      {previewNote && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
        >
          <div className="w-full max-w-4xl rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl">
            <div className="mb-4 flex items-center justify-between gap-4">
              <div className="min-w-0">
                <h2 className="truncate font-display text-lg font-bold text-slate-950">
                  {previewNote.title}
                </h2>
                <p className="text-xs text-slate-500">
                  Uploaded by {previewNote.uploaderName} · {previewNote.subjectName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewNote(null)}
                aria-label="Close preview"
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <PdfViewer
              noteId={previewNote.id}
              title={previewNote.title}
              fileName={previewNote.fileName}
              heightClass="h-[65vh]"
            />
          </div>
        </div>
      )}

      {/* Reject Reason Modal */}
      {rejectTarget && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4"
        >
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <h2 className="font-display text-lg font-bold text-slate-950">Reject Submission</h2>
            <p className="mt-1 text-xs text-slate-600">
              Provide a constructive reason for rejecting &ldquo;{rejectTarget.title}&rdquo;. The
              student will see this feedback in their dashboard.
            </p>
            <form onSubmit={handleRejectSubmit} className="mt-4 space-y-4">
              <textarea
                rows={4}
                required
                minLength={6}
                value={rejectionReason}
                onChange={(e) => setRejectionReason(e.target.value)}
                placeholder="e.g., Pages 4–7 are blurred or missing syllabus coverage for Module 3..."
                className="w-full rounded-lg border border-slate-300 p-3 text-sm"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setRejectTarget(null)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-medium text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={processingId === rejectTarget.id}
                  className="rounded-lg bg-red-700 px-4 py-2 text-xs font-semibold text-white hover:bg-red-800"
                >
                  Confirm Rejection
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
