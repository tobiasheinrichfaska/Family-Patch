import { renderToString } from 'react-dom/server';
import { pagesIn } from 'rad-navi';
import { PAGES, buildTree } from '../../src/nav/tree.ts';
import { PAGE_COMPONENTS, pageFor } from '../../src/ui/pages.tsx';

describe('page registry', () => {
  it('renders "Meine Daten" with the protection card and the lock settings', () => {
    const html = renderToString(<>{pageFor('myData')}</>);
    expect(html).toContain('Schutz auf diesem Gerät');
    expect(html).toContain('App-Sperre');
    expect(html).toContain('Sperre einschalten');
  });

  it('the family pages are real: registered and no longer planned', () => {
    for (const id of [
      'whereabouts',
      'persons',
      'households',
      'relations',
      'myTasks',
      'allTasks',
      'toReview',
      'goShopping',
      'list',
      'archive',
      'whoEats',
      'mealPlan',
      'mealSignup',
    ]) {
      expect(id in PAGE_COMPONENTS, id).toBe(true);
      expect(PAGES[id]?.planned, id).toBeUndefined();
    }
  });

  it('returns undefined for an unknown page', () => {
    expect(pageFor('unknownPage')).toBeUndefined();
  });

  it('returns undefined for every page that is not registered', () => {
    for (const id of pagesIn(buildTree())) {
      if (!(id in PAGE_COMPONENTS)) expect(pageFor(id), id).toBeUndefined();
    }
  });

  it('registers exactly the tree pages that are not planned', () => {
    const built = pagesIn(buildTree()).filter((id) => !PAGES[id]?.planned);
    expect(Object.keys(PAGE_COMPONENTS).sort()).toEqual([...built].sort());
  });

  it('only registers pages that exist in the tree', () => {
    const all = new Set(pagesIn(buildTree()));
    for (const id of Object.keys(PAGE_COMPONENTS)) expect(all.has(id), id).toBe(true);
  });
});
