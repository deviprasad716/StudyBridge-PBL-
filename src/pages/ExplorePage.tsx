import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { BookOpen, FilterX, Search } from 'lucide-react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { NoteCard } from '../components/NoteCard.tsx';
import { NoteSkeleton } from '../components/NoteSkeleton.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { useToast } from '../context/ToastContext.tsx';
import {
  ACADEMIC_YEARS,
  DEPARTMENTS,
  FILE_TYPES,
  MODULES,
  SEMESTERS,
} from '../lib/constants.ts';
import type { NoteItem, SubjectItem } from '../types/index.ts';

export function ExplorePage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const { profile, authFetch } = useAuth();
  const { showToast } = useToast();

  const [queryInput, setQueryInput] = useState(searchParams.get('q') ?? '');
  const [department, setDepartment] = useState(searchParams.get('department') ?? 'All');
  const [semester, setSemester] = useState(searchParams.get('semester') ?? 'All');
  const [subject, setSubject] = useState(searchParams.get('subject') ?? 'All');
  const [moduleFilter, setModuleFilter] = useState(searchParams.get('module') ?? 'All');
  const [academicYear, setAcademicYear] = useState(searchParams.get('academicYear') ?? 'All');
  const [fileType, setFileType] = useState(searchParams.get('fileType') ?? 'All');
  const [source, setSource] = useState(searchParams.get('source') ?? 'All');
  const [sort, setSort] = useState(searchParams.get('sort') ?? 'latest');

  const [notes, setNotes] = useState<NoteItem[]>([]);
  const [subjects, setSubjects] = useState<SubjectItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState<number | null>(null);

  useEffect(() => {
    fetch('/api/subjects')
      .then((r) => (r.ok ? r.json() : { subjects: [] }))
      .then((data) => setSubjects(data.subjects ?? []))
      .catch(() => {});
  }, []);

  const fetchNotes = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      const q = searchParams.get('q') ?? '';
      if (q) params.set('q', q);
      if (department !== 'All') params.set('department', department);
      if (semester !== 'All') params.set('semester', semester);
      if (subject !== 'All') params.set('subject', subject);
      if (moduleFilter !== 'All') params.set('module', moduleFilter);
      if (academicYear !== 'All') params.set('academicYear', academicYear);
      if (fileType !== 'All') params.set('fileType', fileType);
      if (source !== 'All') params.set('source', source);
      params.set('sort', sort);

      const fetcher = profile ? authFetch : fetch;
      const res = await fetcher(`/api/notes?${params.toString()}`);
      if (!res.ok) throw new Error('Failed to fetch notes');
      const data = await res.json();
      setNotes(data.notes ?? []);
    } catch {
      showToast('error', 'Unable to load notes', 'Please refresh or adjust filters.');
    } finally {
      setLoading(false);
    }
  }, [
    searchParams,
    department,
    semester,
    subject,
    moduleFilter,
    academicYear,
    fileType,
    source,
    sort,
    profile,
    authFetch,
    showToast,
  ]);

  useEffect(() => {
    fetchNotes();
  }, [fetchNotes]);

  const handleSearchSubmit = (e: FormEvent) => {
    e.preventDefault();
    const next = new URLSearchParams(searchParams);
    if (queryInput.trim()) {
      next.set('q', queryInput.trim());
    } else {
      next.delete('q');
    }
    setSearchParams(next);
  };

  const resetAllFilters = () => {
    setQueryInput('');
    setDepartment('All');
    setSemester('All');
    setSubject('All');
    setModuleFilter('All');
    setAcademicYear('All');
    setFileType('All');
    setSource('All');
    setSort('latest');
    setSearchParams(new URLSearchParams());
  };

  const handleToggleSave = async (noteId: number) => {
    if (!profile) {
      showToast('info', 'Sign in required', 'Sign in to bookmark study materials.');
      navigate('/auth');
      return;
    }
    setSavingId(noteId);
    try {
      const res = await authFetch(`/api/notes/${noteId}/save`, { method: 'POST' });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'Could not update bookmark');
      setNotes((prev) => prev.map((n) => (n.id === noteId ? { ...n, isSaved: data.saved } : n)));
      showToast('success', data.saved ? 'Note bookmarked' : 'Bookmark removed');
    } catch (err) {
      showToast('error', 'Action failed', err instanceof Error ? err.message : 'Try again.');
    } finally {
      setSavingId(null);
    }
  };

  const filteredSubjects = subjects.filter(
    (s) =>
      (department === 'All' || s.department === department) &&
      (semester === 'All' || s.semester === Number(semester)),
  );

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-6 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-tight text-slate-950">
            Explore Verified Study Notes
          </h1>
          <p className="mt-1.5 text-sm text-slate-600">
            Filter verified academic PDFs by department, semester, subject, module, and resource type.
          </p>
        </div>
        <Link
          to="/upload"
          className="inline-flex items-center justify-center rounded-xl bg-blue-900 px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-blue-800 whitespace-nowrap shrink-0"
        >
          Upload Resource
        </Link>
      </div>

      {/* Search & Filters */}
      <div className="mt-6 rounded-xl border border-slate-200 bg-white p-5">
        <form onSubmit={handleSearchSubmit} className="flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              value={queryInput}
              onChange={(e) => setQueryInput(e.target.value)}
              placeholder="Search by note title, subject, keyword, or uploader..."
              aria-label="Search notes"
              className="h-11 w-full rounded-lg border border-slate-300 bg-white pl-10 pr-4 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-800 focus:outline-none focus:ring-2 focus:ring-blue-800/15"
            />
          </div>
          <button
            type="submit"
            className="inline-flex h-11 items-center justify-center rounded-lg bg-blue-900 px-5 text-sm font-semibold text-white hover:bg-blue-800 whitespace-nowrap shrink-0"
          >
            Search
          </button>
        </form>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-4 lg:grid-cols-4">
          <div>
            <label htmlFor="filter-dept" className="block text-xs font-medium text-slate-600">
              Department
            </label>
            <select
              id="filter-dept"
              value={department}
              onChange={(e) => {
                setDepartment(e.target.value);
                setSubject('All');
              }}
              className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-blue-800 focus:outline-none"
            >
              <option value="All">All Departments</option>
              {DEPARTMENTS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="filter-sem" className="block text-xs font-medium text-slate-600">
              Semester
            </label>
            <select
              id="filter-sem"
              value={semester}
              onChange={(e) => setSemester(e.target.value)}
              className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-blue-800 focus:outline-none"
            >
              <option value="All">All Semesters</option>
              {SEMESTERS.map((s) => (
                <option key={s} value={String(s)}>
                  Semester {s}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="filter-subject" className="block text-xs font-medium text-slate-600">
              Subject
            </label>
            <select
              id="filter-subject"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-blue-800 focus:outline-none"
            >
              <option value="All">All Subjects</option>
              {filteredSubjects.map((s) => (
                <option key={s.id} value={s.name}>
                  {s.code} — {s.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="filter-module" className="block text-xs font-medium text-slate-600">
              Module
            </label>
            <select
              id="filter-module"
              value={moduleFilter}
              onChange={(e) => setModuleFilter(e.target.value)}
              className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-blue-800 focus:outline-none"
            >
              <option value="All">All Modules</option>
              {MODULES.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="filter-year" className="block text-xs font-medium text-slate-600">
              Academic Year
            </label>
            <select
              id="filter-year"
              value={academicYear}
              onChange={(e) => setAcademicYear(e.target.value)}
              className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-blue-800 focus:outline-none"
            >
              <option value="All">All Academic Years</option>
              {ACADEMIC_YEARS.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="filter-type" className="block text-xs font-medium text-slate-600">
              Material Type
            </label>
            <select
              id="filter-type"
              value={fileType}
              onChange={(e) => setFileType(e.target.value)}
              className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-blue-800 focus:outline-none"
            >
              <option value="All">All File Types</option>
              {FILE_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="filter-source" className="block text-xs font-medium text-slate-600">
              Resource Origin
            </label>
            <select
              id="filter-source"
              value={source}
              onChange={(e) => setSource(e.target.value)}
              className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-blue-800 focus:outline-none"
            >
              <option value="All">All Verified Sources</option>
              <option value="community">Student Uploads Only</option>
              <option value="sample">Sample Demo Materials</option>
            </select>
          </div>

          <div>
            <label htmlFor="filter-sort" className="block text-xs font-medium text-slate-600">
              Sort By
            </label>
            <select
              id="filter-sort"
              value={sort}
              onChange={(e) => setSort(e.target.value)}
              className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-blue-800 focus:outline-none"
            >
              <option value="latest">Latest Uploads</option>
              <option value="downloads">Most Downloaded</option>
              <option value="rating">Highest Rated</option>
            </select>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3 text-xs text-slate-500">
          <span className="tabular-nums">
            Showing <strong className="text-slate-900">{notes.length}</strong> verified resource
            {notes.length === 1 ? '' : 's'}
          </span>
          <button
            type="button"
            onClick={resetAllFilters}
            className="inline-flex items-center gap-1.5 font-medium text-slate-600 hover:text-blue-900"
          >
            <FilterX className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Reset all filters</span>
          </button>
        </div>
      </div>

      {/* Results */}
      {loading ? (
        <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <NoteSkeleton key={i} />
          ))}
        </div>
      ) : notes.length === 0 ? (
        <div className="mt-10 flex flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white px-6 py-16 text-center">
          <BookOpen className="h-10 w-10 text-slate-300" aria-hidden="true" />
          <h2 className="mt-4 font-display text-lg font-semibold text-slate-900">
            No matching verified notes found
          </h2>
          <p className="mt-1.5 max-w-md text-sm text-slate-600">
            Try clearing one or more filters, or share your own notes for this subject so other
            students can benefit.
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={resetAllFilters}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50"
            >
              Clear Filters
            </button>
            <Link
              to="/upload"
              className="rounded-lg bg-blue-900 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800"
            >
              Upload Study Notes
            </Link>
          </div>
        </div>
      ) : (
        <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {notes.map((note) => (
            <NoteCard
              key={note.id}
              note={note}
              onToggleSave={handleToggleSave}
              saving={savingId === note.id}
            />
          ))}
        </div>
      )}
    </div>
  );
}
