import { renderToString } from 'react-dom/server';
import { emptyFamilyData } from '../../src/logic/data.ts';
import type { FamilyData } from '../../src/logic/model.ts';
import { App } from '../../src/ui/App.tsx';
import { family } from '../logic/actions/helpers.ts';

const AREAS = ['Heute', 'Aufgaben', 'Einkauf', 'Essen', 'Familie', 'Ich'];
const me = { personId: 'mama', deviceId: 'd-mama' };
const seeded = (data: FamilyData, who: typeof me | null) => ({ initial: { data, me: who } });

describe('App', () => {
  it('renders the wheel with the start area and every area name', () => {
    const html = renderToString(<App family={seeded(family(), me)} />);
    for (const name of AREAS) expect(html, name).toContain(name);
    expect(html).not.toContain('Familie anlegen');
  });

  it('without persons it shows the onboarding INSTEAD of the wheel', () => {
    const html = renderToString(<App family={seeded(emptyFamilyData(), null)} />);
    expect(html).toContain('Familie anlegen');
    expect(html).toContain('Name der Familie');
    expect(html).toContain('Dein Name');
    expect(html).toContain('Dieses Gerät'); // default device name
    expect(html).not.toContain('Aufgaben');
  });

  it('the join path is shown disabled with its explanation', () => {
    const html = renderToString(<App family={seeded(emptyFamilyData(), null)} />);
    expect(html).toMatch(/<button[^>]*disabled[^>]*>Ich habe schon eine Familie/);
    expect(html).toContain('Das Beitreten über Einladung kommt später.');
  });

  it('persons but no identity: asks who you are, listing adults and children only', () => {
    const data = family();
    data.persons.push({ id: 'gast', name: 'Oma-Besuch', role: 'guest', managedBy: [] });
    const html = renderToString(<App family={seeded(data, null)} />);
    expect(html).toContain('Wer bist du auf diesem Gerät?');
    expect(html).toContain('mama (Erwachsene/r)');
    expect(html).toContain('kind (Kind)');
    expect(html).not.toContain('Oma-Besuch');
    expect(html).not.toContain('Aufgaben');
  });

  it('before the data is loaded it shows neither wheel nor onboarding', () => {
    const html = renderToString(<App />);
    expect(html).toContain('Lade');
    expect(html).not.toContain('Familie anlegen');
    expect(html).not.toContain('Aufgaben');
  });
});
