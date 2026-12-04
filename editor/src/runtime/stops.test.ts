import { expect, it } from 'vitest';
import { findCrossedStop as find } from './stops';
const stops = [{ id: 'a', time: 4.8 }, { id: 'b', time: 11.7 }];
it('detects earliest crossed unfinished stop including exact boundary', () => {
  expect(find(4.7, 4.9, stops, new Set())).toBe('a');
  expect(find(4, 12, [...stops].reverse(), new Set())).toBe('a');
  expect(find(4.8, 12, stops, new Set(['a']))).toBe('b');
  expect(find(4.8, 4.8, stops, new Set())).toBeNull();
  expect(find(9, 3, stops, new Set())).toBeNull();
  expect(find(4.7, 4.8, stops, new Set())).toBe('a');
});

