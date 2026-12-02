import { addDevice } from '../../../src/logic/actions/devices.ts';
import { family, refuses, succeeds } from './helpers.ts';

const input = { id: 'd-new', personId: 'papa', name: ' Handy ' };

describe('addDevice', () => {
  it('adds a trimmed device for an existing person', () => {
    const data = succeeds(family(), (d) => addDevice(d, input));
    expect(data.devices.at(-1)).toEqual({ id: 'd-new', personId: 'papa', name: 'Handy' });
  });
  it('refuses empty or duplicate id, unknown person, empty name', () => {
    refuses(family(), (d) => addDevice(d, { ...input, id: ' ' }), 'Kennung');
    refuses(family(), (d) => addDevice(d, { ...input, id: 'd-mama' }), 'schon vergeben');
    refuses(family(), (d) => addDevice(d, { ...input, personId: 'x' }), 'gibt es nicht');
    refuses(family(), (d) => addDevice(d, { ...input, name: ' ' }), 'Gerätename');
  });
});
