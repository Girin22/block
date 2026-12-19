import { describe, expect, it } from 'vitest';
import { WIDTH } from '../packages/play-core';
import { CHRISTMAS, eventOpen, santaDay, winterOf } from '../apps/play/src/events';
import { SANTA_SHARE, santaShare } from '../apps/play/src/duck';
import { coverDepth, GAIT, planWalk } from '../apps/play/src/snow';

function random(seed: number) {
  return () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 0x100000000; };
}

describe('winter event', () => {
  it('is open from the first of December to the end of February', () => {
    expect(eventOpen(CHRISTMAS, new Date(2026, 10, 24, 23, 59))).toBe(false);
    expect(eventOpen(CHRISTMAS, new Date(2026, 10, 25))).toBe(true);
    expect(eventOpen(CHRISTMAS, new Date(2026, 11, 1))).toBe(true);
    expect(eventOpen(CHRISTMAS, new Date(2026, 11, 25))).toBe(true);
    expect(eventOpen(CHRISTMAS, new Date(2027, 0, 15))).toBe(true);
    expect(eventOpen(CHRISTMAS, new Date(2027, 1, 28, 23, 59))).toBe(true);
    expect(eventOpen(CHRISTMAS, new Date(2028, 1, 29))).toBe(true);
    expect(eventOpen(CHRISTMAS, new Date(2027, 2, 1))).toBe(false);
  });
});

describe('snow cover', () => {
  it('builds from bare to full with what has fallen since the cell was cleared', () => {
    expect(coverDepth(3, 3)).toBe(0);
    expect(coverDepth(3.4, 3)).toBeCloseTo(0.4);
    expect(coverDepth(9, 3)).toBe(1);
    expect(coverDepth(2, 3)).toBe(0);
  });
});

describe('animal tracks', () => {
  {
    it('the dog crosses the whole view, one print after another, paws alternating', () => {
      for (let seed = 1; seed <= 50; seed++) {
        const steps = planWalk(10, 20, random(Math.imul(seed, 2654435761) >>> 0)), gait = GAIT;
        expect(steps.length).toBeGreaterThan(4);
        // In at one edge of the view and out at another: a wall, or the top or bottom on a diagonal.
        const first = steps[0], last = steps[steps.length - 1];
        for (const end of [first, last]) expect(end.x < 1.5 || end.x > WIDTH - 1.5 || end.y < 11.5 || end.y > 28.5).toBe(true);
        for (let i = 1; i < steps.length; i++) {
          expect(steps[i].at).toBeGreaterThan(steps[i - 1].at);
          // Successive prints are a step apart, give or take the swing from one foot to the other.
          const distance = Math.hypot(steps[i].x - steps[i - 1].x, steps[i].y - steps[i - 1].y);
          expect(distance).toBeGreaterThan(gait.step * 0.7);
          expect(distance).toBeLessThan(gait.step + gait.side * 2.2);
        }
      }
    });
    it('crosses level on some walks and on a diagonal on others', () => {
      let level = 0, diagonal = 0;
      for (let seed = 1; seed <= 100; seed++) {
        // Seeds spread apart: neighbouring ones give this generator nearly the same first number.
        const steps = planWalk(10, 20, random(Math.imul(seed, 2654435761) >>> 0)), first = steps[0], last = steps[steps.length - 1];
        const slope = Math.abs((last.y - first.y) / (last.x - first.x));
        if (slope < 0.3) level++; else if (slope > 0.45) diagonal++;
      }
      expect(level).toBeGreaterThan(25);
      expect(diagonal).toBeGreaterThan(25);
    });
    it('passes through a low band of pavers, level or diagonal', () => {
      for (let seed = 1; seed <= 50; seed++) {
        const steps = planWalk(10, 3, random(Math.imul(seed, 2654435761) >>> 0));
        expect(steps.length).toBeGreaterThan(3);
        // Every walk leaves prints inside the band itself, not only around it.
        expect(steps.some(step => step.y >= 10 && step.y < 13 && step.x >= 0 && step.x < WIDTH)).toBe(true);
        for (const step of steps) { expect(step.y).toBeGreaterThan(7.6); expect(step.y).toBeLessThan(15.4); }
      }
    });
  }
  it('counts January and February with the winter that began the year before', () => {
    expect(winterOf(new Date(2026, 10, 25))).toBe(2026);
    expect(winterOf(new Date(2027, 1, 28))).toBe(2026);
    expect(winterOf(new Date(2027, 10, 25))).toBe(2027);
  });
  it('gives about one duck in ten a Santa hat, the same ducks every time', () => {
    let hats = 0;
    for (let id = 1; id <= 5000; id++) if (santaShare(id) < SANTA_SHARE) hats++;
    expect(hats).toBeGreaterThan(400); expect(hats).toBeLessThan(600);
    // Neighbouring tiles are not all alike: within any run of forty there is a mix.
    let longest = 0, run = 0;
    for (let id = 1; id <= 5000; id++) { run = santaShare(id) < SANTA_SHARE ? run + 1 : 0; longest = Math.max(longest, run); }
    expect(longest).toBeLessThan(6);
    expect(santaShare(123)).toBe(santaShare(123));
  });
  it('puts Santa hats on the snow ducks on Christmas Eve and Christmas Day only', () => {
    expect(santaDay(new Date(2026, 11, 24))).toBe(true);
    expect(santaDay(new Date(2026, 11, 25, 23, 59))).toBe(true);
    expect(santaDay(new Date(2026, 11, 23))).toBe(false);
    expect(santaDay(new Date(2026, 11, 26))).toBe(false);
    expect(santaDay(new Date(2027, 0, 24))).toBe(false);
  });
});
