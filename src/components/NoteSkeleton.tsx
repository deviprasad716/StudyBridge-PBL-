export function NoteSkeleton() {
  return (
    <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 animate-pulse">
      <div>
        <div className="flex items-center justify-between gap-3">
          <div className="h-3.5 w-32 rounded bg-slate-200" />
          <div className="h-3.5 w-16 rounded bg-slate-200" />
        </div>
        <div className="mt-3.5 h-5 w-11/12 rounded bg-slate-200" />
        <div className="mt-1.5 h-5 w-3/4 rounded bg-slate-200" />
        <div className="mt-3 h-3.5 w-1/2 rounded bg-slate-100" />
        <div className="mt-3 h-3.5 w-full rounded bg-slate-100" />
        <div className="mt-1.5 h-3.5 w-5/6 rounded bg-slate-100" />
      </div>
      <div className="mt-6 border-t border-slate-100 pt-3.5">
        <div className="h-3 w-40 rounded bg-slate-100" />
        <div className="mt-3 flex items-center justify-between">
          <div className="h-4 w-28 rounded bg-slate-200" />
          <div className="h-8 w-20 rounded-lg bg-slate-200" />
        </div>
      </div>
    </div>
  );
}
