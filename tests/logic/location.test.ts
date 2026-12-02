import {
  LOCATION_VALID_MS,
  parseLocation,
  restorableNode,
  serializeLocation,
} from '../../src/logic/location.ts';

const NODES = ['tasks/allTasks', 'shopping/list'];
const NOW = 1_800_000_000_000;

describe('parseLocation', () => {
  it('round-trips a page and the wheel', () => {
    for (const node of ['shopping/list', null]) {
      const stored = { node, at: NOW };
      expect(parseLocation(serializeLocation(stored))).toEqual(stored);
    }
  });

  it('refuses everything that is not exactly {node, at}', () => {
    for (const bad of [
      null,
      '',
      'not json',
      '[]',
      '"x"',
      '{}',
      '{"node":"a"}',
      '{"at":1}',
      '{"node":1,"at":1}',
      '{"node":"a","at":"1"}',
      '{"node":"a","at":null}',
      '{"node":"a","at":1,"extra":true}',
    ]) {
      expect(parseLocation(bad), String(bad)).toBeNull();
    }
  });
});

describe('restorableNode', () => {
  const at = (age: number) => ({ node: 'shopping/list', at: NOW - age });

  it('opens the stored page within the validity', () => {
    expect(restorableNode(at(60_000), NOW, NODES)).toBe('shopping/list');
    expect(restorableNode(at(LOCATION_VALID_MS), NOW, NODES)).toBe('shopping/list');
  });

  it('starts on the wheel after the validity', () => {
    expect(restorableNode(at(LOCATION_VALID_MS + 1), NOW, NODES)).toBeUndefined();
  });

  it('starts on the wheel when nothing is stored or the wheel was showing', () => {
    expect(restorableNode(null, NOW, NODES)).toBeUndefined();
    expect(restorableNode({ node: null, at: NOW }, NOW, NODES)).toBeUndefined();
  });

  it('refuses a time in the future (the clock was changed)', () => {
    expect(restorableNode({ node: 'shopping/list', at: NOW + 1 }, NOW, NODES)).toBeUndefined();
  });

  it('refuses a page that no longer exists', () => {
    expect(restorableNode({ node: 'gone/page', at: NOW }, NOW, NODES)).toBeUndefined();
  });
});
