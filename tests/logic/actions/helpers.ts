import { emptyFamilyData } from '../../../src/logic/data.ts';
import { checkIntegrity } from '../../../src/logic/integrity.ts';
import type { FamilyData } from '../../../src/logic/model.ts';
import type { Result } from '../../../src/logic/actions/result.ts';
import { device, parentOf, person } from '../fixtures.ts';

export function deepFreeze<T>(value: T): T {
  if (typeof value === 'object' && value !== null && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const v of Object.values(value)) deepFreeze(v);
  }
  return value;
}

/** A small valid family: two adults (separate households), one child managed by mama. */
export function family(): FamilyData {
  return {
    ...emptyFamilyData(),
    group: { id: 'g', name: 'Familie' },
    persons: [person('mama'), person('papa'), person('kind', 'child', ['mama'])],
    devices: [device('d-mama', 'mama')],
    relations: [
      parentOf('mama', 'kind', { custodial: true }),
      parentOf('papa', 'kind', { custodial: true }),
    ],
    households: [
      { id: 'h1', name: 'Bei Mama' },
      { id: 'h2', name: 'Bei Papa' },
    ],
  };
}

/**
 * Runs `action` on a deep-frozen copy (a mutation would throw), asserts the input is untouched
 * and the result is a new object, and returns the result.
 */
export function run(
  data: FamilyData,
  action: (d: FamilyData) => Result<FamilyData>,
): Result<FamilyData> {
  const before = JSON.stringify(data);
  const frozen = deepFreeze(structuredClone(data));
  const result = action(frozen);
  expect(JSON.stringify(frozen)).toBe(before);
  if (result.ok) expect(result.value).not.toBe(frozen);
  return result;
}

/** Success: integrity stays clean. Returns the new data. */
export function succeeds(
  data: FamilyData,
  action: (d: FamilyData) => Result<FamilyData>,
): FamilyData {
  const result = run(data, action);
  if (!result.ok) throw new Error(`unexpected refusal: ${result.error}`);
  expect(checkIntegrity(result.value)).toEqual([]);
  return result.value;
}

/** Refusal with a German reason containing `reason`; the input is unchanged (checked by run). */
export function refuses(
  data: FamilyData,
  action: (d: FamilyData) => Result<FamilyData>,
  reason: string | RegExp,
): void {
  const result = run(data, action);
  if (result.ok) throw new Error(`expected a refusal containing ${String(reason)}`);
  if (typeof reason === 'string') expect(result.error).toContain(reason);
  else expect(result.error).toMatch(reason);
}

/** Applies the steps in order, asserting success and clean integrity after every one. */
export function sequence(
  start: FamilyData,
  steps: ((d: FamilyData) => Result<FamilyData>)[],
): FamilyData {
  return steps.reduce((data, step) => succeeds(data, step), start);
}
