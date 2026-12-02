import { afterEach, describe, expect, it, vi } from 'vitest';
import { newId } from '../../src/io/ids.ts';
import { nowMoment, todayLocal } from '../../src/io/today.ts';

afterEach(() => vi.unstubAllGlobals());

describe('newId', () => {
  it('gives distinct non-empty ids', () => {
    const a = newId();
    expect(a.length).toBeGreaterThan(8);
    expect(newId()).not.toBe(a);
  });
  it('falls back to getRandomValues hex without randomUUID', () => {
    vi.stubGlobal('crypto', {
      getRandomValues: (b: Uint8Array) => {
        b.fill(10);
        return b;
      },
    });
    expect(newId()).toBe('0a'.repeat(16));
  });
});

describe('today', () => {
  it('uses the LOCAL date, zero padded', () => {
    expect(todayLocal(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05');
    expect(todayLocal(new Date(2026, 10, 21, 0, 1))).toBe('2026-11-21');
  });
  it('nowMoment adds local HH:MM', () => {
    expect(nowMoment(new Date(2026, 10, 21, 7, 5))).toBe('2026-11-21T07:05');
  });
  it('defaults to the current time', () => {
    expect(todayLocal()).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});
