import { CheckCircle2, Clock, XCircle } from 'lucide-react';
import type { VerificationStatus } from '../types/index.ts';

interface StatusIndicatorProps {
  status: VerificationStatus | string;
}

export function StatusIndicator({ status }: StatusIndicatorProps) {
  if (status === 'Verified') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 whitespace-nowrap shrink-0">
        <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" aria-hidden="true" />
        <span>Verified</span>
      </span>
    );
  }
  if (status === 'Rejected') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-red-700 whitespace-nowrap shrink-0">
        <XCircle className="h-3.5 w-3.5 shrink-0 text-red-600" aria-hidden="true" />
        <span>Rejected</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700 whitespace-nowrap shrink-0">
      <Clock className="h-3.5 w-3.5 shrink-0 text-amber-600" aria-hidden="true" />
      <span>Pending Verification</span>
    </span>
  );
}
