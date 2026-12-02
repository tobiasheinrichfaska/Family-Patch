// The app state: the family data and this device's identity, loaded once after the vault is open.
// Pages read it with useFamily() and change it only through apply(<pure action>), so every rule
// stays in src/logic. A failed save is shown through `error`, never swallowed.
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { loadMe, saveMe, type MeStore } from '../io/me.ts';
import { loadData, saveData, type DataStore } from '../io/store.ts';
import type { Result } from '../logic/actions/result.ts';
import { emptyFamilyData } from '../logic/data.ts';
import type { Me } from '../logic/me.ts';
import type { FamilyData } from '../logic/model.ts';

export interface FamilyContextValue {
  data: FamilyData;
  me: Me | null;
  /** Runs the pure action on the current data. Success: state is updated and saved; failure: the German reason is returned and nothing changes. */
  apply(action: (d: FamilyData) => Result<FamilyData>): Result<FamilyData>;
  /** Remembers this device's identity (state at once, the save follows). */
  setMe(me: Me): void;
  /** False until data and identity are loaded (or while loading failed, see `error`). */
  ready: boolean;
  /** The last load/save problem, German; stays until dismissed. */
  error?: string;
  dismissError(): void;
}

export interface FamilyProviderProps {
  children: ReactNode;
  /** Defaults to the vault-backed store; tests pass a fake. */
  store?: Pick<DataStore, 'loadData' | 'saveData'>;
  meStore?: MeStore;
  /** Seeds the state and skips loading (tests, previews). */
  initial?: { data: FamilyData; me: Me | null };
}

const FamilyContext = createContext<FamilyContextValue | null>(null);

const reason = (e: unknown) => (e instanceof Error ? e.message : String(e));

export function FamilyProvider({ children, store, meStore, initial }: FamilyProviderProps) {
  const dataStore = store ?? { loadData, saveData };
  const identityStore = meStore ?? { loadMe, saveMe };
  const [data, setData] = useState<FamilyData | null>(initial?.data ?? null);
  const [me, setMeState] = useState<Me | null>(initial?.me ?? null);
  const [ready, setReady] = useState(initial !== undefined);
  const [error, setError] = useState<string | undefined>(undefined);
  // The latest data for apply(): two actions in one tick must see each other's result.
  const current = useRef<FamilyData | null>(initial?.data ?? null);
  const stores = useRef({ dataStore, identityStore });
  stores.current = { dataStore, identityStore };

  useEffect(() => {
    if (initial !== undefined) return;
    let cancelled = false;
    (async () => {
      try {
        const [loaded, identity] = await Promise.all([
          stores.current.dataStore.loadData(),
          stores.current.identityStore.loadMe(),
        ]);
        if (cancelled) return;
        current.current = loaded;
        setData(loaded);
        setMeState(identity);
        setReady(true);
      } catch (e) {
        if (!cancelled) setError(reason(e));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [initial]);

  const apply = useCallback((action: (d: FamilyData) => Result<FamilyData>) => {
    const before = current.current;
    if (before === null) return { ok: false, error: 'Die Daten sind noch nicht geladen.' } as const;
    const result = action(before);
    if (result.ok) {
      current.current = result.value;
      setData(result.value);
      stores.current.dataStore.saveData(result.value).catch((e: unknown) => setError(reason(e)));
    }
    return result;
  }, []);

  const setMe = useCallback((next: Me) => {
    setMeState(next);
    stores.current.identityStore.saveMe(next).catch((e: unknown) => setError(reason(e)));
  }, []);

  const dismissError = useCallback(() => setError(undefined), []);

  const value = useMemo<FamilyContextValue>(
    () => ({
      data: data ?? emptyFamilyData(),
      me,
      apply,
      setMe,
      ready: ready && data !== null,
      ...(error !== undefined ? { error } : {}),
      dismissError,
    }),
    [data, me, apply, setMe, ready, error, dismissError],
  );

  return <FamilyContext.Provider value={value}>{children}</FamilyContext.Provider>;
}

/** Pages read the family state here. `data` is empty until `ready`. */
export function useFamily(): FamilyContextValue {
  const value = useContext(FamilyContext);
  if (!value) throw new Error('useFamily() braucht einen FamilyProvider.');
  return value;
}
