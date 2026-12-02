import { describe, expect, it } from 'vitest';
import { createGroup } from '../../../src/logic/actions/index.ts';
import { emptyFamilyData } from '../../../src/logic/data.ts';
import type { FamilyData } from '../../../src/logic/model.ts';
import {
  canonicalData,
  canonicalJson,
  dataFromReplica,
  diffToChanges,
} from '../../../src/logic/sync/index.ts';
import { family, sequence } from '../actions/helpers.ts';
import { randomData, replicaOf, world } from './helpers.ts';

const same = (a: unknown, b: unknown) => expect(canonicalJson(a)).toBe(canonicalJson(b));

describe('dataFromReplica(initialLog(x)) equals x (lists in record-id order)', () => {
  const fixtures: Record<string, () => FamilyData> = {
    'empty data': emptyFamilyData,
    'small family (helpers)': family,
    'world with every field': world,
    'group created by action': () =>
      sequence(emptyFamilyData(), [
        (d) =>
          createGroup(d, {
            name: 'Patchwork',
            owner: { id: 'mama', name: 'Mama' },
            device: { id: 'dm', name: 'Handy' },
          }),
      ]),
  };
  for (const [name, make] of Object.entries(fixtures)) {
    it(name, () => {
      const data = make();
      const read = dataFromReplica(replicaOf(data));
      expect(read.problems).toEqual([]);
      same(read.data, canonicalData(data));
    });
  }

  it('300 seeded random FamilyData built from the table', () => {
    for (let seed = 1; seed <= 300; seed += 1) {
      const data = randomData(seed);
      const read = dataFromReplica(replicaOf(data));
      expect(read.problems, `seed ${seed}`).toEqual([]);
      same(read.data, canonicalData(data));
    }
  });

  it('is deterministic: equal data gives equal operations', () => {
    expect(diffToChanges(emptyFamilyData(), world())).toEqual(
      diffToChanges(emptyFamilyData(), structuredClone(world())),
    );
  });
});
