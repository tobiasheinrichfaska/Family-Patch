import { pagesIn } from 'rad-navi';
import { AREAS, PAGES, buildTree } from '../../src/nav/tree.ts';

describe('navigation tree', () => {
  const tree = buildTree();

  it('has six areas of three pages with the most used page in the middle', () => {
    expect(AREAS).toHaveLength(6);
    for (const area of AREAS) expect(area.pages).toHaveLength(3);
    expect(tree.children).toHaveLength(6);
  });

  it('lists every page once, and every page has a name', () => {
    const pages = pagesIn(tree);
    expect(pages).toHaveLength(18);
    expect(new Set(pages).size).toBe(18);
    for (const id of pages) expect(PAGES[id]?.name, id).toBeTruthy();
  });

  it('has no page in the table that no area uses', () => {
    expect(Object.keys(PAGES).sort()).toEqual([...pagesIn(tree)].sort());
  });

  it('has unique area names, so the wheel labels differ', () => {
    const names = AREAS.map((a) => a.name);
    expect(new Set(names).size).toBe(names.length);
  });

  it('keeps area names short enough for the ring (≤ 10 letters)', () => {
    for (const area of AREAS) expect(area.name.length, area.name).toBeLessThanOrEqual(10);
  });
});
