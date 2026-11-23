/** Calendar maths for the range picker. Dates are "YYYY-MM-DD", months "YYYY-MM". Weeks start on Monday. */

const toDate = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number) as [number, number, number];
  return new Date(Date.UTC(y, m - 1, d ?? 1));
};
const iso = (d: Date) => d.toISOString().slice(0, 10);

export function monthOf(date: string): string {
  return date.slice(0, 7);
}

export function addMonths(month: string, n: number): string {
  const d = toDate(`${month}-01`);
  d.setUTCMonth(d.getUTCMonth() + n);
  return iso(d).slice(0, 7);
}

export function shiftDate(date: string, days: number): string {
  const d = toDate(date);
  d.setUTCDate(d.getUTCDate() + days);
  return iso(d);
}

/** 0 = Monday … 6 = Sunday */
export function weekdayIndex(date: string): number {
  return (toDate(date).getUTCDay() + 6) % 7;
}

/** Weeks of the month; days outside it are null. */
export function monthGrid(month: string): Array<Array<string | null>> {
  const first = `${month}-01`;
  const weeks: Array<Array<string | null>> = [];
  let week: Array<string | null> = Array.from({ length: weekdayIndex(first) }, () => null);
  for (let day = first; monthOf(day) === month; day = shiftDate(day, 1)) {
    week.push(day);
    if (week.length === 7) {
      weeks.push(week);
      week = [];
    }
  }
  if (week.length) weeks.push([...week, ...Array.from({ length: 7 - week.length }, () => null)]);
  return weeks;
}

/** Click logic: first click sets pick-up, second sets return; another click starts over. */
export function nextRange(
  start: string | null,
  end: string | null,
  picked: string,
): { start: string; end: string | null } {
  if (!start || end) return { start: picked, end: null };
  if (picked < start) return { start: picked, end: null };
  return { start, end: picked };
}

/** Keyboard movement within the grid (arrows, Home/End, PageUp/PageDown). */
export function moveFocus(date: string, key: string): string | null {
  switch (key) {
    case 'ArrowLeft':
      return shiftDate(date, -1);
    case 'ArrowRight':
      return shiftDate(date, 1);
    case 'ArrowUp':
      return shiftDate(date, -7);
    case 'ArrowDown':
      return shiftDate(date, 7);
    case 'Home':
      return shiftDate(date, -weekdayIndex(date));
    case 'End':
      return shiftDate(date, 6 - weekdayIndex(date));
    case 'PageUp':
    case 'PageDown': {
      const target = addMonths(monthOf(date), key === 'PageUp' ? -1 : 1);
      const day = Math.min(Number(date.slice(8, 10)), daysIn(target));
      return `${target}-${String(day).padStart(2, '0')}`;
    }
    default:
      return null;
  }
}

function daysIn(month: string): number {
  return Number(shiftDate(`${addMonths(month, 1)}-01`, -1).slice(8, 10));
}
