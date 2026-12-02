import { parseMe, serializeMe } from '../../src/logic/me.ts';

describe('me', () => {
  it('round-trips', () => {
    const me = { personId: 'p1', deviceId: 'd1' };
    expect(parseMe(serializeMe(me))).toEqual(me);
  });
  it.each([
    ['not json', '{'],
    ['array', '[]'],
    ['null', 'null'],
    ['string', '"x"'],
    ['missing deviceId', '{"personId":"p"}'],
    ['extra key', '{"personId":"p","deviceId":"d","x":1}'],
    ['wrong key', '{"personId":"p","device":"d"}'],
    ['empty person', '{"personId":" ","deviceId":"d"}'],
    ['empty device', '{"personId":"p","deviceId":""}'],
    ['number id', '{"personId":1,"deviceId":"d"}'],
  ])('refuses %s', (_name, text) => {
    expect(() => parseMe(text)).toThrow();
  });
});
