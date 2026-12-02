// The app data of this page over the vault slot `data` (stored as `fp-data`). The vault holds the
// one copy; every reader and writer on the page goes through here and hears of each other's changes.
import type { Vault } from 'local-vault';
import { emptyFamilyData, parseFamilyData, serializeFamilyData } from '../logic/data.ts';
import type { FamilyData } from '../logic/model.ts';
import { SLOTS, vault } from '../vault.ts';

export interface DataStore {
  /** First start (no data yet) gives empty data; throws when the vault is closed or the slot is unreadable. */
  loadData(): Promise<FamilyData>;
  /** Memory at once, the encrypted write follows; rejects with the reason when the write is refused. */
  saveData(data: FamilyData): Promise<void>;
  subscribe(listener: (data: FamilyData) => void): () => void;
}

/** The store over any vault (the page uses the app's own below; tests pass one in memory). */
export function createDataStore(over: Vault): DataStore {
  // Saving is allowed only after a successful load: a slot that was never read (or did not parse)
  // must not be written over.
  let loaded = false;
  const listeners = new Set<(data: FamilyData) => void>();

  return {
    async loadData() {
      loaded = false;
      const raw = over.readSlot(SLOTS.data); // throws while the vault is closed
      const data = raw === null ? emptyFamilyData() : parseFamilyData(raw);
      loaded = true;
      return data;
    },
    async saveData(data) {
      if (!loaded) {
        throw new Error('Die Daten wurden nicht geladen und werden nicht überschrieben.');
      }
      const error = over.writeSlot(SLOTS.data, serializeFamilyData(data));
      if (error) throw new Error(error);
      for (const l of [...listeners]) l(data);
      await over.saved();
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

export const { loadData, saveData, subscribe } = createDataStore(vault);
