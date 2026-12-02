// This device's identity over the vault slot `me` (stored as `fp-me`). Same rules as the data store:
// a slot that was never read or did not parse is never written over.
import type { Vault } from 'local-vault';
import { parseMe, serializeMe, type Me } from '../logic/me.ts';
import { SLOTS, vault } from '../vault.ts';

export interface MeStore {
  /** null on the first start; throws when the vault is closed or the slot is unreadable. */
  loadMe(): Promise<Me | null>;
  /** Rejects with the reason when the write is refused. */
  saveMe(me: Me): Promise<void>;
}

export function createMeStore(over: Vault): MeStore {
  let loaded = false;
  return {
    async loadMe() {
      loaded = false;
      const raw = over.readSlot(SLOTS.me);
      const me = raw === null ? null : parseMe(raw);
      loaded = true;
      return me;
    },
    async saveMe(me) {
      if (!loaded) {
        throw new Error('Die Gerätekennung wurde nicht geladen und wird nicht überschrieben.');
      }
      const error = over.writeSlot(SLOTS.me, serializeMe(me));
      if (error) throw new Error(error);
      await over.saved();
    },
  };
}

export const { loadMe, saveMe } = createMeStore(vault);
