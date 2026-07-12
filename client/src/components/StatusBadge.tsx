import { cn } from '../lib/utils';

type BadgeVariant = 
  | 'AVAILABLE' | 'ON_TRIP' | 'IN_SHOP' | 'RETIRED'
  | 'SUSPENDED' | 'OFF_DUTY'
  | 'DRAFT' | 'DISPATCHED' | 'COMPLETED' | 'CANCELLED'
  | 'OPEN' | 'CLOSED';

const variantMap: Record<BadgeVariant, string> = {
  AVAILABLE:  'badge-available',
  ON_TRIP:    'badge-on-trip',
  IN_SHOP:    'badge-in-shop',
  RETIRED:    'badge-retired',
  SUSPENDED:  'badge-suspended',
  OFF_DUTY:   'badge-off-duty',
  DRAFT:      'badge-draft',
  DISPATCHED: 'badge-dispatched',
  COMPLETED:  'badge-completed',
  CANCELLED:  'badge-cancelled',
  OPEN:       'badge-open',
  CLOSED:     'badge-closed',
};

const dotMap: Record<BadgeVariant, string> = {
  AVAILABLE:  'bg-emerald-400',
  ON_TRIP:    'bg-blue-400',
  IN_SHOP:    'bg-amber-400',
  RETIRED:    'bg-slate-400',
  SUSPENDED:  'bg-red-400',
  OFF_DUTY:   'bg-purple-400',
  DRAFT:      'bg-slate-400',
  DISPATCHED: 'bg-blue-400',
  COMPLETED:  'bg-emerald-400',
  CANCELLED:  'bg-red-400',
  OPEN:       'bg-amber-400',
  CLOSED:     'bg-emerald-400',
};

const labelMap: Record<BadgeVariant, string> = {
  AVAILABLE:  'Available',
  ON_TRIP:    'On Trip',
  IN_SHOP:    'In Shop',
  RETIRED:    'Retired',
  SUSPENDED:  'Suspended',
  OFF_DUTY:   'Off Duty',
  DRAFT:      'Draft',
  DISPATCHED: 'Dispatched',
  COMPLETED:  'Completed',
  CANCELLED:  'Cancelled',
  OPEN:       'Open',
  CLOSED:     'Closed',
};

interface StatusBadgeProps {
  status: string;
  className?: string;
}

export function StatusBadge({ status, className }: StatusBadgeProps) {
  const variant = status as BadgeVariant;
  return (
    <span className={cn(variantMap[variant] || 'badge bg-slate-500/20 text-slate-400', className)}>
      <span className={cn('w-1.5 h-1.5 rounded-full', dotMap[variant] || 'bg-slate-400')} />
      {labelMap[variant] || status}
    </span>
  );
}
