/**
 * Seasonal environments that join the pause screen's picker for a few days, then step out again. The
 * window is read from the device's own date, so an event ships ahead in an update and opens by itself.
 */
export interface SeasonalEvent {
  /** First and last day shown, as [month, day] in the device's local time (both inclusive). */
  from: [number, number];
  to: [number, number];
}

export const HALLOWEEN: SeasonalEvent = { from: [10, 24], to: [11, 2] };
/** Winter: snow from 25 November (the planner moved it up from 1 December, 2026-11-22) to the end of February (the 29th in a leap year). */
export const CHRISTMAS: SeasonalEvent = { from: [11, 25], to: [2, 29] };

/** New Year notes (2027-01): fortune cookies among the one-cell fillers, 1 January 00:00 to the end of 31 January. */
export const NEW_YEAR: SeasonalEvent = { from: [1, 1], to: [1, 31] };
/** What the cookies' notes say, each as likely as the others (the planner's list, 2026-12-19). */
export const FORTUNES = [
  '영감으로 가득한 한 해가 될 예정이에요!',
  '2027년에는 축하할 일이 많을 거예요.',
  '머릿속 아이디어가 하나둘 현실이 될 거예요.',
  '차근차근 쌓은 노력이 결실이 됩니다.',
  '평범한 하루에서 반짝이는 영감을 줍게 됩니다.',
  '망설였던 그 일, 2027년엔 Why not?',
  '처음 해보는 일에서 가장 큰 재미를 찾게 될 거예요.',
  '소소한 행복이 꽉 찬 한 해가 될 예정이에요.',
  '안 될 이유보다 해볼 이유가 더 많은 해!',
  '“해볼까?”가 “해냈다!”로 바뀌는 2027!',
] as const;
/**
 * A note for a cookie: any of them alike, except that the one just read is not drawn twice in a row
 * (each still comes up one time in ten over many cookies).
 */
export function pickFortune(last?: number, random: () => number = Math.random) {
  if (last === undefined || last < 0 || last >= FORTUNES.length) return Math.floor(random() * FORTUNES.length) % FORTUNES.length;
  return (last + 1 + Math.floor(random() * (FORTUNES.length - 1)) % (FORTUNES.length - 1)) % FORTUNES.length;
}

/** Whether the snow ducks wear Santa hats on this date: Christmas Eve and Christmas Day only. */
export function santaDay(date = new Date()) {
  return date.getMonth() === 11 && (date.getDate() === 24 || date.getDate() === 25);
}

/** The winter a date belongs to, named by the year it began in: January and February count with the year before. */
export function winterOf(date = new Date()) { return date.getMonth() >= 6 ? date.getFullYear() : date.getFullYear() - 1; }

/** Whether the event is open on this date. A window may run across the new year. */
export function eventOpen(event: SeasonalEvent, date = new Date()) {
  const day = (date.getMonth() + 1) * 100 + date.getDate();
  const from = event.from[0] * 100 + event.from[1], to = event.to[0] * 100 + event.to[1];
  return from <= to ? day >= from && day <= to : day >= from || day <= to;
}
