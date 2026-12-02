// "Today" and "now" for the pages. The default is the real clock; tests and previews provide fixed ones.
import { createContext, useContext, type ReactNode } from 'react';
import { nowMoment, todayLocal } from '../io/today.ts';
import type { Day, Moment } from '../logic/time.ts';

interface Clock {
  day: Day;
  now: Moment | null;
}

const TodayContext = createContext<Clock | null>(null);

/** `now` defaults to the real moment; pass it to fix the time of day too. */
export function TodayProvider({
  day,
  now,
  children,
}: {
  day: Day;
  now?: Moment;
  children: ReactNode;
}) {
  return (
    <TodayContext.Provider value={{ day, now: now ?? null }}>{children}</TodayContext.Provider>
  );
}

export function useToday(): Day {
  return useContext(TodayContext)?.day ?? todayLocal();
}

/** The current local moment, read when the page renders. */
export function useNow(): Moment {
  return useContext(TodayContext)?.now ?? nowMoment();
}

/** The real moment at the time of the call: for handlers, so a long-open page never stamps a stale time. */
export function useClock(): () => Moment {
  const fixed = useContext(TodayContext)?.now ?? null;
  return () => fixed ?? nowMoment();
}
