import cookieImage from '../../../assets/images/new-year/fortune-cookie.png?url';
import openImage from '../../../assets/images/new-year/fortune-cookie-open.png?url';
import { eventOpen, FORTUNES, NEW_YEAR, pickFortune } from './events';
import { tileRandom } from './halloween';
import { tuning } from './tuning';

/**
 * New Year notes (1-31 January, every environment): a share of the one-cell fillers (tuning.fortuneChance,
 * 12% by default; tuning.fortuneChanceChristmas, 4%, in the winter environment) are not pavers but a fortune cookie lying in the open gap. A tap cracks it open, and the
 * rolled note inside flies up and unrolls near the top of the screen with one of ten wishes on it.
 *
 * The cookie is the picture its filler wears (see tileArtwork), whole or broken, so the saved image shows
 * each cookie as it is on screen. Which fillers are cookies is fixed by the tile's id.
 */
let always = false;
/** Whether the winter environment is on: it has a share of its own (every gap there is one cell, so there are many more). */
let winter = () => false;
export function fortuneWinter(is: () => boolean) { winter = is; }
/** The share of one-cell fillers that are cookies here, in percent. */
export const fortuneShare = () => winter() ? tuning.fortuneChanceChristmas : tuning.fortuneChance;
/** Admin, preview and check builds show the cookies whatever the date. */
export function showFortunesAlways(on: boolean) { always = on; }
export const fortunesOpen = (date = new Date()) => always || eventOpen(NEW_YEAR, date);
export function isFortuneTile(tile?: { id: number; white: boolean; w: number; h: number }) {
  return !!tile && tile.white && tile.w + tile.h === 2 && fortuneShare() > 0 && fortunesOpen() && tileRandom(tile.id, 21) * 100 < fortuneShare();
}

/** Cookies cracked this session, and the note each held. */
const opened = new Map<number, number>();
let lastNote: number | undefined;
export const fortuneNote = (id: number) => { const note = opened.get(id); return note === undefined ? undefined : FORTUNES[note]; };
/** Cracks a cookie and draws its note (never the one read just before). */
export function crackFortune(id: number) {
  const note = pickFortune(lastNote); lastNote = note; opened.set(id, note);
  return FORTUNES[note];
}
/** Any note, for a preview or admin "show it now". */
export function anyFortune() { const note = pickFortune(lastNote); lastNote = note; return FORTUNES[note]; }
/** A new session bakes every cookie whole again. */
export function resetFortunes() { opened.clear(); }

let art: { whole: string; open: string } | undefined;
let preparing: Promise<void> | undefined;
/** Draws the two pictures once; until they are ready the cookie fillers stay plain. */
export function prepareFortunes() {
  return preparing ??= Promise.all([cookieImage, openImage].map(url => new Promise<HTMLImageElement | undefined>(resolve => {
    const image = new Image();
    image.onload = () => resolve(image); image.onerror = () => resolve(undefined);
    image.src = url;
  }))).then(([whole, open]) => { if (whole && open) art = { whole: cookiePicture(whole, whole), open: cookiePicture(open, whole) }; });
}
/** The picture a one-cell filler wears if it is a cookie, or nothing (not a cookie, out of season, or not drawn yet). */
export function fortuneArt(tile: { id: number; white: boolean; w: number; h: number }) {
  if (!art || !isFortuneTile(tile)) return undefined;
  return opened.has(tile.id) ? art.open : art.whole;
}

/** The filler's picture is a square this many pixels wide, a cell and its bleed (TILE_BLEED 0.18). */
const SIZE = 350, CELL = SIZE / 1.18;
/** The whole cookie's width in cells; the broken one is drawn at the same scale, so the halves keep its size. */
const COOKIE = 0.76;
/**
 * The cookie in the middle of its open gap, a soft shadow under it falling to the lower left like the
 * pavers'. `scale` is the whole cookie's picture, which sets the size for both.
 */
function cookiePicture(image: HTMLImageElement, scale: HTMLImageElement) {
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = SIZE;
  const context = canvas.getContext('2d')!;
  const factor = COOKIE * CELL / scale.naturalWidth, width = image.naturalWidth * factor, height = image.naturalHeight * factor;
  const left = (SIZE - width) / 2, top = SIZE / 2 - height / 2 - 4;
  context.save(); context.translate(SIZE / 2 - 12, top + height * 0.86); context.scale(1, 0.32);
  const shade = context.createRadialGradient(0, 0, 0, 0, 0, width * 0.5);
  shade.addColorStop(0, 'rgba(0,0,0,0.42)'); shade.addColorStop(1, 'rgba(0,0,0,0)');
  context.fillStyle = shade; context.beginPath(); context.arc(0, 0, width * 0.5, 0, Math.PI * 2); context.fill();
  context.restore();
  context.imageSmoothingQuality = 'high'; context.drawImage(image, left, top, width, height);
  return canvas.toDataURL('image/png');
}

/**
 * The cookie breaking: crumbs spring out of it and fade. `x`, `y` are its centre inside `parent` in CSS
 * pixels, `cell` one board cell's width.
 */
export function crumble(parent: HTMLElement, x: number, y: number, cell: number) {
  const burst = document.createElement('div'); burst.className = 'fortune-crumbs'; burst.setAttribute('aria-hidden', 'true');
  burst.style.left = `${x}px`; burst.style.top = `${y}px`;
  for (let i = 0; i < 9; i++) {
    const crumb = document.createElement('span');
    const turn = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.5, reach = cell * (0.35 + Math.random() * 0.45), size = cell * (0.05 + Math.random() * 0.06);
    crumb.style.cssText = `width:${size}px;height:${size * (0.7 + Math.random() * 0.5)}px;--dx:${Math.cos(turn) * reach}px;--dy:${Math.sin(turn) * reach + cell * 0.45}px;--spin:${(Math.random() - 0.5) * 400}deg;--from:${Math.random() * 90}deg;animation-delay:${Math.random() * 60}ms`;
    burst.append(crumb);
  }
  parent.append(burst);
  window.setTimeout(() => burst.remove(), 900);
}

