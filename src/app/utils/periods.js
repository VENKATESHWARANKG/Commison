import { formatDate } from '../../components/DateField';

// Date ranges for the dashboard's period picker. Every range runs from the start of its first day to the
// end of its last day (local time).
export const PERIOD_OPTIONS = [
  { key: 'today', label: 'Today' },
  { key: 'week', label: 'This Week' },
  { key: 'month', label: 'This Month' },
  { key: 'year', label: 'This Year' },
  { key: 'custom', label: 'Custom Date' },
];

const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const endOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59, 999);

// { from, to } for a period key. 'custom' uses the given dates. Weeks start on Monday.
export function periodRange(key, customFrom, customTo, now = new Date()) {
  if (key === 'custom' && customFrom && customTo) {
    return { from: startOfDay(customFrom), to: endOfDay(customTo) };
  }
  if (key === 'week') {
    const daysSinceMonday = (now.getDay() + 6) % 7;
    const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - daysSinceMonday);
    return { from: monday, to: endOfDay(now) };
  }
  if (key === 'month') return { from: new Date(now.getFullYear(), now.getMonth(), 1), to: endOfDay(now) };
  if (key === 'year') return { from: new Date(now.getFullYear(), 0, 1), to: endOfDay(now) };
  return { from: startOfDay(now), to: endOfDay(now) };
}

// Text for the picker pill, e.g. "This Month" or "01/04/2026 – 30/04/2026"
export function periodLabel(key, customFrom, customTo) {
  if (key === 'custom' && customFrom && customTo) return `${formatDate(customFrom)} – ${formatDate(customTo)}`;
  return (PERIOD_OPTIONS.find((p) => p.key === key) || PERIOD_OPTIONS[0]).label;
}

// The date a record belongs to: its own date (saved as dd/mm/yyyy), else when it was created
export function recordDate(record) {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(String(record.date || '').trim());
  if (m) return new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1]));
  const created = record.createdAt ? new Date(record.createdAt) : null;
  return created && !Number.isNaN(created.getTime()) ? created : null;
}

export function inRange(record, range) {
  const d = recordDate(record);
  return !!d && d >= range.from && d <= range.to;
}
