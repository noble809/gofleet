/**
 * Type-checks the Supabase Edge Functions with Deno, without installing Deno globally.
 * The functions are copied to a temp folder first: inside the repo, Deno would also try
 * to resolve the web app's package.json dependencies.
 *
 * Run: npm run functions:check
 */
import { spawnSync } from 'node:child_process';
import { cpSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const source = fileURLToPath(new URL('../supabase/functions', import.meta.url));
const dir = mkdtempSync(join(tmpdir(), 'gofleet-functions-'));
try {
  cpSync(source, dir, { recursive: true });
  const result = spawnSync(
    'npx',
    ['-y', 'deno@2.9.6', 'check', 'create-checkout/index.ts', 'stripe-webhook/index.ts', 'release-holds/index.ts', 'cancel-booking/index.ts'],
    { cwd: dir, stdio: 'inherit' },
  );
  process.exitCode = result.status ?? 1;
} finally {
  rmSync(dir, { recursive: true, force: true });
}
