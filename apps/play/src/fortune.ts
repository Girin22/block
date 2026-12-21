import cookieImage from '../../../assets/images/new-year/fortune-cookie.png?url';
import openImage from '../../../assets/images/new-year/fortune-cookie-open.png?url';
import { eventOpen, fortuneText, NEW_YEAR, pickFortune } from './events';
import { tileRandom } from './halloween';
import { tuning } from './tuning';

/**
 * New Year notes (1-31 January, every environment): a share of the one-cell fillers (tuning.fortuneChance,
 * 10% by default, the same in every environment) are not pavers but a fortune cookie lying in the open gap. A tap cracks it open, and the
 * note folded inside flies up and opens near the top of the screen with one of ten wishes on it, and the
 * game stands still until the player touches the screen again.
 *
 * The cookie is the picture its filler wears (see tileArtwork), whole or broken, so the saved image shows
 * each cookie as it is on screen.
 *
 * Which fillers are cookies is fixed by their place among the one-cell fillers, in the order they were
 * laid (2026-12-21). They are counted off in groups (of ten at 10%), and one place in each group, picked
 * by the group's number, is a cookie: one in ten exactly, and never a long run without one. Before, each
 * tile's id decided by itself, and a loop of pinwheels, whose fillers are every fifth tile, went thirty
 * gaps before its first cookie.
 */
let always = false;
/** Admin, preview and check builds show the cookies whatever the date. */
export function showFortunesAlways(on: boolean) { always = on; }
export const fortunesOpen = (date = new Date()) => always || eventOpen(NEW_YEAR, date);
/**
 * Whether the one-cell filler laid `order`-th (from 0) is a cookie at `percent`. Up to 50% the fillers are
 * counted off in groups of round(100 / percent) with one cookie in each; above it, the other way round,
 * with one plain filler in each group. (So a share that does not divide 100 is met only nearly.)
 */
export function fortuneSlot(order: number, percent: number) {
  if (percent <= 0) return false;
  if (percent >= 100) return true;
  const rare = percent <= 50, size = Math.max(2, Math.round(100 / (rare ? percent : 100 - percent))), group = Math.floor(order / size);
  return (order % size === Math.floor(tileRandom(group, 21) * size)) === rare;
}
type Filler = { id: number; white: boolean; w: number; h: number };
/** The board's tiles in the order they were laid (main.ts hands them over), and each one-cell filler's place among its kind. */
let tilesOf: () => readonly Filler[] = () => [];
export function fortuneTiles(tiles: () => readonly Filler[]) { tilesOf = tiles; }
let counted: readonly Filler[] | undefined, upTo = 0;
const places = new Map<number, number>();
function placeOf(id: number) {
  const tiles = tilesOf();
  // A new session has a new board: the count starts over.
  if (tiles !== counted || tiles.length < upTo) { counted = tiles; upTo = 0; places.clear(); }
  for (; upTo < tiles.length; upTo++) { const tile = tiles[upTo]; if (tile.white && tile.w + tile.h === 2) places.set(tile.id, places.size); }
  return places.get(id);
}
export function isFortuneTile(tile?: Filler) {
  if (!tile || !tile.white || tile.w + tile.h !== 2 || tuning.fortuneChance <= 0 || !fortunesOpen()) return false;
  const place = placeOf(tile.id);
  return place !== undefined && fortuneSlot(place, tuning.fortuneChance);
}

/** Cookies cracked this session, and the note each held. */
const opened = new Map<number, number>();
let lastNote: number | undefined;
export const fortuneNote = (id: number) => { const note = opened.get(id); return note === undefined ? undefined : fortuneText(note); };
/** Cracks a cookie and draws its note (never the one read just before). */
export function crackFortune(id: number) {
  const note = pickFortune(lastNote); lastNote = note; opened.set(id, note);
  return fortuneText(note);
}
/** Any note, for a preview or admin "show it now". */
export function anyFortune() { const note = pickFortune(lastNote); lastNote = note; return fortuneText(note); }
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

/** Milliseconds: the folded note flying up out of the cookie and opening into place, and how soon a touch may put it away. */
const FLY_MS = 460, UNROLL_MS = 620, GUARD_MS = 350;
/** Put away, the note goes back the way it came, this much faster than it came. */
const RETURN_RATE = 1.35;
/** What the game does around a note: it stands still while one is read. */
export interface FortuneHost {
  /** The paper starts to open, in seconds from now (for its sound). */
  unrolling?(inSeconds: number): void;
  /** A note is up: the game holds. */
  opened(): void;
  /** The note is put away: the game goes on. */
  closed(): void;
}
/**
 * The note itself: a strip of torn paper near the top of the screen, the wish written on it by hand. It
 * comes out of the cookie as a small folded slip, flies up and opens from the middle outward in one
 * piece (2026-12-21: before, a roll ran out to each end; the planner wanted it plainer). While it is up
 * the game stands still behind a light veil and the note stays until the player touches the screen
 * again, anywhere (before, it left by itself after six seconds with play going on under it). Then it
 * goes back the way it came, as if played backwards: it folds to the slip and flies down into its
 * cookie. Only one is shown at a time.
 */
