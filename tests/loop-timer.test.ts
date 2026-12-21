import { describe, expect, it } from 'vitest';
import { LOOP_TIMER_MAX, timerMinutes, timerText } from '../apps/play/src/loop-timer';

describe('loop timer', () => {
  it('sets up to three hours in five-minute steps from how far the knob is pulled', () => {
    expect(timerMinutes(0)).toBe(0);
    expect(timerMinutes(1)).toBe(LOOP_TIMER_MAX);
    expect(timerMinutes(2)).toBe(180);
    expect(timerMinutes(-1)).toBe(0);
    expect(timerMinutes(0.5)).toBe(90);
    expect(timerMinutes(0.14)).toBe(25);
  });
  it('writes the time left in hours and minutes', () => {
    expect(timerText(0)).toBe('');
    expect(timerText(20)).toBe('1분');
    expect(timerText(25 * 60)).toBe('25분');
    expect(timerText(60 * 60)).toBe('1시간');
    expect(timerText(90 * 60)).toBe('1시간 30분');
    expect(timerText(180 * 60)).toBe('3시간');
  });
});
