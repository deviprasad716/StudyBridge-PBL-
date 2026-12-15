import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  Bookmark,
  Download,
  Flag,
  Star,
  User as UserIcon,
  X,
} from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { NoteCard } from '../components/NoteCard.tsx';
import { PdfViewer } from '../components/PdfViewer.tsx';
import { StatusIndicator } from '../components/StatusIndicator.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { useToast } from '../context/ToastContext.tsx';
import { REPORT_REASONS, formatBytes, formatDateShort } from '../lib/constants.ts';
import type { NoteItem, NoteReview } from '../types/index.ts';

interface UploaderInfo {
  id: number;
  fullName: string;
  department: string;
  semester: number;
  college: string;
  bio: string;
  avatarUrl: string;
}

export function NoteDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { profile, authFetch, getAuthToken } = useAuth();
  const { showToast } = useToast();

  const [note, setNote] = useState<NoteItem | null>(null);
  const [uploader, setUploader] = useState<UploaderInfo | null>(null);
  const [reviews, setReviews] = useState<NoteReview[]>([]);
  const [relatedNotes, setRelatedNotes] = useState<NoteItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [downloading, setDownloading] = useState(false);
  const [saving, setSaving] = useState(false);

  // Review state
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  // Report modal state
  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState<string>(REPORT_REASONS[0]);
  const [reportDetails, setReportDetails] = useState('');
  const [submittingReport, setSubmittingReport] = useState(false);

  const loadDetail = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      const fetcher = profile ? authFetch : fetch;
      const res = await fetcher(`/api/notes/${id}`);
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || 'Could not load study note.');
      }
      setNote(data.note);
      setUploader(data.uploader);
      setReviews(data.reviews ?? []);
      setRelatedNotes(data.relatedNotes ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load note.');
    } finally {
      setLoading(false);
    }
  }, [id, profile, authFetch]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  const handleDownload = async () => {
    if (!note) return;
    setDownloading(true);
    try {
      const token = await getAuthToken();
      const headers: HeadersInit = {};
      if (token) headers['Authorization'] = `Bearer ${token}`;

      const fileRes = await fetch(`/api/notes/${note.id}/file?download=1`, { headers });
      if (!fileRes.ok) {
        const errData = await fileRes.json().catch(() => null);
        throw new Error(errData?.error || 'Download restricted.');
      }

      const blob = await fileRes.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = note.fileName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);

      if (note.verificationStatus === 'Verified') {
        const countRes = await (profile ? authFetch : fetch)(`/api/notes/${note.id}/download`, {
          method: 'POST',
        });
        if (countRes.ok) {
          const data = await countRes.json();
          setNote((prev) => (prev ? { ...prev, downloadCount: data.downloadCount } : prev));
        }
      }

      showToast('success', 'Download started', `${note.fileName} saved to your device.`);
    } catch (err) {
      showToast('error', 'Download failed', err instanceof Error ? err.message : 'Try again.');
    } finally {
      setDownloading(false);
    }
  };

  const handleToggleSave = async () => {
    if (!note) return;
    if (!profile) {
      showToast('info', 'Sign in required', 'Sign in to bookmark study materials.');
      navigate('/auth');
      return;
    }
    setSaving(true);
    try {
      const res = await authFetch(`/api/notes/${note.id}/save`, { method: 'POST' });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'Could not update bookmark.');
      setNote((prev) => (prev ? { ...prev, isSaved: data.saved } : prev));
      showToast('success', data.saved ? 'Note saved to dashboard' : 'Removed from saved notes');
    } catch (err) {
      showToast('error', 'Bookmark failed', err instanceof Error ? err.message : 'Try again.');
    } finally {
      setSaving(false);
    }
  };

  const handleReviewSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!note) return;
    if (!profile) {
      showToast('info', 'Sign in required', 'Sign in to rate and review notes.');
      navigate('/auth');
      return;
    }
    if (comment.trim().length < 4) {
      showToast('error', 'Review too short', 'Please write at least a brief comment.');
      return;
    }
    setSubmittingReview(true);
    try {
      const res = await authFetch(`/api/notes/${note.id}/reviews`, {
        method: 'POST',
        body: JSON.stringify({ rating, comment: comment.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'Failed to submit review.');
      showToast('success', 'Review submitted', 'Thank you for helping other students.');
      setComment('');
      await loadDetail();
    } catch (err) {
      showToast('error', 'Review failed', err instanceof Error ? err.message : 'Try again.');
    } finally {
      setSubmittingReview(false);
    }
  };

  const handleReportSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!note) return;
    if (!profile) {
      showToast('info', 'Sign in required', 'Sign in to report content issues.');
      navigate('/auth');
      return;
    }
    setSubmittingReport(true);
    try {
      const res = await authFetch(`/api/notes/${note.id}/report`, {
        method: 'POST',
        body: JSON.stringify({ reason: reportReason, details: reportDetails.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'Failed to submit report.');
      showToast('success', 'Report received', 'An administrator will review this resource.');
      setReportDetails('');
      setReportOpen(false);
    } catch (err) {
      showToast('error', 'Report failed', err instanceof Error ? err.message : 'Try again.');
    } finally {
      setSubmittingReport(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="h-6 w-40 rounded bg-slate-200 animate-pulse" />
        <div className="mt-6 h-12 w-2/3 rounded bg-slate-200 animate-pulse" />
        <div className="mt-8 grid gap-8 lg:grid-cols-12">
          <div className="h-[520px] rounded-xl bg-slate-200 animate-pulse lg:col-span-8" />
          <div className="h-72 rounded-xl bg-slate-200 animate-pulse lg:col-span-4" />
        </div>
      </div>
    );
  }

  if (error || !note) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center">
        <h1 className="font-display text-2xl font-bold text-slate-900">Resource Unavailable</h1>
        <p className="mt-2 text-sm text-slate-600">{error || 'Note could not be found.'}</p>
        <Link
          to="/explore"
          className="mt-6 inline-flex items-center gap-2 rounded-lg bg-blue-900 px-4 py-2 text-sm font-semibold text-white"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to Explore</span>
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <Link
        to="/explore"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-blue-900"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        <span>Back to Explore Notes</span>
      </Link>

      <div className="mt-6 grid gap-8 lg:grid-cols-12">
        {/* Main Column */}
        <div className="lg:col-span-8 space-y-6">
          <div className="rounded-xl border border-slate-200 bg-white p-6">
            <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
              <span>
                {note.department} · Semester {note.semester} · {note.module} · AY {note.academicYear}
              </span>
              <StatusIndicator status={note.verificationStatus} />
            </div>

            <h1 className="mt-3 font-display text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl text-balance">
              {note.title}
            </h1>

            <p className="mt-2 text-sm font-semibold text-sky-700">
              {note.subjectName} · {note.fileType} · {note.isSample ? 'Sample Demonstration Material' : 'Verified Student Contribution'}
            </p>

            <p className="mt-4 text-sm leading-relaxed text-slate-700">{note.description}</p>

            {note.verificationStatus === 'Rejected' && note.rejectionReason && (
              <div className="mt-4 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-900">
                <p className="font-semibold">Admin Rejection Feedback</p>
                <p className="mt-1 text-xs">{note.rejectionReason}</p>
              </div>
            )}

            <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-slate-100 pt-5">
              <button
                type="button"
                onClick={handleDownload}
                disabled={downloading}
                className="inline-flex items-center gap-2 rounded-xl bg-blue-900 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-800 disabled:opacity-60"
              >
                <Download className="h-4 w-4" aria-hidden="true" />
                <span>{downloading ? 'Preparing PDF...' : `Download PDF (${formatBytes(note.fileSize)})`}</span>
              </button>

              {note.verificationStatus === 'Verified' && (
                <button
                  type="button"
                  onClick={handleToggleSave}
                  disabled={saving}
                  className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-medium transition-colors ${
                    note.isSaved
                      ? 'border-blue-300 bg-blue-50 text-blue-900'
                      : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <Bookmark className={`h-4 w-4 ${note.isSaved ? 'fill-current' : ''}`} aria-hidden="true" />
                  <span>{note.isSaved ? 'Saved' : 'Save Note'}</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  if (!profile) {
                    showToast('info', 'Sign in required', 'Sign in to report content issues.');
                    navigate('/auth');
                    return;
                  }
                  setReportOpen(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-600 hover:border-red-300 hover:text-red-700"
              >
                <Flag className="h-4 w-4" aria-hidden="true" />
                <span>Report Issue</span>
              </button>
            </div>
          </div>

          {/* PDF Document Preview */}
          <PdfViewer noteId={note.id} title={note.title} fileName={note.fileName} />

          {/* Ratings & Reviews */}
          <section className="rounded-xl border border-slate-200 bg-white p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-lg font-bold text-slate-950">
                Ratings &amp; Peer Reviews
              </h2>
              <div className="flex items-center gap-2 text-sm text-slate-700 tabular-nums">
                <Star className="h-4 w-4 fill-amber-400 text-amber-400" aria-hidden="true" />
                <span className="font-semibold">
                  {note.ratingCount > 0 ? note.averageRating.toFixed(1) : 'No ratings yet'}
                </span>
                <span className="text-slate-500">({note.ratingCount} reviews)</span>
              </div>
            </div>

            {note.verificationStatus === 'Verified' && (
              <form onSubmit={handleReviewSubmit} className="mt-5 border-t border-slate-100 pt-5">
                <p className="text-xs font-semibold text-slate-700">Leave a review</p>
                <div className="mt-2 flex items-center gap-1.5">
                  {[1, 2, 3, 4, 5].map((starVal) => (
                    <button
                      key={starVal}
                      type="button"
                      onClick={() => setRating(starVal)}
                      aria-label={`Rate ${starVal} stars`}
                      className="rounded p-1 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-blue-700"
                    >
                      <Star
                        className={`h-5 w-5 ${
                          starVal <= rating ? 'fill-amber-400 text-amber-400' : 'text-slate-300'
                        }`}
                      />
                    </button>
                  ))}
                  <span className="ml-2 text-xs text-slate-500 tabular-nums">{rating} / 5</span>
                </div>
                <textarea
                  rows={3}
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="Share how clear, accurate, or helpful these notes were for your coursework..."
                  className="mt-3 w-full rounded-lg border border-slate-300 p-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-800 focus:outline-none"
                />
                <div className="mt-3 flex justify-end">
                  <button
                    type="submit"
                    disabled={submittingReview}
                    className="rounded-lg bg-blue-900 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-60"
                  >
                    {submittingReview ? 'Submitting...' : 'Submit Review'}
                  </button>
                </div>
              </form>
            )}

            <div className="mt-6 space-y-4 border-t border-slate-100 pt-5">
              {reviews.length === 0 ? (
                <p className="text-sm text-slate-500">
                  No peer reviews yet. Be the first student to rate this resource.
                </p>
              ) : (
                reviews.map((rev) => (
                  <div key={rev.id} className="border-b border-slate-100 pb-4 last:border-b-0 last:pb-0">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-slate-900">
                        {rev.reviewerName}{' '}
                        <span className="font-normal text-xs text-slate-500">
                          · {rev.reviewerDepartment}
                        </span>
                      </span>
                      <span className="text-xs text-slate-400">{formatDateShort(rev.createdAt)}</span>
                    </div>
                    <div className="mt-1 flex items-center gap-1">
                      {Array.from({ length: 5 }).map((_, i) => (
                        <Star
                          key={i}
                          className={`h-3.5 w-3.5 ${
                            i < rev.rating ? 'fill-amber-400 text-amber-400' : 'text-slate-200'
                          }`}
                        />
                      ))}
                    </div>
                    <p className="mt-2 text-sm text-slate-700">{rev.comment}</p>
                  </div>
                ))
              )}
            </div>
          </section>
        </div>

        {/* Sidebar Column */}
        <aside className="lg:col-span-4 space-y-6">
          {/* Resource Statistics */}
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <h2 className="font-display text-sm font-semibold text-slate-900">Document Details</h2>
            <dl className="mt-4 space-y-3 text-sm">
              <div className="flex justify-between gap-4 border-b border-slate-100 pb-2">
                <dt className="text-slate-500">Downloads</dt>
                <dd className="font-semibold text-slate-900 tabular-nums">{note.downloadCount}</dd>
              </div>
              <div className="flex justify-between gap-4 border-b border-slate-100 pb-2">
                <dt className="text-slate-500">File Size</dt>
                <dd className="font-mono-tabular text-slate-900">{formatBytes(note.fileSize)}</dd>
              </div>
              <div className="flex justify-between gap-4 border-b border-slate-100 pb-2">
                <dt className="text-slate-500">Uploaded On</dt>
                <dd className="text-slate-900">{formatDateShort(note.createdAt)}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-slate-500">Classification</dt>
                <dd className="text-slate-900">{note.isSample ? 'Sample Demo' : 'Student Upload'}</dd>
              </div>
            </dl>
          </div>

          {/* Uploader Information */}
          {uploader && (
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <h2 className="font-display text-sm font-semibold text-slate-900">Uploaded By</h2>
              <div className="mt-4 flex items-center gap-3">
                {uploader.avatarUrl ? (
                  <img
                    src={uploader.avatarUrl}
                    alt={uploader.fullName}
                    referrerPolicy="no-referrer"
                    className="h-11 w-11 rounded-full object-cover border border-slate-200"
                  />
                ) : (
                  <div className="flex h-11 w-11 items-center justify-center rounded-full bg-blue-50 text-blue-900">
                    <UserIcon className="h-5 w-5" />
                  </div>
                )}
                <div className="min-w-0">
                  <p className="truncate font-display text-sm font-semibold text-slate-900">
                    {uploader.fullName}
                  </p>
                  <p className="text-xs text-slate-500">
                    {uploader.department} · Semester {uploader.semester}
                  </p>
                </div>
              </div>
              {uploader.college && (
                <p className="mt-3 text-xs font-medium text-slate-700">{uploader.college}</p>
              )}
              {uploader.bio && (
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{uploader.bio}</p>
              )}
            </div>
          )}

          {/* Related Notes */}
          {relatedNotes.length > 0 && (
            <div className="space-y-3">
              <h2 className="font-display text-sm font-semibold text-slate-900">
                Related {note.department} Resources
              </h2>
              <div className="space-y-4">
                {relatedNotes.map((rel) => (
                  <NoteCard key={rel.id} note={rel} />
                ))}
              </div>
            </div>
          )}
        </aside>
      </div>

      {/* Report Modal */}
      {reportOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="report-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4"
        >
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h2 id="report-modal-title" className="font-display text-lg font-bold text-slate-950">
                Report Study Resource
              </h2>
              <button
                type="button"
                onClick={() => setReportOpen(false)}
                aria-label="Close modal"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-1.5 text-xs text-slate-600">
              Flagging inaccurate, duplicate, or low-quality content helps moderators keep StudyBridge reliable.
            </p>
            <form onSubmit={handleReportSubmit} className="mt-4 space-y-4">
              <div>
                <label htmlFor="report-reason" className="block text-xs font-medium text-slate-700">
                  Issue Category
                </label>
                <select
                  id="report-reason"
                  value={reportReason}
                  onChange={(e) => setReportReason(e.target.value)}
                  className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-blue-800 focus:outline-none"
                >
                  {REPORT_REASONS.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="report-details" className="block text-xs font-medium text-slate-700">
                  Additional Details
                </label>
                <textarea
                  id="report-details"
                  rows={3}
                  value={reportDetails}
                  onChange={(e) => setReportDetails(e.target.value)}
                  placeholder="Describe the page, error, or duplicate link..."
                  className="mt-1 w-full rounded-lg border border-slate-300 p-3 text-sm text-slate-900 focus:border-blue-800 focus:outline-none"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setReportOpen(false)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingReport}
                  className="rounded-lg bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-60"
                >
                  {submittingReport ? 'Submitting...' : 'Submit Report'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
