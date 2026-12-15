import { useEffect, useState } from 'react';
import { Download, FileWarning } from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';

interface PdfViewerProps {
  noteId: number;
  title: string;
  fileName: string;
  heightClass?: string;
}

export function PdfViewer({ noteId, title, fileName, heightClass = 'h-[580px]' }: PdfViewerProps) {
  const { getAuthToken } = useAuth();
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    let objectUrl: string | null = null;

    async function loadPdf() {
      setLoading(true);
      setError(null);
      try {
        const token = await getAuthToken();
        const headers: HeadersInit = {};
        if (token) {
          headers['Authorization'] = `Bearer ${token}`;
        }
        const res = await fetch(`/api/notes/${noteId}/file`, { headers });
        if (!res.ok) {
          const data = await res.json().catch(() => null);
          throw new Error(data?.error || 'Unable to load PDF preview.');
        }
        const blob = await res.blob();
        objectUrl = URL.createObjectURL(blob);
        if (active) {
          setBlobUrl(objectUrl);
        } else {
          URL.revokeObjectURL(objectUrl);
        }
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : 'Unable to preview PDF document.');
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    loadPdf();

    return () => {
      active = false;
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [noteId, getAuthToken]);

  if (loading) {
    return (
      <div className={`flex w-full items-center justify-center rounded-xl border border-slate-200 bg-slate-100 ${heightClass}`}>
        <div className="text-center">
          <div className="mx-auto h-8 w-8 rounded-full border-2 border-blue-900 border-t-transparent animate-spin" />
          <p className="mt-3 text-sm font-medium text-slate-600">Loading PDF preview...</p>
        </div>
      </div>
    );
  }

  if (error || !blobUrl) {
    return (
      <div className={`flex w-full flex-col items-center justify-center rounded-xl border border-slate-200 bg-slate-50 p-6 text-center ${heightClass}`}>
        <FileWarning className="h-10 w-10 text-slate-400" />
        <p className="mt-3 text-sm font-semibold text-slate-900">PDF Preview Unavailable</p>
        <p className="mt-1 max-w-md text-xs text-slate-600">{error || 'Unable to render preview.'}</p>
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
      <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-4 py-2.5 text-xs text-slate-600">
        <span className="truncate font-mono-tabular font-medium text-slate-700">{fileName}</span>
        <a
          href={blobUrl}
          download={fileName}
          className="inline-flex items-center gap-1.5 font-medium text-blue-800 hover:text-blue-950 whitespace-nowrap shrink-0"
        >
          <Download className="h-3.5 w-3.5" />
          <span>Save Copy</span>
        </a>
      </div>
      <iframe
        src={blobUrl}
        title={`PDF Preview: ${title}`}
        className={`w-full bg-slate-100 ${heightClass}`}
      />
    </div>
  );
}
