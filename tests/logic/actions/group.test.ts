import { createGroup, renameGroup } from '../../../src/logic/actions/group.ts';
import { emptyFamilyData } from '../../../src/logic/data.ts';
import { family, refuses, succeeds } from './helpers.ts';

const input = {
  name: '  Familie Muster ',
  owner: { id: 'p1', name: ' Mia ' },
  device: { id: 'd1', name: 'iPhone' },
};

describe('createGroup', () => {
  it('creates the group name, the first adult and the first device (trimmed)', () => {
    const data = succeeds(emptyFamilyData(), (d) => createGroup(d, input));
    expect(data.group.name).toBe('Familie Muster');
    expect(data.persons).toEqual([{ id: 'p1', name: 'Mia', role: 'adult', managedBy: [] }]);
    expect(data.devices).toEqual([{ id: 'd1', personId: 'p1', name: 'iPhone' }]);
  });
  it('refuses on a group that already has persons', () => {
    refuses(family(), (d) => createGroup(d, input), 'existiert bereits');
  });
  it('refuses empty names and ids', () => {
    const e = emptyFamilyData();
    refuses(e, (d) => createGroup(d, { ...input, name: ' ' }), 'Gruppenname');
    refuses(e, (d) => createGroup(d, { ...input, owner: { id: 'p1', name: '' } }), 'ersten Person');
    refuses(e, (d) => createGroup(d, { ...input, device: { id: 'd1', name: ' ' } }), 'Gerätename');
    refuses(e, (d) => createGroup(d, { ...input, owner: { id: ' ', name: 'Mia' } }), 'Kennung');
    refuses(e, (d) => createGroup(d, { ...input, device: { id: '', name: 'x' } }), 'Kennung');
  });
});

describe('renameGroup', () => {
  it('renames (trimmed) and refuses an empty name', () => {
    expect(succeeds(family(), (d) => renameGroup(d, ' Neu ')).group.name).toBe('Neu');
    refuses(family(), (d) => renameGroup(d, '  '), 'Gruppenname');
  });
});
