// @vitest-environment node
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { renderShared, SHARED_FILES } from '../../scripts/sync-shared.ts';

const root = join(import.meta.dirname, '..', '..');

describe('Edge Function shared code', () => {
  it.each(SHARED_FILES)('$to matches $from (run `npm run shared:sync`)', ({ from, to }) => {
    const expected = renderShared(readFileSync(join(root, from), 'utf8'), from);
    expect(readFileSync(join(root, to), 'utf8')).toBe(expected);
  });
});
