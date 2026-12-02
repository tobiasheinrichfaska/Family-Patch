// Runs a pure action through the family state and keeps its German refusal for display in place.
import { useCallback, useState } from 'react';
import type { Result } from '../logic/actions/result.ts';
import type { FamilyData } from '../logic/model.ts';
import { useFamily } from './FamilyProvider.tsx';

export function useRun() {
  const { apply } = useFamily();
  const [problem, setProblem] = useState<string | null>(null);
  /** True when the action worked (the problem text is cleared), false when it was refused. */
  const run = useCallback(
    (action: (d: FamilyData) => Result<FamilyData>): boolean => {
      const result = apply(action);
      setProblem(result.ok ? null : result.error);
      return result.ok;
    },
    [apply],
  );
  const clear = useCallback(() => setProblem(null), []);
  return { problem, run, clear };
}
