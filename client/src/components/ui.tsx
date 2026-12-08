// Componente mici refolosite în toată aplicația

const AVATAR_COLORS = [
  'bg-orange-100 text-orange-800',
  'bg-emerald-100 text-emerald-800',
  'bg-sky-100 text-sky-800',
  'bg-violet-100 text-violet-800',
  'bg-rose-100 text-rose-800',
  'bg-amber-100 text-amber-800',
];

function initials(name: string) {
  const parts = name.trim().split(/[\s-]+/).filter(Boolean);
  return ((parts[0]?.[0] ?? '') + (parts[1]?.[0] ?? '')).toUpperCase() || '?';
}

// Aceeași persoană primește mereu aceeași culoare
function colorFor(name: string) {
  let sum = 0;
  for (const ch of name) sum += ch.charCodeAt(0);
  return AVATAR_COLORS[sum % AVATAR_COLORS.length];
}

export function Avatar({ name, size = 'md' }: { name: string; size?: 'sm' | 'md' | 'lg' }) {
  const sizes = { sm: 'h-7 w-7 text-[11px]', md: 'h-9 w-9 text-xs', lg: 'h-14 w-14 text-lg' };
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center rounded-full font-semibold ${sizes[size]} ${colorFor(name)}`}
    >
      {initials(name)}
    </span>
  );
}

export function StatusPill({ status }: { status: 'accepted' | 'declined' }) {
  return status === 'accepted' ? (
    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700 ring-1 ring-emerald-600/15">
      <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
      Acceptat
    </span>
  ) : (
    <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2.5 py-1 text-xs font-medium text-rose-700 ring-1 ring-rose-600/15">
      <span className="h-1.5 w-1.5 rounded-full bg-rose-500" />
      Refuzat
    </span>
  );
}

export function ProgressBar({ percent, done }: { percent: number; done?: boolean }) {
  return (
    <div className="h-2 overflow-hidden rounded-full bg-stone-100">
      <div
        className={`h-full rounded-full transition-all duration-500 ${done ? 'bg-emerald-500' : 'bg-caramel'}`}
        style={{ width: `${percent}%` }}
      />
    </div>
  );
}
