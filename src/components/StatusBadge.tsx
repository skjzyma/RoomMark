import { AlertTriangle, CheckCircle2, Clock, HelpCircle, XCircle } from 'lucide-react';
import type { ItemStatus } from '../shared/types';

interface StatusBadgeProps {
  status: ItemStatus;
}

const STATUS_STYLE: Record<
  ItemStatus,
  { bg: string; text: string; Icon: typeof CheckCircle2 }
> = {
  Available: {
    bg: 'bg-emerald-50 border-emerald-200',
    text: 'text-emerald-700',
    Icon: CheckCircle2,
  },
  'In Use': {
    bg: 'bg-blue-50 border-blue-200',
    text: 'text-blue-700',
    Icon: Clock,
  },
  'Needs Maintenance': {
    bg: 'bg-amber-50 border-amber-200',
    text: 'text-amber-700',
    Icon: AlertTriangle,
  },
  Broken: {
    bg: 'bg-red-50 border-red-200',
    text: 'text-red-700',
    Icon: XCircle,
  },
  Missing: {
    bg: 'bg-rose-50 border-rose-200',
    text: 'text-rose-700',
    Icon: HelpCircle,
  },
};

export function StatusBadge({ status }: StatusBadgeProps) {
  const { bg, text, Icon } = STATUS_STYLE[status];
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2 py-0.5 text-xs font-medium rounded-md border whitespace-nowrap shrink-0 ${bg} ${text}`}
    >
      <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>{status}</span>
    </span>
  );
}
