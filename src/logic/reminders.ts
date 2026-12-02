// Which of a person's devices ring, and when (offset in minutes from the reminder moment).
import type { Device, Reminder } from './model.ts';
import { momentToMinutes } from './time.ts';

export interface RingPlan {
  deviceId: string;
  offsetMinutes: number;
}

function byRecentUse(devices: Device[]): Device[] {
  return [...devices].sort(
    (a, b) =>
      momentToMinutes(b.lastActiveAt ?? '1970-01-01T00:00') -
        momentToMinutes(a.lastActiveAt ?? '1970-01-01T00:00') || a.id.localeCompare(b.id),
  );
}

/**
 * The devices of the reminder's person decide who rings. 'staggered' rings the most recently used
 * device first and the others later; a device that confirms (storno key) cancels the later ones.
 */
export function ringPlan(reminder: Reminder, allDevices: Device[]): RingPlan[] {
  const devices = byRecentUse(allDevices.filter((d) => d.personId === reminder.personId));
  switch (reminder.target) {
    case 'all':
      return devices.map((d) => ({ deviceId: d.id, offsetMinutes: 0 }));
    case 'this':
      return devices
        .filter((d) => d.id === reminder.deviceId)
        .map((d) => ({ deviceId: d.id, offsetMinutes: 0 }));
    case 'last_used':
      return devices.slice(0, 1).map((d) => ({ deviceId: d.id, offsetMinutes: 0 }));
    case 'staggered': {
      const step = reminder.staggerMinutes ?? 5;
      return devices.map((d, i) => ({ deviceId: d.id, offsetMinutes: i * step }));
    }
  }
}

/** Reminders that fall within the next `windowMinutes` are registered at the Treffpunkt. */
export const REGISTER_WINDOW_MINUTES = 23 * 60;

export function shouldRegister(atMoment: string, now: string): boolean {
  const delta = momentToMinutes(atMoment) - momentToMinutes(now);
  return delta >= 0 && delta <= REGISTER_WINDOW_MINUTES;
}
