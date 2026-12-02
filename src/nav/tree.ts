// The wheel navigation tree as data (plan § 8). Page ids are English, names are product text.
// Pages are "planned" until their screens exist; remove `planned` per page as it is built
// (and register the screen in src/ui/pages.tsx).
import { areaNode, distributor, type NavNode, type PageTable } from 'rad-navi';

export const PAGES: PageTable = {
  whereabouts: { name: 'Wer ist wo' },
  today: { name: 'Heute', planned: true },
  whoEats: { name: 'Wer isst mit' },
  myTasks: { name: 'Meine' },
  allTasks: { name: 'Alle' },
  toReview: { name: 'Zu prüfen' },
  goShopping: { name: 'Ich gehe einkaufen' },
  list: { name: 'Liste' },
  archive: { name: 'Archiv' },
  mealPlan: { name: 'Planung' },
  mealSignup: { name: 'Anmelden' },
  wishes: { name: 'Wünsche', planned: true },
  persons: { name: 'Personen' },
  households: { name: 'Haushalte' },
  relations: { name: 'Beziehungen' },
  myData: { name: 'Meine Daten' },
  notifications: { name: 'Mitteilungen', planned: true },
  devices: { name: 'Geräte', planned: true },
};

/** Areas are situations; the most used page stands in the middle of its area. */
export const AREAS: { id: string; name: string; pages: string[] }[] = [
  { id: 'today', name: 'Heute', pages: ['whereabouts', 'today', 'whoEats'] },
  { id: 'tasks', name: 'Aufgaben', pages: ['myTasks', 'allTasks', 'toReview'] },
  { id: 'shopping', name: 'Einkauf', pages: ['goShopping', 'list', 'archive'] },
  { id: 'meals', name: 'Essen', pages: ['mealPlan', 'mealSignup', 'wishes'] },
  { id: 'family', name: 'Familie', pages: ['persons', 'households', 'relations'] },
  { id: 'me', name: 'Ich', pages: ['myData', 'notifications', 'devices'] },
];

/** Node ids of every page (`<area>/<page>`), for restoring where the app was. */
export const NODE_IDS: string[] = AREAS.flatMap((a) => a.pages.map((p) => `${a.id}/${p}`));

export function buildTree(): NavNode {
  return distributor(
    'root',
    'Family-Patch',
    AREAS.map((a) => areaNode(PAGES, a.id, a.name, a.pages)),
  );
}

/** Texts of the wheel in German (the package defaults are English). */
export const WHEEL_TEXTS = {
  navigation: 'Navigation',
  path: 'Weg',
  jumpToTarget: 'Zur vorgeschlagenen Seite springen',
  planned: ' (geplant)',
  neighbour: (name: string) => `Daneben: ${name}`,
  backTo: (name: string) => `Zurück zu ${name}`,
  placeholderPlanned: 'Diese Seite ist geplant und kommt später.',
  placeholder: (name: string) => `Hier kommt die Seite „${name}“ hin.`,
  backButton: (name: string) => `↩ Zurück zu ${name}`,
};