export class FortuneNotes {
  private veil?: HTMLElement;
  /** The coming animations of the note on show, to be run backwards when it is put away. */
  private coming: Animation[] = [];
  constructor(private parent: HTMLElement, private host: FortuneHost) {}
  get reading() { return !!this.veil; }
  /** `from`: where the cookie is inside the parent, to come out of it; without it the note opens in place. */
  show(text: string, from?: { x: number; y: number }) {
    const held = this.reading;
    this.veil?.remove(); this.coming = [];
    // The veil takes the whole screen: it dims the game a little and takes the touch that puts the note away.
    const veil = document.createElement('div'); veil.className = 'fortune-veil';
    const note = document.createElement('div'); note.className = 'fortune-note'; note.setAttribute('role', 'status');
    // The paper's shadow follows its torn outline: the sheet is cut to it, and the paper around it casts the shadow and opens.
    note.innerHTML = '<div class="fortune-paper"><div class="fortune-sheet"><p></p></div></div>';
    const line = note.querySelector('p')!; line.textContent = text;
    note.querySelector<HTMLElement>('.fortune-sheet')!.style.clipPath = tornEdge();
    veil.append(note); this.parent.append(veil); this.veil = veil;
    // The wish is one line: if it is too long for the strip at the onboarding's size, it is written smaller until it fits.
    if (line.scrollWidth > line.clientWidth) line.style.fontSize = `${parseFloat(getComputedStyle(line).fontSize) * line.clientWidth / line.scrollWidth * 0.98}px`;
    const paper = note.querySelector<HTMLElement>('.fortune-paper')!;
    const box = note.getBoundingClientRect(), frame = this.parent.getBoundingClientRect(), half = box.width / 2;
    const dx = from ? from.x - (box.left - frame.left + half) : 0, dy = from ? from.y - (box.top - frame.top + box.height / 2) : 0;
    const total = (from ? FLY_MS : 0) + UNROLL_MS, folded = (from ? FLY_MS : 0) / total;
    const ease = 'cubic-bezier(.45,.05,.25,1)';
    this.host.unrolling?.((from ? FLY_MS : 0) / 1000);
    this.coming = [veil.animate([{ backgroundColor: 'transparent' }, {}, {}], { duration: total, easing: 'ease-out', fill: 'both' })];
    if (from) this.coming.push(note.animate([
      { transform: `translate(${dx}px,${dy}px) scale(.3) rotate(-14deg)`, opacity: 0 },
      { transform: `translate(${dx * 0.8}px,${dy * 0.8}px) scale(.38) rotate(-10deg)`, opacity: 1, offset: 0.12 },
      { transform: 'none', opacity: 1, offset: folded },
      { transform: 'none', opacity: 1 },
    ], { duration: total, easing: 'linear', fill: 'both' }));
    // (Shown in place, with no cookie to go back to, the folded slip simply fades.)
    else this.coming.push(note.animate([{ opacity: 0 }, { opacity: 1, offset: 0.25 }, { opacity: 1 }], { duration: total, fill: 'both' }));
    // Opening: the slip is the middle of the strip, and the rest of the paper is uncovered outward from it;
    // the writing comes up as the paper opens.
    const shut = 'inset(-14px 43% -14px 43%)', open = 'inset(-14px -14px -14px -14px)';
    this.coming.push(paper.animate([{ clipPath: shut }, { clipPath: shut, offset: folded, easing: ease }, { clipPath: open }], { duration: total, fill: 'both' }),
      line.animate([{ opacity: 0 }, { opacity: 0, offset: folded + (1 - folded) * 0.2 }, { opacity: 1 }], { duration: total, easing: 'ease-out', fill: 'both' }));
    // A touch anywhere puts the note away, once it has had a moment to be seen (not the tap that cracked the cookie).
    const since = performance.now();
    veil.addEventListener('pointerdown', event => { event.preventDefault(); event.stopPropagation(); if (performance.now() - since >= GUARD_MS && veil === this.veil) this.cancel(); });
    if (!held) this.host.opened();
  }
  /** Puts the note away (a touch, a pause, a new session): it goes back the way it came, and the game goes on. */
  cancel() {
    const veil = this.veil; if (!veil) return;
    const coming = this.coming, total = (coming[0]?.effect?.getTiming().duration as number | undefined) ?? 0;
    this.veil = undefined; this.coming = []; veil.style.pointerEvents = 'none';
    let left = 0;
    for (const animation of coming) {
      left = Math.max(left, Number(animation.currentTime ?? total));
      try { animation.playbackRate = -RETURN_RATE; animation.play(); } catch { /* Removed below all the same. */ }
    }
    window.setTimeout(() => veil.remove(), left / RETURN_RATE + 40);
    this.host.closed();
  }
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
