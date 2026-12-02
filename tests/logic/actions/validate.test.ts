import {
  cleanText,
  compact,
  isValidDay,
  rangeError,
  validateRule,
} from '../../../src/logic/actions/validate.ts';

describe('isValidDay', () => {
  it('accepts real calendar dates', () => {
    for (const d of ['2026-01-01', '2024-02-29', '2026-12-31']) expect(isValidDay(d)).toBe(true);
  });
  it('refuses impossible dates (would be rolled over by Date)', () => {
    for (const d of ['2026-02-30', '2026-02-29', '2026-13-01', '2026-00-10', '2026-04-31']) {
      expect(isValidDay(d)).toBe(false);
    }
  });
  it('refuses wrong shapes and non-strings', () => {
    for (const d of [
      '2026-1-1',
      '26-01-01',
      '2026/01/01',
      ' 2026-01-01',
      '2026-01-01T10:00',
      '',
      5,
      null,
      undefined,
    ]) {
      expect(isValidDay(d)).toBe(false);
    }
  });
});

describe('cleanText / compact / rangeError', () => {
  it('trims and refuses empty or non-string', () => {
    expect(cleanText('  Mia ')).toBe('Mia');
    expect(cleanText('   ')).toBeNull();
    expect(cleanText(3)).toBeNull();
  });
  it('compact drops undefined keys only', () => {
    expect(compact({ a: 1, b: undefined, c: null })).toEqual({ a: 1, c: null });
    expect('b' in compact({ b: undefined })).toBe(false);
  });
  it('rangeError names each problem', () => {
    expect(rangeError(undefined, undefined, 'X')).toBeNull();
    expect(rangeError('2026-01-01', '2026-01-01', 'X')).toBeNull();
    expect(rangeError('2026-02-30', undefined, 'X')).toContain('„von“ ist kein gültiges Datum');
    expect(rangeError(undefined, 'nope', 'X')).toContain('„bis“ ist kein gültiges Datum');
    expect(rangeError('2026-02-02', '2026-02-01', 'X')).toContain('liegt nach');
  });
});

describe('validateRule', () => {
  const wd = (days: number[]) => validateRule({ type: 'weekdays', days });
  it('weekdays', () => {
    expect(wd([1, 3, 7])).toBeNull();
    expect(wd([])).toContain('kein Wochentag');
    expect(wd([0])).toContain('zwischen 1');
    expect(wd([8])).toContain('zwischen 1');
    expect(wd([1.5])).toContain('zwischen 1');
    expect(wd([2, 2])).toContain('doppelt');
  });
  const cy = (over: object) =>
    validateRule({
      type: 'cycle',
      anchor: '2026-01-05',
      lengthWeeks: 2,
      presentWeeks: [0],
      ...over,
    } as never);
  it('cycle', () => {
    expect(cy({})).toBeNull();
    expect(cy({ anchor: '2026-02-30' })).toContain('Beginn');
    expect(cy({ lengthWeeks: 1 })).toContain('mindestens 2');
    expect(cy({ lengthWeeks: 2.5 })).toContain('mindestens 2');
    expect(cy({ presentWeeks: [] })).toContain('keine Woche');
    expect(cy({ presentWeeks: [2] })).toContain('innerhalb');
    expect(cy({ presentWeeks: [-1] })).toContain('innerhalb');
    expect(cy({ presentWeeks: [0, 0] })).toContain('doppelt');
  });
  const ho = (ranges: { from: string; to: string }[]) => validateRule({ type: 'holidays', ranges });
  it('holidays', () => {
    expect(ho([{ from: '2026-08-01', to: '2026-08-31' }])).toBeNull();
    expect(ho([])).toContain('keine Ferien');
    expect(ho([{ from: '2026-08-32', to: '2026-09-01' }])).toContain('ungültiges Datum');
    expect(ho([{ from: '2026-09-02', to: '2026-09-01' }])).toContain('nach seinem Ende');
  });
  it('unknown type', () => {
    expect(validateRule({ type: 'nope' } as never)).toBe('Unbekannte Regelart.');
  });
});
