// The one Result type of the logic layer (defined next to the task state machine) plus builders.
import type { Result } from '../tasks.ts';

export type { Result };

export const ok = <T>(value: T): Result<T> => ({ ok: true, value });
export const fail = (error: string): Result<never> => ({ ok: false, error });
