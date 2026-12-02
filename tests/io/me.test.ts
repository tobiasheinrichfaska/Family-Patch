import { createDataKey, createVault, isSealed, memoryEnvironment, sealText } from 'local-vault';
import { describe, expect, it } from 'vitest';
import { createMeStore } from '../../src/io/me.ts';
import { SLOTS, STORE_PREFIX, VAULT_TEXTS } from '../../src/vault.ts';

const KEY = `${STORE_PREFIX}-${SLOTS.me}`;

const setup = (env = memoryEnvironment()) => {
  const vault = createVault(
    { prefix: STORE_PREFIX, slots: Object.values(SLOTS), texts: VAULT_TEXTS },
    env,
  );
  return { env, vault, store: createMeStore(vault) };
};

describe('the me store', () => {
  it('is stored under fp-me', () => {
    expect(KEY).toBe('fp-me');
  });

  it('first start gives null; a saved identity is encrypted and loads after a restart', async () => {
    const { env, vault, store } = setup();
    await vault.startVault();
    expect(await store.loadMe()).toBeNull();
    await store.saveMe({ personId: 'p1', deviceId: 'd1' });
    expect(isSealed(STORE_PREFIX, env.raw.get(KEY) as string)).toBe(true);
    expect(env.raw.get(KEY)).not.toContain('p1');
    await vault.startVault();
    expect(await store.loadMe()).toEqual({ personId: 'p1', deviceId: 'd1' });
  });

  it('saving before a successful load is refused', async () => {
    const { vault, store } = setup();
    await vault.startVault();
    await expect(store.saveMe({ personId: 'p', deviceId: 'd' })).rejects.toThrow(/nicht geladen/);
  });

  it('an unreadable slot throws on load and is never overwritten', async () => {
    const env = memoryEnvironment();
    const foreign = await sealText(STORE_PREFIX, await createDataKey(), KEY, '{}');
    env.raw.set(KEY, foreign);
    const { vault, store } = setup(env);
    await vault.startVault();
    await expect(store.loadMe()).rejects.toThrow();
    await expect(store.saveMe({ personId: 'p', deviceId: 'd' })).rejects.toThrow();
    await vault.saved();
    expect(env.raw.get(KEY)).toBe(foreign);
  });

  it('a slot of the wrong shape throws and is not overwritten', async () => {
    const { env, vault, store } = setup();
    await vault.startVault();
    vault.writeSlot(SLOTS.me, '{"personId":"p"}');
    await vault.saved();
    const stored = env.raw.get(KEY);
    await vault.startVault();
    await expect(store.loadMe()).rejects.toThrow(/erwartete Form/);
    await expect(store.saveMe({ personId: 'p', deviceId: 'd' })).rejects.toThrow(/nicht geladen/);
    await vault.saved();
    expect(env.raw.get(KEY)).toBe(stored);
  });

  it('the data slot and the me slot are independent', async () => {
    const { env, vault, store } = setup();
    await vault.startVault();
    await store.loadMe();
    await store.saveMe({ personId: 'p', deviceId: 'd' });
    expect(env.raw.has('fp-data')).toBe(false);
  });
});
