import { LOCATION_KEY, readLocation, writeLocation } from '../../src/io/location.ts';

function fakeStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  return {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
    data,
  };
}

afterEach(() => vi.unstubAllGlobals());

describe('location storage', () => {
  it('uses a key of the app', () => {
    expect(LOCATION_KEY.startsWith('fp-')).toBe(true);
  });

  it('writes and reads back', () => {
    vi.stubGlobal('localStorage', fakeStorage());
    writeLocation('shopping/list', 5);
    expect(readLocation()).toEqual({ node: 'shopping/list', at: 5 });
  });

  it('reads nothing from a corrupt value', () => {
    vi.stubGlobal('localStorage', fakeStorage({ [LOCATION_KEY]: '{"node":3}' }));
    expect(readLocation()).toBeNull();
  });

  it('does not throw when storage is missing (no localStorage)', () => {
    vi.stubGlobal('localStorage', undefined);
    expect(readLocation()).toBeNull();
    expect(() => writeLocation('a/b', 1)).not.toThrow();
  });

  it('does not throw when storage refuses the write', () => {
    vi.stubGlobal('localStorage', {
      getItem: () => null,
      setItem: () => {
        throw new Error('QuotaExceededError');
      },
    });
    expect(() => writeLocation('a/b', 1)).not.toThrow();
  });
});
