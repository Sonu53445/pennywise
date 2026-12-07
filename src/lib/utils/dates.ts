import { format, parseISO, isToday, isYesterday, differenceInCalendarDays, startOfMonth, endOfMonth } from 'date-fns';

export function getTodayDateString(): string {
  // Returns YYYY-MM-DD
  const now = new Date();
  return format(now, 'yyyy-MM-dd');
}

export function getCurrentMonthString(): string {
  // Returns YYYY-MM
  const now = new Date();
  return format(now, 'yyyy-MM');
}

export function formatFriendlyDate(dateStr: string): string {
  try {
    const d = parseISO(dateStr);
    if (isToday(d)) return 'Today';
    if (isYesterday(d)) return 'Yesterday';
    return format(d, 'dd MMM yyyy');
  } catch {
    return dateStr;
  }
}

export function formatFullDate(dateStr: string): string {
  try {
    const d = parseISO(dateStr);
    return format(d, 'EEEE, dd MMMM yyyy');
  } catch {
    return dateStr;
  }
}

export function formatHeaderDate(referenceDate = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: 'numeric',
    month: 'long',
    weekday: 'long',
  }).formatToParts(referenceDate);

  const day = parts.find((p) => p.type === 'day')?.value || '';
  const month = parts.find((p) => p.type === 'month')?.value || '';
  const weekday = parts.find((p) => p.type === 'weekday')?.value || '';
  return `${day} ${month}, ${weekday}`;
}

export function getDaysRemainingInMonth(referenceDate = new Date()): number {
  const end = endOfMonth(referenceDate);
  const diff = differenceInCalendarDays(end, referenceDate);
  return Math.max(1, diff + 1); // include today
}

export function getMonthRange(monthStr: string): { start: string; end: string } {
  // monthStr is 'yyyy-MM'
  const [year, month] = monthStr.split('-').map(Number);
  const date = new Date(year, month - 1, 1);
  return {
    start: format(startOfMonth(date), 'yyyy-MM-dd'),
    end: format(endOfMonth(date), 'yyyy-MM-dd'),
  };
}
