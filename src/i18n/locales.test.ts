import { describe, expect, it } from 'vitest';
import { EN_ONLY_NAMESPACES, resources } from './index';

type Tree = { [key: string]: string | Tree };

/** Flatten to "a.b.c" keys; plural suffixes are kept so _one/_other must match too. */
function keys(tree: Tree, prefix = ''): string[] {
  return Object.entries(tree).flatMap(([k, v]) =>
    typeof v === 'string' ? [`${prefix}${k}`] : keys(v, `${prefix}${k}.`),
  );
}

function placeholders(value: string): string[] {
  return [...value.matchAll(/\{\{(\w+)\}\}/g)].map((m) => m[1]!).sort();
}

function lookup(tree: Tree, path: string): string {
  return path.split('.').reduce<string | Tree>((node, part) => (node as Tree)[part]!, tree) as string;
}

describe('translations', () => {
  const namespaces = (Object.keys(resources.en) as Array<keyof typeof resources.en>).filter(
    (ns): ns is keyof typeof resources.fr => !(EN_ONLY_NAMESPACES as readonly string[]).includes(ns),
  );

  it.each(namespaces)('%s: EN and FR have exactly the same keys', (ns) => {
    expect(keys(resources.fr[ns] as Tree).sort()).toEqual(keys(resources.en[ns] as Tree).sort());
  });

  it.each(namespaces)('%s: placeholders match between EN and FR', (ns) => {
    for (const key of keys(resources.en[ns] as Tree)) {
      const en = lookup(resources.en[ns] as Tree, key);
      const fr = lookup(resources.fr[ns] as Tree, key);
      expect(placeholders(fr), `${ns}:${key}`).toEqual(placeholders(en));
    }
  });

  it('admin is English only', () => {
    expect(Object.keys(resources.fr)).not.toContain('admin');
  });

  it('has no empty strings', () => {
    for (const lang of ['en', 'fr'] as const) {
      for (const ns of namespaces) {
        for (const key of keys(resources[lang][ns] as Tree)) {
          expect(lookup(resources[lang][ns] as Tree, key).trim(), `${lang}/${ns}:${key}`).not.toBe('');
        }
      }
    }
  });
});
