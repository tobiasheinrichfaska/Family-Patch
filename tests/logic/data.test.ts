import { describe, expect, it } from 'vitest';
import { emptyFamilyData, parseFamilyData, serializeFamilyData } from '../../src/logic/data.ts';

const withChange = (change: (d: Record<string, unknown>) => void): string => {
  const d = JSON.parse(serializeFamilyData(emptyFamilyData())) as Record<string, unknown>;
  change(d);
  return JSON.stringify(d);
};

describe('family data text', () => {
  it('empty data has an unnamed group and empty lists, and round-trips', () => {
    const empty = emptyFamilyData();
    expect(empty.group.name).toBe('');
    expect(empty.persons).toEqual([]);
    expect(empty.presence).toEqual({ memberships: [], exceptions: [] });
    expect(parseFamilyData(serializeFamilyData(empty))).toEqual(empty);
  });

  it('every call gives a fresh object (no shared arrays)', () => {
    expect(emptyFamilyData().persons).not.toBe(emptyFamilyData().persons);
  });

  it('data with content round-trips', () => {
    const data = emptyFamilyData();
    data.group = { id: 'g1', name: 'Muster' };
    data.persons.push({ id: 'mama', name: 'Mama', role: 'adult', managedBy: [] });
    expect(parseFamilyData(serializeFamilyData(data))).toEqual(data);
  });

  it('refuses text that is not JSON or not an object', () => {
    expect(() => parseFamilyData('kein json')).toThrow(/JSON/);
    expect(() => parseFamilyData('[]')).toThrow(/Form/);
    expect(() => parseFamilyData('null')).toThrow(/Form/);
    expect(() => parseFamilyData('"x"')).toThrow(/Form/);
  });

  it('refuses an unknown top-level key (no silent repair)', () => {
    expect(() => parseFamilyData(withChange((d) => (d.extra = [])))).toThrow(
      /Unbekannte Felder: extra/,
    );
  });

  it('refuses a missing top-level key', () => {
    expect(() => parseFamilyData(withChange((d) => delete d.tasks))).toThrow(
      /Fehlende Felder: tasks/,
    );
    expect(() => parseFamilyData(withChange((d) => delete d.group))).toThrow(
      /Fehlende Felder: group/,
    );
  });

  it('refuses wrong types', () => {
    expect(() => parseFamilyData(withChange((d) => (d.persons = {})))).toThrow(/persons/);
    expect(() => parseFamilyData(withChange((d) => (d.meals = [1])))).toThrow(/meals/);
    expect(() => parseFamilyData(withChange((d) => (d.group = { id: 1, name: 'x' })))).toThrow(
      /group/,
    );
    expect(() => parseFamilyData(withChange((d) => (d.group = { id: 'g' })))).toThrow(/group/);
    expect(() => parseFamilyData(withChange((d) => (d.presence = [])))).toThrow(/presence/);
    expect(() =>
      parseFamilyData(withChange((d) => (d.presence = { memberships: [], exceptions: 'x' }))),
    ).toThrow(/presence/);
  });
});
