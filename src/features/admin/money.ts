/** Admin money inputs are in major units ("145" / "145.50"); storage is minor units. */

export function toMajor(minor: number | null): string {
  if (minor === null) return '';
  return minor % 100 === 0 ? String(minor / 100) : (minor / 100).toFixed(2);
}

/** "145" → 14500, "145.5" → 14550; empty → null; anything else → NaN. */
export function parseMajor(input: string): number | null {
  const s = input.trim();
  if (!s) return null;
  if (!/^\d{1,6}(\.\d{1,2})?$/.test(s)) return Number.NaN;
  const [whole, fraction = ''] = s.split('.');
  return Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
}

export function slugify(...parts: string[]): string {
  return parts
    .join(' ')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}
