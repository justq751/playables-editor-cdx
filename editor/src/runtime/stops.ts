import type { Stop } from '../scenario/types';
export function findCrossedStop(prev: number, curr: number, stops: Pick<Stop, 'id' | 'time'>[], done: ReadonlySet<string>): string | null {
  if (curr <= prev) return null;
  let first: Pick<Stop, 'id' | 'time'> | undefined;
  for (const stop of stops) if (!done.has(stop.id) && prev < stop.time && stop.time <= curr && (!first || stop.time < first.time)) first = stop;
  return first?.id ?? null;
}

