import { AlertTriangle, CheckCircle2, HelpCircle, XCircle } from 'lucide-react';
import type { ComplianceStatus } from '../shared/types';

interface StatusBadgeProps {
  status: ComplianceStatus;
  compact?: boolean;
}

const CONFIG: Record<
  ComplianceStatus,
  {
    label: string;
    classes: string;
    Icon: typeof CheckCircle2;
  }
> = {
  PASS: {
    label: 'PASS',
    classes: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    Icon: CheckCircle2,
  },
  FAIL: {
    label: 'FAIL',
    classes: 'bg-red-50 text-red-800 border-red-200',
    Icon: XCircle,
  },
  WARNING: {
    label: 'WARNING',
    classes: 'bg-amber-50 text-amber-800 border-amber-200',
    Icon: AlertTriangle,
  },
  UNVERIFIED: {
    label: 'UNVERIFIED',
    classes: 'bg-indigo-50 text-indigo-800 border-indigo-200',
    Icon: HelpCircle,
  },
};

export function StatusBadge({ status, compact = false }: StatusBadgeProps) {
  const { label, classes, Icon } = CONFIG[status];
  return (
    <span
      className={`inline-flex items-center gap-1.5 border rounded-md font-mono font-semibold tracking-tight whitespace-nowrap shrink-0 ${
        compact ? 'px-2.5 py-1 text-xs' : 'px-3 py-1.5 text-sm'
      } ${classes}`}
    >
      <Icon className={compact ? 'w-3.5 h-3.5 shrink-0' : 'w-4 h-4 shrink-0'} aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}
