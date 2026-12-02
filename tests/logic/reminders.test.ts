import { REGISTER_WINDOW_MINUTES, ringPlan, shouldRegister } from '../../src/logic/reminders.ts';
import type { Reminder } from '../../src/logic/model.ts';
import { device } from './fixtures.ts';

const devices = [
  device('alt', 'anna', '2026-11-01T10:00'),
  device('neu', 'anna', '2026-11-21T08:00'),
  device('mitte', 'anna', '2026-11-10T10:00'),
  device('nie', 'anna'),
  device('fremd', 'ben', '2026-11-21T09:00'),
];
const r = (extra: Partial<Reminder>): Reminder => ({
  personId: 'anna',
  time: { type: 'at', at: '2026-11-22T09:00' },
  target: 'all',
  ...extra,
});

describe('ringPlan', () => {
  it("rings all devices of the person, never another person's", () => {
    const ids = ringPlan(r({}), devices).map((p) => p.deviceId);
    expect(ids.sort()).toEqual(['alt', 'mitte', 'neu', 'nie']);
  });

  it('rings only the chosen device', () => {
    expect(ringPlan(r({ target: 'this', deviceId: 'mitte' }), devices)).toEqual([
      { deviceId: 'mitte', offsetMinutes: 0 },
    ]);
  });

  it('refuses a chosen device that belongs to someone else', () => {
    expect(ringPlan(r({ target: 'this', deviceId: 'fremd' }), devices)).toEqual([]);
  });

  it('rings the last used device only', () => {
    expect(ringPlan(r({ target: 'last_used' }), devices)).toEqual([
      { deviceId: 'neu', offsetMinutes: 0 },
    ]);
  });

  it('staggers by recent use, never-used devices last', () => {
    expect(ringPlan(r({ target: 'staggered', staggerMinutes: 10 }), devices)).toEqual([
      { deviceId: 'neu', offsetMinutes: 0 },
      { deviceId: 'mitte', offsetMinutes: 10 },
      { deviceId: 'alt', offsetMinutes: 20 },
      { deviceId: 'nie', offsetMinutes: 30 },
    ]);
  });

  it('defaults the stagger to 5 minutes', () => {
    expect(ringPlan(r({ target: 'staggered' }), devices)[1]?.offsetMinutes).toBe(5);
  });

  it('gives an empty plan for a person without devices', () => {
    expect(ringPlan(r({ personId: 'niemand' }), devices)).toEqual([]);
  });
});

describe('shouldRegister', () => {
  it('registers reminders due within the next 23 hours only', () => {
    const now = '2026-11-21T10:00';
    expect(shouldRegister('2026-11-21T10:00', now)).toBe(true);
    expect(shouldRegister('2026-11-22T09:00', now)).toBe(true); // 23 h
    expect(shouldRegister('2026-11-22T09:01', now)).toBe(false);
    expect(shouldRegister('2026-11-21T09:59', now)).toBe(false); // past
    expect(REGISTER_WINDOW_MINUTES).toBeLessThan(24 * 60); // a VAPID token lives at most 24 h
  });
});
