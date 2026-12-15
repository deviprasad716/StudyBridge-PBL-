import { Bookmark, Download, FileText, Star } from 'lucide-react';
import { Link } from 'react-router-dom';
import { formatBytes, formatDateShort } from '../lib/constants.ts';
import type { NoteItem } from '../types/index.ts';
import { StatusIndicator } from './StatusIndicator.tsx';

interface NoteCardProps {
  note: NoteItem;
  onToggleSave?: (noteId: number) => void;
  saving?: boolean;
}

export function NoteCard({ note, onToggleSave, saving }: NoteCardProps) {
  return (
    <article className="group flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 transition-colors duration-150 hover:border-blue-300">
      <div>
        <div className="flex items-center justify-between gap-3 text-xs text-slate-500">
          <span className="truncate font-medium text-slate-600">
            {note.department} · Sem {note.semester} · {note.fileType}
          </span>
          <StatusIndicator status={note.verificationStatus} />
        </div>

        <Link
          to={`/notes/${note.id}`}
          className="mt-3 block focus-visible:outline-2 focus-visible:outline-blue-700 rounded"
        >
          <h3 className="font-display text-base font-semibold leading-snug text-slate-900 transition-colors group-hover:text-blue-800 line-clamp-2">
            {note.title}
          </h3>
        </Link>

        <p className="mt-1.5 text-sm font-medium text-sky-700 truncate">
          {note.subjectName} · {note.module}
        </p>

        <p className="mt-2 text-sm leading-relaxed text-slate-600 line-clamp-2">
          {note.description}
        </p>
      </div>

      <div className="mt-5 border-t border-slate-100 pt-3.5">
        <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
          <span className="truncate">
            By <span className="font-medium text-slate-700">{note.uploaderName}</span>
            <span aria-hidden="true"> · </span>
            <span>{formatDateShort(note.createdAt)}</span>
          </span>
          <span className="shrink-0 font-mono-tabular text-[11px] text-slate-400">
            {note.isSample ? 'Sample Data' : 'Student Upload'}
          </span>
        </div>

        <div className="mt-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-4 text-xs text-slate-600 tabular-nums">
            <span className="inline-flex items-center gap-1" title="Downloads">
              <Download className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
              <span>{note.downloadCount}</span>
            </span>
            <span className="inline-flex items-center gap-1" title="Average rating">
              <Star
                className={`h-3.5 w-3.5 ${
                  note.ratingCount > 0 ? 'fill-amber-400 text-amber-400' : 'text-slate-300'
                }`}
                aria-hidden="true"
              />
              <span>
                {note.ratingCount > 0 ? `${note.averageRating.toFixed(1)} (${note.ratingCount})` : 'No ratings'}
              </span>
            </span>
            <span className="hidden sm:inline-flex items-center gap-1 text-slate-400">
              <FileText className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{formatBytes(note.fileSize)}</span>
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {onToggleSave && (
              <button
                type="button"
                disabled={saving}
                onClick={() => onToggleSave(note.id)}
                aria-label={note.isSaved ? 'Remove bookmark' : 'Save note'}
                className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border transition-colors focus-visible:outline-2 focus-visible:outline-blue-700 ${
                  note.isSaved
                    ? 'border-blue-200 bg-blue-50 text-blue-800'
                    : 'border-slate-200 bg-white text-slate-500 hover:border-slate-300 hover:text-slate-800'
                }`}
              >
                <Bookmark className={`h-3.5 w-3.5 ${note.isSaved ? 'fill-current' : ''}`} />
              </button>
            )}
            <Link
              to={`/notes/${note.id}`}
              className="inline-flex items-center rounded-lg bg-blue-900 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-blue-800 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-blue-700"
            >
              View Note
            </Link>
          </div>
        </div>
      </div>
    </article>
  );
}
