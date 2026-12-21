import { describe, expect, it } from 'vitest';
import { fortuneSlot } from '../apps/play/src/fortune';
import { eventOpen, fortuneText, fortuneYear, FORTUNES, HALLOWEEN, NEW_YEAR, pickFortune, type SeasonalEvent } from '../apps/play/src/events';

describe('seasonal events', () => {
  it('opens Halloween from 24 October through 2 November, local time, every year', () => {
    expect(eventOpen(HALLOWEEN, new Date(2026, 9, 23, 23, 59))).toBe(false);
    expect(eventOpen(HALLOWEEN, new Date(2026, 9, 24, 0, 0))).toBe(true);
    expect(eventOpen(HALLOWEEN, new Date(2026, 9, 31, 12))).toBe(true);
    expect(eventOpen(HALLOWEEN, new Date(2026, 10, 2, 23, 59))).toBe(true);
    expect(eventOpen(HALLOWEEN, new Date(2026, 10, 3, 0, 0))).toBe(false);
    expect(eventOpen(HALLOWEEN, new Date(2027, 9, 30))).toBe(true);
  });

  it('handles a window that runs across the new year', () => {
    const event: SeasonalEvent = { from: [12, 24], to: [1, 2] };
    expect(eventOpen(event, new Date(2026, 11, 31))).toBe(true);
    expect(eventOpen(event, new Date(2027, 0, 2))).toBe(true);
    expect(eventOpen(event, new Date(2027, 0, 3))).toBe(false);
    expect(eventOpen(event, new Date(2026, 11, 23))).toBe(false);
  });

  it('opens the New Year notes from 1 January 00:00 through the end of 31 January', () => {
    expect(eventOpen(NEW_YEAR, new Date(2026, 11, 31, 23, 59))).toBe(false);
    expect(eventOpen(NEW_YEAR, new Date(2027, 0, 1, 0, 0))).toBe(true);
    expect(eventOpen(NEW_YEAR, new Date(2027, 0, 31, 23, 59))).toBe(true);
    expect(eventOpen(NEW_YEAR, new Date(2027, 1, 1, 0, 0))).toBe(false);
  });

  it('draws every note alike and never the same one twice in a row', () => {
    expect(FORTUNES).toHaveLength(10);
    // One cookie in every ten one-cell fillers exactly, and never a long run without one.
    let cookies = 0, run = 0, longest = 0;
    for (let order = 0; order < 1000; order++) { if (fortuneSlot(order, 10)) { cookies++; run = 0; } else longest = Math.max(longest, ++run); if (order % 10 === 9) expect(cookies).toBe((order + 1) / 10); }
    expect(longest).toBeLessThanOrEqual(18);
    expect(fortuneSlot(3, 0)).toBe(false); expect(fortuneSlot(3, 100)).toBe(true);
    expect(Array.from({ length: 1000 }, (_, order) => fortuneSlot(order, 90)).filter(Boolean)).toHaveLength(900);
    // The year in a note is the new year it is read in, whichever January that is.
    expect(fortuneYear(new Date(2027, 0, 1))).toBe(2027);
    expect(fortuneYear(new Date(2028, 0, 31))).toBe(2028);
    expect(fortuneYear(new Date(2026, 11, 21))).toBe(2027);
    expect(fortuneText(1, new Date(2027, 0, 5))).toBe('2027년에는 축하할 일이 많을 거예요.');
    expect(fortuneText(9, new Date(2028, 0, 5))).toBe('“해볼까?”가 “해냈다!”로 바뀌는 2028!');
    for (let index = 0; index < FORTUNES.length; index++) expect(fortuneText(index)).not.toContain('{');
    let seed = 7;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const counts = new Array(FORTUNES.length).fill(0);
    let last: number | undefined, repeats = 0;
    for (let i = 0; i < 50000; i++) {
      const note = pickFortune(last, random);
      if (note === last) repeats++;
      counts[note]++; last = note;
    }
    expect(repeats).toBe(0);
    for (const count of counts) expect(Math.abs(count / 50000 - 0.1)).toBeLessThan(0.01);
  });
});
