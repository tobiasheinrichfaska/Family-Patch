import { readFileSync } from 'node:fs';
import { render } from '../../scripts/datenmodell.ts';

describe('docs/data-model.html', () => {
  const file = new URL('../../docs/data-model.html', import.meta.url);

  it('is up to date with the source (run: npm run docs:model)', () => {
    expect(readFileSync(file, 'utf8').replace(/\r\n/g, '\n')).toBe(render());
  });

  it('lists every entity and the factory-defaults section', () => {
    const html = render();
    for (const name of [
      'Person',
      'Relation',
      'Household',
      'Membership',
      'PresenceException',
      'Task',
      'ShoppingItem',
      'Meal',
      'Signup',
      'FamilyData',
    ]) {
      expect(html).toContain(`<h3 id="e-${name}">`);
    }
    expect(html).toContain('Werkseinstellungen');
    expect(html).toContain('<svg');
  });
});
