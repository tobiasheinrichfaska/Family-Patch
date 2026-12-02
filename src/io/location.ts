// Keeps where the app was in localStorage. Not secret (a page id), so not in the encrypted vault.
// Storage can be missing or throw (private mode, quota): then nothing is remembered, nothing breaks.
import { parseLocation, serializeLocation, type StoredLocation } from '../logic/location.ts';

export const LOCATION_KEY = 'fp-location';

export function readLocation(): StoredLocation | null {
  try {
    return parseLocation(localStorage.getItem(LOCATION_KEY));
  } catch {
    return null;
  }
}

export function writeLocation(node: string | null, now: number): void {
  try {
    localStorage.setItem(LOCATION_KEY, serializeLocation({ node, at: now }));
  } catch {
    // not remembering is better than failing
  }
}
