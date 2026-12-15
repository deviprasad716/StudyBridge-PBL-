import { useEffect, useState, type FormEvent } from 'react';
import { ArrowRight, BookOpen, CheckCircle2, Search, ShieldCheck, UploadCloud } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { NoteCard } from '../components/NoteCard.tsx';
import { NoteSkeleton } from '../components/NoteSkeleton.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { useToast } from '../context/ToastContext.tsx';
import type { NoteItem, PlatformStats, SubjectItem } from '../types/index.ts';

export function HomePage() {
  const navigate = useNavigate();
  const { profile, authFetch } = useAuth();
  const { showToast } = useToast();

  const [searchQuery, setSearchQuery] = useState('');
  const [stats, setStats] = useState<PlatformStats | null>(null);
  const [featuredNotes, setFeaturedNotes] = useState<NoteItem[]>([]);
  const [subjects, setSubjects] = useState<SubjectItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState<number | null>(null);
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [deskImgFailed, setDeskImgFailed] = useState(false);

  useEffect(() => {
    let active = true;
    async function loadLandingData() {
      setLoading(true);
      try {
        const fetcher = profile ? authFetch : fetch;
        const [statsRes, notesRes, subjectsRes] = await Promise.all([
          fetch('/api/stats'),
          fetcher('/api/notes?sort=latest&limit=6'),
          fetch('/api/subjects'),
        ]);
        if (!active) return;
        if (statsRes.ok) {
          setStats(await statsRes.json());
        }
        if (notesRes.ok) {
          const data = await notesRes.json();
          setFeaturedNotes(data.notes ?? []);
        }
        if (subjectsRes.ok) {
          const data = await subjectsRes.json();
          setSubjects((data.subjects ?? []).slice(0, 6));
        }
      } catch {
        // Keep clean UI if transient network issue occurs
      } finally {
        if (active) setLoading(false);
      }
    }
    loadLandingData();
  }, [profile, authFetch]);

  const handleSearch = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = searchQuery.trim();
    navigate(trimmed ? `/explore?q=${encodeURIComponent(trimmed)}` : '/explore');
  };

  const handleToggleSave = async (noteId: number) => {
    if (!profile) {
      showToast('info', 'Sign in required', 'Please sign in to bookmark notes to your dashboard.');
      navigate('/auth');
      return;
    }
    setSavingId(noteId);
    try {
      const res = await authFetch(`/api/notes/${noteId}/save`, { method: 'POST' });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'Could not update bookmark');
      setFeaturedNotes((prev) =>
        prev.map((n) => (n.id === noteId ? { ...n, isSaved: data.saved } : n)),
      );
      showToast(
        'success',
        data.saved ? 'Saved to Dashboard' : 'Removed from Saved Notes',
      );
    } catch (err) {
      showToast('error', 'Action failed', err instanceof Error ? err.message : 'Try again.');
    } finally {
      setSavingId(null);
    }
  };

  const departmentTiles = [
    {
      code: 'CSE',
      name: 'Computer Science & Engineering',
      focus: 'Algorithms, DBMS, Operating Systems, Networks',
    },
    {
      code: 'AIML',
      name: 'AI & Machine Learning',
      focus: 'Machine Learning, Deep Learning, NLP, Search',
    },
    {
      code: 'ECE',
      name: 'Electronics & Communication',
      focus: 'Digital Logic, Computer Architecture, Signals',
    },
    {
      code: 'ISE',
      name: 'Information Science',
      focus: 'Software Engineering, Distributed Systems, Web',
    },
  ];

  return (
    <div>
      {/* Hero Section */}
      <section className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
          <div className="grid gap-10 lg:grid-cols-12 lg:items-stretch">
            <div className="flex flex-col justify-center lg:col-span-6">
              <p className="text-sm font-semibold text-sky-700">
                Bridge the Gap. Share the Knowledge.
              </p>
              <h1 className="mt-3 font-display text-4xl font-extrabold tracking-tight text-slate-950 sm:text-5xl text-balance leading-[1.12]">
                Your Knowledge. Everyone&apos;s Advantage.
              </h1>
              <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-600">
                StudyBridge connects college students through peer-reviewed lecture notes, solved
                question papers, and module-wise reference guides. Every submission goes through
                verification before joining the public archive.
              </p>

              {/* Search Bar */}
              <form onSubmit={handleSearch} className="mt-7 flex flex-col gap-3 sm:flex-row">
                <div className="relative flex-1">
                  <Search
                    className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search subjects, modules, question papers, or uploaders..."
                    aria-label="Search study materials"
                    className="h-12 w-full rounded-xl border border-slate-300 bg-white pl-10 pr-4 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-800 focus:outline-none focus:ring-2 focus:ring-blue-800/15"
                  />
                </div>
                <button
                  type="submit"
                  className="inline-flex h-12 items-center justify-center rounded-xl bg-blue-900 px-6 text-sm font-semibold text-white transition-colors hover:bg-blue-800 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-blue-700"
                >
                  Search Notes
                </button>
              </form>

              {/* CTA Actions */}
              <div className="mt-6 flex flex-wrap items-center gap-3">
                <Link
                  to="/explore"
                  className="inline-flex items-center gap-2 rounded-xl bg-blue-950 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-900 whitespace-nowrap shrink-0"
                >
                  <span>Explore Notes</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <Link
                  to="/upload"
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-800 transition-colors hover:border-blue-400 hover:text-blue-900 whitespace-nowrap shrink-0"
                >
                  <UploadCloud className="h-4 w-4 text-sky-700" aria-hidden="true" />
                  <span>Share Your Notes</span>
                </Link>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="relative h-64 overflow-hidden rounded-2xl border border-slate-200 bg-slate-100 sm:h-80 lg:h-full lg:min-h-[380px]">
                {!heroImgFailed ? (
                  <img
                    src="/src/assets/images/hero_studybridge_campus_1797255033672.jpg"
                    alt="University students collaborating with study notes and laptops in a modern library"
                    referrerPolicy="no-referrer"
                    onError={() => setHeroImgFailed(true)}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-blue-950 via-blue-900 to-sky-800 p-8 text-center text-white">
                    <BookOpen className="h-12 w-12 text-sky-300" />
                    <p className="mt-3 font-display text-lg font-semibold">
                      Verified Academic Resource Repository
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* 4-Column Platform Statistics Strip */}
          <div className="mt-10 grid grid-cols-2 gap-4 border-t border-slate-200 pt-8 sm:grid-cols-4">
            <div className="rounded-xl border border-slate-200 bg-slate-50 px-5 py-4">
              <p className="text-xs font-medium text-slate-500">Total Students</p>
              <p className="mt-1 font-display text-2xl font-bold text-slate-950 tabular-nums">
                {stats ? stats.totalStudents.toLocaleString() : '—'}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 px-5 py-4">
              <p className="text-xs font-medium text-slate-500">Total Notes Shared</p>
              <p className="mt-1 font-display text-2xl font-bold text-slate-950 tabular-nums">
                {stats ? stats.totalNotes.toLocaleString() : '—'}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 px-5 py-4">
              <p className="text-xs font-medium text-slate-500">Verified Resources</p>
              <p className="mt-1 font-display text-2xl font-bold text-blue-900 tabular-nums">
                {stats ? stats.verifiedResources.toLocaleString() : '—'}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 px-5 py-4">
              <p className="text-xs font-medium text-slate-500">Total Downloads</p>
              <p className="mt-1 font-display text-2xl font-bold text-sky-700 tabular-nums">
                {stats ? stats.totalDownloads.toLocaleString() : '—'}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Featured & Recently Uploaded Notes */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <h2 className="font-display text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">
              Featured &amp; Recently Verified Notes
            </h2>
            <p className="mt-1.5 text-sm text-slate-600">
              Every resource shown here has passed academic verification review and is ready to preview or download.
            </p>
          </div>
          <Link
            to="/explore"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue-900 hover:text-blue-700 whitespace-nowrap shrink-0"
          >
            <span>Browse all materials</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>

        <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {loading
            ? Array.from({ length: 6 }).map((_, idx) => <NoteSkeleton key={idx} />)
            : featuredNotes.map((note) => (
                <NoteCard
                  key={note.id}
                  note={note}
                  onToggleSave={handleToggleSave}
                  saving={savingId === note.id}
                />
              ))}
        </div>
      </section>

      {/* Popular Subjects & Departments */}
      <section className="border-y border-slate-200 bg-white">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <h2 className="font-display text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">
                Popular Departments &amp; Subjects
              </h2>
              <p className="mt-1.5 text-sm text-slate-600">
                Jump directly into curated module notes and question banks by engineering stream.
              </p>
            </div>
          </div>

          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {departmentTiles.map((dept) => {
              const deptStat = stats?.departments.find((d) => d.department === dept.code);
              return (
                <Link
                  key={dept.code}
                  to={`/explore?department=${encodeURIComponent(dept.code)}`}
                  className="group rounded-xl border border-slate-200 bg-slate-50 p-5 transition-colors hover:border-blue-400 hover:bg-white"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono-tabular text-sm font-semibold text-blue-900">
                      {dept.code}
                    </span>
                    <span className="text-xs text-slate-500 tabular-nums">
                      {deptStat ? `${deptStat.count} verified` : 'Explore'}
                    </span>
                  </div>
                  <h3 className="mt-2 font-display text-base font-semibold text-slate-900 group-hover:text-blue-900">
                    {dept.name}
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{dept.focus}</p>
                </Link>
              );
            })}
          </div>

          {subjects.length > 0 && (
            <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {subjects.map((subj) => (
                <Link
                  key={subj.id}
                  to={`/explore?subject=${encodeURIComponent(subj.name)}`}
                  className="flex items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white px-4 py-3.5 transition-colors hover:border-sky-400"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-mono-tabular text-slate-500">
                      {subj.code} · {subj.department} · Sem {subj.semester}
                    </p>
                    <p className="mt-0.5 truncate text-sm font-semibold text-slate-900">
                      {subj.name}
                    </p>
                  </div>
                  <ArrowRight className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
                </Link>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* How StudyBridge Works */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <h2 className="font-display text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">
            How StudyBridge Works
          </h2>
          <p className="mt-1.5 text-sm text-slate-600">
            A structured workflow designed to keep campus study libraries accurate, searchable, and clutter-free.
          </p>
        </div>

        <div className="mt-8 grid gap-6 md:grid-cols-3">
          <div className="rounded-xl border border-slate-200 bg-white p-6">
            <p className="font-mono-tabular text-sm font-semibold text-blue-900">01. Upload &amp; Tag</p>
            <h3 className="mt-2 font-display text-lg font-semibold text-slate-950">
              Submit Module PDFs
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              Upload lecture notes, solved assignments, or previous question papers tagged by
              department, semester, subject, module, and academic year.
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-6">
            <p className="font-mono-tabular text-sm font-semibold text-violet-700">02. Verification</p>
            <h3 className="mt-2 font-display text-lg font-semibold text-slate-950">
              Admin Quality Review
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              Every new PDF receives Pending Verification status until an academic reviewer previews
              the document and approves or returns actionable feedback.
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-6">
            <p className="font-mono-tabular text-sm font-semibold text-sky-700">03. Learn &amp; Rate</p>
            <h3 className="mt-2 font-display text-lg font-semibold text-slate-950">
              Discover &amp; Bookmark
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              Search verified resources, preview PDFs in-browser, download for offline revision,
              leave peer reviews, or flag outdated material.
            </p>
          </div>
        </div>
      </section>

      {/* Why Choose StudyBridge */}
      <section className="border-t border-slate-200 bg-white">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
          <div className="grid gap-10 lg:grid-cols-12 lg:items-center">
            <div className="lg:col-span-5">
              <div className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-100">
                {!deskImgFailed ? (
                  <img
                    src="/src/assets/images/feature_verification_desk_1797255034020.jpg"
                    alt="Organized printed computer science lecture notes and tablet diagrams on a desk"
                    referrerPolicy="no-referrer"
                    onError={() => setDeskImgFailed(true)}
                    className="h-full w-full object-cover aspect-[4/3]"
                  />
                ) : (
                  <div className="flex aspect-[4/3] items-center justify-center bg-slate-100 p-8">
                    <ShieldCheck className="h-14 w-14 text-blue-900" />
                  </div>
                )}
              </div>
            </div>

            <div className="lg:col-span-7">
              <h2 className="font-display text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl text-balance">
                Why Students &amp; Study Groups Trust StudyBridge
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-slate-600">
                Shared Google Drive folders quickly fill up with mislabeled scans and broken links.
                StudyBridge brings structured academic indexing and peer accountability to your campus.
              </p>

              <div className="mt-7 grid gap-5 sm:grid-cols-2">
                <div className="flex items-start gap-3">
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-blue-900" aria-hidden="true" />
                  <div>
                    <h3 className="font-display text-sm font-semibold text-slate-900">
                      Strict Verification Gate
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600">
                      Unverified uploads stay isolated until reviewed, preventing low-quality spam from
                      cluttering search results.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-blue-900" aria-hidden="true" />
                  <div>
                    <h3 className="font-display text-sm font-semibold text-slate-900">
                      Instant PDF Previews
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600">
                      Inspect pages, syllabus coverage, and legibility directly in your browser before
                      downloading.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-blue-900" aria-hidden="true" />
                  <div>
                    <h3 className="font-display text-sm font-semibold text-slate-900">
                      Community Reporting
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600">
                      Students can flag duplicate files or syllabus errors directly to moderators for
                      prompt resolution.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-blue-900" aria-hidden="true" />
                  <div>
                    <h3 className="font-display text-sm font-semibold text-slate-900">
                      Personal Study Workspace
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600">
                      Track your uploaded materials, verification feedback, saved bookmarks, and
                      download history in one place.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
