import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { CheckCircle2, FileText, Trash2, UploadCloud } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.tsx';
import { useToast } from '../context/ToastContext.tsx';
import {
  ACADEMIC_YEARS,
  DEPARTMENTS,
  FILE_TYPES,
  MODULES,
  SEMESTERS,
  formatBytes,
} from '../lib/constants.ts';
import type { SubjectItem } from '../types/index.ts';

const MAX_PDF_BYTES = 10 * 1024 * 1024;

export function UploadPage() {
  const navigate = useNavigate();
  const { profile, getAuthToken } = useAuth();
  const { showToast } = useToast();

  const [subjects, setSubjects] = useState<SubjectItem[]>([]);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [department, setDepartment] = useState<string>(profile?.department || 'CSE');
  const [semester, setSemester] = useState<number>(profile?.semester || 3);
  const [subjectId, setSubjectId] = useState<string>('');
  const [customSubject, setCustomSubject] = useState('');
  const [moduleName, setModuleName] = useState<string>('Module 1');
  const [academicYear, setAcademicYear] = useState<string>('2025-26');
  const [fileType, setFileType] = useState<string>('Lecture Notes');

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);

  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    fetch('/api/subjects')
      .then((r) => (r.ok ? r.json() : { subjects: [] }))
      .then((data) => setSubjects(data.subjects ?? []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const deptSubjects = subjects.filter((s) => s.department === department);

  const handleFileSelect = (file: File | undefined) => {
    setFileError(null);
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
      setPreviewUrl(null);
    }
    if (!file) {
      setSelectedFile(null);
      return;
    }

    const isPdfMime = file.type === 'application/pdf';
    const isPdfExt = file.name.toLowerCase().endsWith('.pdf');
    if (!isPdfMime && !isPdfExt) {
      setFileError('Only PDF documents (.pdf) are allowed.');
      setSelectedFile(null);
      return;
    }
    if (file.size > MAX_PDF_BYTES) {
      setFileError('File exceeds the 10 MB maximum upload size.');
      setSelectedFile(null);
      return;
    }

    setSelectedFile(file);
    setPreviewUrl(URL.createObjectURL(file));
  };

  const onFileInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    handleFileSelect(e.target.files?.[0]);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedFile) {
      setFileError('Please select a valid PDF document.');
      return;
    }

    const chosenSubject =
      subjectId === 'custom'
        ? customSubject.trim()
        : deptSubjects.find((s) => String(s.id) === subjectId)?.name || customSubject.trim();

    if (!chosenSubject) {
      showToast('error', 'Subject required', 'Select a subject or enter a custom subject name.');
      return;
    }

    if (title.trim().length < 4 || description.trim().length < 15) {
      showToast('error', 'Incomplete details', 'Enter a clear title (4+ chars) and description (15+ chars).');
      return;
    }

    const token = await getAuthToken();
    if (!token) {
      showToast('error', 'Session expired', 'Please sign in again.');
      navigate('/auth');
      return;
    }

    const formData = new FormData();
    formData.append('title', title.trim());
    formData.append('description', description.trim());
    formData.append('department', department);
    formData.append('semester', String(semester));
    if (subjectId && subjectId !== 'custom') {
      formData.append('subjectId', subjectId);
    }
    formData.append('subjectName', chosenSubject);
    formData.append('module', moduleName);
    formData.append('academicYear', academicYear);
    formData.append('fileType', fileType);
    formData.append('file', selectedFile);

    setUploading(true);
    setProgress(0);

    try {
      const response = await new Promise<{ status: number; body: { error?: string; note?: { id: number } } }>(
        (resolve, reject) => {
          const xhr = new XMLHttpRequest();
          xhr.open('POST', '/api/notes');
          xhr.setRequestHeader('Authorization', `Bearer ${token}`);

          xhr.upload.onprogress = (evt) => {
            if (evt.lengthComputable) {
              setProgress(Math.round((evt.loaded / evt.total) * 100));
            }
          };

          xhr.onload = () => {
            try {
              const parsed = JSON.parse(xhr.responseText || '{}');
              resolve({ status: xhr.status, body: parsed });
            } catch {
              resolve({ status: xhr.status, body: { error: 'Unexpected server response.' } });
            }
          };

          xhr.onerror = () => reject(new Error('Network error while uploading PDF.'));
          xhr.send(formData);
        },
      );

      if (response.status >= 400) {
        throw new Error(response.body.error || 'Upload failed.');
      }

      showToast(
        'success',
        'Notes uploaded for verification',
        'Your PDF received Pending Verification status and is now in the review queue.',
      );
      navigate('/dashboard');
    } catch (err) {
      showToast('error', 'Upload failed', err instanceof Error ? err.message : 'Please try again.');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="border-b border-slate-200 pb-6">
        <h1 className="font-display text-3xl font-bold tracking-tight text-slate-950">
          Upload Study Notes
        </h1>
        <p className="mt-1.5 text-sm text-slate-600">
          Share lecture notes, solved question papers, or reference PDFs. Every new upload enters{' '}
          <span className="font-semibold text-amber-700">Pending Verification</span> until approved by an administrator.
        </p>
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-12">
        {/* Form */}
        <form
          onSubmit={handleSubmit}
          className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 lg:col-span-7"
        >
          <div>
            <label htmlFor="upload-title" className="block text-xs font-semibold text-slate-700">
              Note Title
            </label>
            <input
              id="upload-title"
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Operating Systems Module 3 — Deadlocks & Banker's Algorithm"
              className="mt-1 h-11 w-full rounded-lg border border-slate-300 px-3 text-sm text-slate-900 focus:border-blue-800 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="upload-desc" className="block text-xs font-semibold text-slate-700">
              Description &amp; Syllabus Coverage
            </label>
            <textarea
              id="upload-desc"
              rows={3}
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Summarize topics, theorems, or exam questions covered in this PDF..."
              className="mt-1 w-full rounded-lg border border-slate-300 p-3 text-sm text-slate-900 focus:border-blue-800 focus:outline-none"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="upload-dept" className="block text-xs font-semibold text-slate-700">
                Department
              </label>
              <select
                id="upload-dept"
                value={department}
                onChange={(e) => {
                  setDepartment(e.target.value);
                  setSubjectId('');
                }}
                className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-blue-800 focus:outline-none"
              >
                {DEPARTMENTS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="upload-sem" className="block text-xs font-semibold text-slate-700">
                Semester
              </label>
              <select
                id="upload-sem"
                value={semester}
                onChange={(e) => setSemester(Number(e.target.value))}
                className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-blue-800 focus:outline-none"
              >
                {SEMESTERS.map((s) => (
                  <option key={s} value={s}>
                    Semester {s}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="upload-subject" className="block text-xs font-semibold text-slate-700">
                Subject
              </label>
              <select
                id="upload-subject"
                value={subjectId}
                onChange={(e) => setSubjectId(e.target.value)}
                required
                className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-blue-800 focus:outline-none"
              >
                <option value="">Select subject...</option>
                {deptSubjects.map((s) => (
                  <option key={s.id} value={String(s.id)}>
                    {s.code} — {s.name}
                  </option>
                ))}
                <option value="custom">Other / Custom Subject</option>
              </select>
            </div>

            <div>
              <label htmlFor="upload-module" className="block text-xs font-semibold text-slate-700">
                Module / Unit
              </label>
              <select
                id="upload-module"
                value={moduleName}
                onChange={(e) => setModuleName(e.target.value)}
                className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-blue-800 focus:outline-none"
              >
                {MODULES.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {subjectId === 'custom' && (
            <div>
              <label htmlFor="upload-custom-subj" className="block text-xs font-semibold text-slate-700">
                Custom Subject Name
              </label>
              <input
                id="upload-custom-subj"
                type="text"
                required
                value={customSubject}
                onChange={(e) => setCustomSubject(e.target.value)}
                placeholder="e.g., Compiler Design"
                className="mt-1 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm text-slate-900 focus:border-blue-800 focus:outline-none"
              />
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="upload-year" className="block text-xs font-semibold text-slate-700">
                Academic Year
              </label>
              <select
                id="upload-year"
                value={academicYear}
                onChange={(e) => setAcademicYear(e.target.value)}
                className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-blue-800 focus:outline-none"
              >
                {ACADEMIC_YEARS.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="upload-type" className="block text-xs font-semibold text-slate-700">
                Material Type
              </label>
              <select
                id="upload-type"
                value={fileType}
                onChange={(e) => setFileType(e.target.value)}
                className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-blue-800 focus:outline-none"
              >
                {FILE_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* PDF Dropzone */}
          <div>
            <span className="block text-xs font-semibold text-slate-700">
              PDF Document (Max 10 MB)
            </span>
            <label
              htmlFor="pdf-file-input"
              className="mt-1.5 flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 px-6 py-8 text-center transition-colors hover:border-blue-500 hover:bg-blue-50/40"
            >
              <UploadCloud className="h-8 w-8 text-blue-900" aria-hidden="true" />
              <p className="mt-2 text-sm font-semibold text-slate-800">
                {selectedFile ? selectedFile.name : 'Click to choose a PDF file'}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {selectedFile
                  ? `${formatBytes(selectedFile.size)} · Ready to preview and upload`
                  : 'Only genuine .pdf files up to 10 MB are accepted'}
              </p>
              <input
                id="pdf-file-input"
                type="file"
                accept="application/pdf,.pdf"
                onChange={onFileInputChange}
                className="sr-only"
              />
            </label>

            {selectedFile && (
              <div className="mt-2 flex items-center justify-between text-xs text-emerald-700">
                <span className="inline-flex items-center gap-1.5 font-medium">
                  <CheckCircle2 className="h-4 w-4" />
                  <span>PDF validated ({formatBytes(selectedFile.size)})</span>
                </span>
                <button
                  type="button"
                  onClick={() => handleFileSelect(undefined)}
                  className="inline-flex items-center gap-1 text-slate-500 hover:text-red-600"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Remove</span>
                </button>
              </div>
            )}

            {fileError && <p className="mt-2 text-xs font-medium text-red-600">{fileError}</p>}
          </div>

          {uploading && (
            <div className="rounded-lg border border-blue-200 bg-blue-50 p-3">
              <div className="flex items-center justify-between text-xs font-semibold text-blue-900">
                <span>Uploading PDF to StudyBridge...</span>
                <span className="tabular-nums">{progress}%</span>
              </div>
              <div className="mt-2 h-2 overflow-hidden rounded-full bg-blue-200">
                <div
                  className="h-full bg-blue-900 transition-all duration-150"
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>
          )}

          <div className="pt-2">
            <button
              type="submit"
              disabled={uploading}
              className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-blue-900 text-sm font-semibold text-white transition-colors hover:bg-blue-800 disabled:opacity-60"
            >
              <UploadCloud className="h-4 w-4" aria-hidden="true" />
              <span>{uploading ? 'Uploading...' : 'Submit Notes for Verification'}</span>
            </button>
          </div>
        </form>

        {/* Live PDF Preview Panel */}
        <div className="lg:col-span-5">
          <div className="sticky top-24 rounded-2xl border border-slate-200 bg-white p-5">
            <h2 className="font-display text-sm font-semibold text-slate-900">
              Live PDF Preview
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Verify page readability and formatting before submitting.
            </p>

            {previewUrl ? (
              <iframe
                src={previewUrl}
                title="Selected PDF preview"
                className="mt-4 h-[500px] w-full rounded-xl border border-slate-200 bg-slate-100"
              />
            ) : (
              <div className="mt-4 flex h-[420px] flex-col items-center justify-center rounded-xl border border-slate-200 bg-slate-50 p-6 text-center">
                <FileText className="h-10 w-10 text-slate-300" aria-hidden="true" />
                <p className="mt-3 text-sm font-medium text-slate-700">No PDF selected yet</p>
                <p className="mt-1 text-xs text-slate-500">
                  Select a .pdf file on the left to inspect its contents here.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
