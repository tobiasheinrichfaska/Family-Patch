// Where the app was: the open page (node id) or null for the wheel, and when. A restarted app
// opens there if that was recent enough and the page still exists. Pure: "now" comes from outside.

/** A restart within this time opens on the page the app was on (as in the app this comes from). */
export const LOCATION_VALID_MS = 4 * 60 * 60 * 1000;

export interface StoredLocation {
  node: string | null;
  /** Epoch milliseconds of the last write. */
  at: number;
}

export function serializeLocation(location: StoredLocation): string {
  return JSON.stringify(location);
}

/** Strict: anything that is not exactly `{node: string|null, at: finite number}` is refused. */
export function parseLocation(text: string | null): StoredLocation | null {
  if (text === null) return null;
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    return null;
  }
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return null;
  const keys = Object.keys(value).sort();
  if (keys.length !== 2 || keys[0] !== 'at' || keys[1] !== 'node') return null;
  const { node, at } = value as { node: unknown; at: unknown };
  if (typeof at !== 'number' || !Number.isFinite(at)) return null;
  if (node !== null && typeof node !== 'string') return null;
  return { node, at };
}

/**
 * The node id to open on start, or undefined (start on the wheel by the start area). Refused: no
 * stored location, the wheel was showing, too old, written "in the future" (clock changed), or a
 * page that no longer exists.
 */
export function restorableNode(
  stored: StoredLocation | null,
  now: number,
  knownNodes: readonly string[],
): string | undefined {
  if (!stored || stored.node === null) return undefined;
  const age = now - stored.at;
  if (age < 0 || age > LOCATION_VALID_MS) return undefined;
  return knownNodes.includes(stored.node) ? stored.node : undefined;
}
