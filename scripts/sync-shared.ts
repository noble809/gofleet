/**
 * Copies the pure modules the Edge Functions share with the browser into
 * supabase/functions/_shared/, so both sides price a booking with the SAME code.
 * src/ stays the source of truth (CLAUDE.md: pricing lives in src/lib/pricing.ts);
 * tests/shared-sync.test.ts fails if the copies drift.
 *
 * Run: npm run shared:sync
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));

export const SHARED_FILES: Array<{ from: string; to: string }> = [
  { from: 'src/types/domain.ts', to: 'supabase/functions/_shared/domain.ts' },
  { from: 'src/types/checkout.ts', to: 'supabase/functions/_shared/checkout-types.ts' },
  { from: 'src/lib/dates.ts', to: 'supabase/functions/_shared/dates.ts' },
  { from: 'src/lib/locale.ts', to: 'supabase/functions/_shared/locale.ts' },
  { from: 'src/lib/format.ts', to: 'supabase/functions/_shared/format.ts' },
  { from: 'src/lib/pricing.ts', to: 'supabase/functions/_shared/pricing.ts' },
];

// In _shared/ everything sits in one folder.
const REWRITES: Array<[string, string]> = [
  ["'../types/domain.ts'", "'./domain.ts'"],
  ["'./domain.ts'", "'./domain.ts'"],
];

export function renderShared(source: string, from: string): string {
  let out = source;
  for (const [a, b] of REWRITES) out = out.replaceAll(a, b);
  return `// GENERATED from ${from} by scripts/sync-shared.ts — edit the source, then run \`npm run shared:sync\`.\n${out}`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  for (const { from, to } of SHARED_FILES) {
    writeFileSync(`${root}${to}`, renderShared(readFileSync(`${root}${from}`, 'utf8'), from));
    console.log(`${from} → ${to}`);
  }
}