/** Milliseconds: the rolled note flying up out of the cookie, then unrolling into place. */
const FLY_MS = 460, UNROLL_MS = 620, LEAVE_MS = 520;
/**
 * The note itself: a strip of torn paper near the top of the screen (below the block waiting to fall),
 * the wish written on it by hand. It comes out of the cookie rolled up, flies up and unrolls from the
 * middle outward, rests for tuning.fortuneHold seconds and lifts away. It never takes a touch: play
 * goes on under it. Only one is shown at a time.
 */
export class FortuneNotes {
  private note?: HTMLElement;
  private leaving = 0;
  /** `unrolling` is told when the paper starts to unroll, in seconds from now (for its sound). */
  constructor(private parent: HTMLElement, private unrolling?: (inSeconds: number) => void) {}
  /** `from`: where the cookie is inside the parent, to come out of it; without it the note unrolls in place. */
  show(text: string, from?: { x: number; y: number }) {
    this.remove();
    const note = document.createElement('div'); note.className = 'fortune-note'; note.setAttribute('role', 'status');
    // The paper's shadow follows its torn outline: the sheet is cut to it, the paper around it casts the shadow and unrolls.
    note.innerHTML = '<div class="fortune-paper"><div class="fortune-sheet"><p></p></div></div><span class="fortune-roll"></span><span class="fortune-roll"></span>';
    const line = note.querySelector('p')!; line.textContent = text;
    note.querySelector<HTMLElement>('.fortune-sheet')!.style.clipPath = tornEdge();
    this.parent.append(note); this.note = note;
    // The wish is one line: if it is too long for the strip at the onboarding's size, it is written smaller until it fits.
    if (line.scrollWidth > line.clientWidth) line.style.fontSize = `${parseFloat(getComputedStyle(line).fontSize) * line.clientWidth / line.scrollWidth * 0.98}px`;
    const paper = note.querySelector<HTMLElement>('.fortune-paper')!, [left, right] = Array.from(note.querySelectorAll<HTMLElement>('.fortune-roll'));
    const box = note.getBoundingClientRect(), frame = this.parent.getBoundingClientRect(), half = box.width / 2;
    const dx = from ? from.x - (box.left - frame.left + half) : 0, dy = from ? from.y - (box.top - frame.top + box.height / 2) : 0;
    const total = (from ? FLY_MS : 0) + UNROLL_MS, rolled = (from ? FLY_MS : 0) / total;
    const ease = 'cubic-bezier(.3,.7,.3,1)';
    this.unrolling?.((from ? FLY_MS : 0) / 1000);
    if (from) note.animate([
      { transform: `translate(${dx}px,${dy}px) scale(.3) rotate(-14deg)`, opacity: 0 },
      { transform: `translate(${dx * 0.8}px,${dy * 0.8}px) scale(.38) rotate(-10deg)`, opacity: 1, offset: 0.12 },
      { transform: 'none', opacity: 1, offset: rolled },
      { transform: 'none', opacity: 1 },
    ], { duration: total, easing: 'linear', fill: 'backwards' });
    // Unrolling: the paper is uncovered from the middle while a roll runs out to each end and is used up there.
    const shut = 'inset(-14px 50% -14px 50%)', open = 'inset(-14px -14px -14px -14px)';
    paper.animate([{ clipPath: shut }, { clipPath: shut, offset: rolled, easing: ease }, { clipPath: open }], { duration: total, fill: 'backwards' });
    for (const [roll, side] of [[left, -1], [right, 1]] as const) roll.animate([
      { transform: 'translateX(0)', opacity: 1 },
      { transform: 'translateX(0)', opacity: 1, offset: rolled, easing: ease },
      { transform: `translateX(${side * (half - 4)}px) scaleX(.75)`, opacity: 1, offset: rolled + (1 - rolled) * 0.88 },
      { transform: `translateX(${side * half}px) scaleX(.3)`, opacity: 0 },
    ], { duration: total, fill: 'forwards' });
    this.leaving = window.setTimeout(() => this.cancel(), total + tuning.fortuneHold * 1000);
  }
  /** Lifts the note away (a pause, a new session, its time up). */
  cancel() {
    const note = this.note; if (!note) return;
    clearTimeout(this.leaving); this.note = undefined;
    note.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(-10px)' }], { duration: LEAVE_MS, easing: 'ease-in', fill: 'forwards' });
    window.setTimeout(() => note.remove(), LEAVE_MS);
  }
  private remove() { clearTimeout(this.leaving); this.note?.remove(); this.note = undefined; }
}

/** A clip outline with torn top and bottom edges and slightly ragged ends, different for every note. */
function tornEdge() {
  const points: string[] = [], N = 34, tear = () => (Math.random() * 4.5 + (Math.random() < 0.2 ? 2 : 0)).toFixed(1);
  for (let i = 0; i <= N; i++) points.push(`${(i / N * 100).toFixed(2)}% ${tear()}px`);
  for (let i = 1; i < 5; i++) points.push(`calc(100% - ${(Math.random() * 2.5).toFixed(1)}px) ${i * 20}%`);
  for (let i = N; i >= 0; i--) points.push(`${(i / N * 100).toFixed(2)}% calc(100% - ${tear()}px)`);
  for (let i = 4; i > 0; i--) points.push(`${(Math.random() * 2.5).toFixed(1)}px ${i * 20}%`);
  return `polygon(${points.join(',')})`;
}
