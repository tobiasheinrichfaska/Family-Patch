// Every browser store this app creates (localStorage key, IndexedDB database) starts with `fp-`, so
// nothing collides with other apps on the same origin. A new store with another name fails here.
// The vault's own names come from its config (prefix + slot) and are enforced inside `local-vault`.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { SLOTS, STORE_PREFIX, vault } from '../../src/vault.ts';

const SRC = fileURLToPath(new URL('../../src', import.meta.url));
const PREFIX = 'fp-';

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? files(p) : /\.tsx?$/.test(n) ? [p] : [];
  });
}

describe('names of the stores', () => {
  it('every store name in the sources starts with the prefix', () => {
    const found: string[] = [];
    for (const file of files(SRC)) {
      const text = readFileSync(file, 'utf8');
      for (const m of text.matchAll(/const (\w*(?:DB|DB_NAME|KEY)) = '([^']+)'/g)) {
        found.push(`${m[1]}=${m[2]}`);
      }
      for (const m of text.matchAll(
        /(?:localStorage\.(?:getItem|setItem|removeItem)|indexedDB\.open)\('([^']+)'/g,
      )) {
        found.push(`direct=${m[1]}`);
      }
    }
    expect(found.length).toBeGreaterThanOrEqual(1); // LOCATION_KEY in io/location.ts
    expect(found.filter((f) => !f.split('=')[1]?.startsWith(PREFIX))).toEqual([]);
  });

  it('the vault prefix is fp and every slot is stored as fp-<slot>', () => {
    expect(`${STORE_PREFIX}-`).toBe(PREFIX);
    expect(Object.values(SLOTS).length).toBeGreaterThan(0);
    for (const slot of Object.values(SLOTS)) {
      expect(vault.storageName(slot).startsWith(PREFIX)).toBe(true);
    }
    expect(vault.storageName(SLOTS.data)).toBe('fp-data'); // existing data keeps opening
    expect(vault.storageName(SLOTS.me)).toBe('fp-me'); // this device's identity
  });
});
