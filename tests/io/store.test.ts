import { createVault, isSealed, memoryEnvironment, sealText, createDataKey } from 'local-vault';
import { describe, expect, it } from 'vitest';
import { createDataStore } from '../../src/io/store.ts';
import { emptyFamilyData, serializeFamilyData } from '../../src/logic/data.ts';
import { SLOTS, STORE_PREFIX, VAULT_TEXTS } from '../../src/vault.ts';

const KEY = `${STORE_PREFIX}-${SLOTS.data}`; // the localStorage key: fp-data

const setup = (env = memoryEnvironment()) => {
  const vault = createVault(
    { prefix: STORE_PREFIX, slots: Object.values(SLOTS), texts: VAULT_TEXTS },
    env,
  );
  return { env, vault, store: createDataStore(vault) };
};

const sample = () => {
  const data = emptyFamilyData();
  data.group = { id: 'g1', name: 'Muster' };
  return data;
};

describe('the data store', () => {
  it('stores under the key fp-data', () => {
    expect(KEY).toBe('fp-data');
  });

  it('first start without data gives empty data', async () => {
    const { vault, store } = setup();
    await vault.startVault();
    expect(await store.loadData()).toEqual(emptyFamilyData());
  });

  it('saved data is stored encrypted and loads again after a restart', async () => {
    const { env, vault, store } = setup();
    await vault.startVault();
    await store.loadData();
    await store.saveData(sample());
    expect(isSealed(STORE_PREFIX, env.raw.get(KEY) as string)).toBe(true);
    expect(env.raw.get(KEY)).not.toContain('Muster');
    await vault.startVault();
    expect(await store.loadData()).toEqual(sample());
  });

  it('a closed vault: loading throws (never an empty set)', async () => {
    const { vault, store } = setup();
    await vault.startVault();
    await vault.setLock('Familie-2026', undefined, 1000);
    await vault.startVault();
    await expect(store.loadData()).rejects.toThrow(/nicht geöffnet/);
  });

  it('saving before a successful load is refused', async () => {
    const { vault, store } = setup();
    await vault.startVault();
    await expect(store.loadData()).resolves.toBeDefined();
    await vault.setLock('Familie-2026', undefined, 1000);
    await vault.startVault();
    await expect(store.loadData()).rejects.toThrow();
    await expect(store.saveData(sample())).rejects.toThrow(/nicht geladen/);
  });

  it('an unreadable slot: loading throws and the slot is never overwritten', async () => {
    const env = memoryEnvironment();
    const foreign = await sealText(
      STORE_PREFIX,
      await createDataKey(),
      KEY,
      serializeFamilyData(sample()),
    );
    env.raw.set(KEY, foreign);
    const { vault, store } = setup(env);
    await vault.startVault();
    await expect(store.loadData()).rejects.toThrow();
    await expect(store.saveData(emptyFamilyData())).rejects.toThrow();
    await vault.saved();
    expect(env.raw.get(KEY)).toBe(foreign);
  });

  it('a slot that decrypts but has the wrong shape throws and is not overwritten', async () => {
    const { env, vault, store } = setup();
    await vault.startVault();
    // write a wrong-shaped value through the vault itself, then restart
    vault.writeSlot(SLOTS.data, '{"group":{"id":"g","name":"x"},"surprise":1}');
    await vault.saved();
    const stored = env.raw.get(KEY);
    await vault.startVault();
    await expect(store.loadData()).rejects.toThrow(/Unbekannte Felder/);
    await expect(store.saveData(emptyFamilyData())).rejects.toThrow(/nicht geladen/);
    await vault.saved();
    expect(env.raw.get(KEY)).toBe(stored);
  });

  it('listeners hear every save; unsubscribing stops it', async () => {
    const { vault, store } = setup();
    await vault.startVault();
    await store.loadData();
    const heard: string[] = [];
    const off = store.subscribe((d) => heard.push(d.group.name));
    await store.saveData(sample());
    off();
    await store.saveData(emptyFamilyData());
    expect(heard).toEqual(['Muster']);
  });

  it('a write error reaches the page through the vault listener, not as a lost save', async () => {
    const base = memoryEnvironment();
    const { vault, store } = setup({
      ...base,
      write: () => {
        throw new Error('QuotaExceededError');
      },
    });
    await vault.startVault();
    await store.loadData();
    const heard: string[] = [];
    const off = vault.onError((e) => heard.push(e));
    await store.saveData(sample());
    off();
    expect(heard).toEqual(['Nicht gespeichert: QuotaExceededError']);
  });
});
