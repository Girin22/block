/**
 * A hidden timer for the loop (auto stacking), for falling asleep to the sound of it or for a pomodoro
 * (2026-12-21, an easter egg: seven quick taps on the pause screen's two-cell block picture show it,
 * seven on the one-cell picture hide it again; the device remembers which).
 *
 * It is a vertical slider under the loop switch, and works like an hourglass: pulling the knob down
 * sets the time (as far down as three hours, in steps of five minutes) and switches the loop on; while
 * the loop stacks, the knob climbs back up towards the switch, and when it arrives the loop goes off
 * and the game ends: paused and silent, and the Android app closes (main.ts). A loop switched on by
 * hand, with no time set, never ends the game.
 * Only time the loop spends stacking counts: not the pause screen, nor the app in the background.
 */
export interface LoopTimerHost {
  /** Whether the loop is stacking right now (on, not paused, the page on screen). */
  running(): boolean;
  /** A time was set: the loop is to be on. */
  begin(): void;
  /** The time is up: the loop goes off and the game ends. */
  expire(): void;
}

const SHOWN_KEY = 'bodobodo.loopTimer';
/** The longest time, and the step the knob snaps to, in minutes. */
export const LOOP_TIMER_MAX = 180, LOOP_TIMER_STEP = 5;
/** Quick taps that show or hide the slider, and the longest pause between two of them in milliseconds. */
export const SECRET_TAPS = 7, SECRET_GAP_MS = 600;

/** The time left as the slider writes it: '1시간 30분', '25분', or '1분' for anything under a minute. */
export function timerText(seconds: number) {
  if (seconds <= 0) return '';
  const minutes = Math.max(1, Math.ceil(seconds / 60)), hours = Math.floor(minutes / 60), rest = minutes % 60;
  return hours ? rest ? `${hours}시간 ${rest}분` : `${hours}시간` : `${rest}분`;
}
/** Minutes for a knob pulled `share` (0-1) of the way down, snapped to the step. */
export function timerMinutes(share: number) {
  return Math.round(Math.min(1, Math.max(0, share)) * LOOP_TIMER_MAX / LOOP_TIMER_STEP) * LOOP_TIMER_STEP;
}
/** Calls `done` once `element` has been tapped SECRET_TAPS times with no long pause between taps. */
export function onSecretTaps(element: HTMLElement, done: () => void) {
  let count = 0, last = 0;
  element.addEventListener('pointerdown', event => {
    count = event.timeStamp - last <= SECRET_GAP_MS ? count + 1 : 1; last = event.timeStamp;
    if (count >= SECRET_TAPS) { count = 0; done(); }
  });
}

export class LoopTimer {
  private root = document.createElement('div');
  private text: HTMLElement;
  /** Seconds left; 0 with no timer set. */
  private left = 0;
  private last = 0;
  private dragging = false;

  constructor(parent: HTMLElement, private host: LoopTimerHost) {
    this.root.id = 'loop-timer'; this.root.setAttribute('role', 'slider'); this.root.setAttribute('aria-label', '루프 시간');
    this.root.setAttribute('aria-orientation', 'vertical'); this.root.setAttribute('aria-valuemin', '0'); this.root.setAttribute('aria-valuemax', String(LOOP_TIMER_MAX));
    this.root.innerHTML = '<span class="loop-timer-track"><span class="loop-timer-sand"></span><span class="loop-timer-knob"></span></span><span class="loop-timer-text"></span>';
    this.text = this.root.querySelector<HTMLElement>('.loop-timer-text')!;
    try { this.root.hidden = localStorage.getItem(SHOWN_KEY) !== '1'; } catch { this.root.hidden = true; }
    parent.append(this.root);
    const pull = (event: PointerEvent) => {
      const track = this.root.querySelector<HTMLElement>('.loop-timer-track')!.getBoundingClientRect();
      const minutes = timerMinutes((event.clientY - track.top) / track.height);
      if (minutes * 60 === this.left) return;
      this.left = minutes * 60; this.show();
    };
    this.root.addEventListener('pointerdown', event => { event.preventDefault(); this.dragging = true; this.root.setPointerCapture(event.pointerId); pull(event); });
    this.root.addEventListener('pointermove', event => { if (this.dragging) pull(event); });
    const release = () => { if (!this.dragging) return; this.dragging = false; this.last = performance.now(); if (this.left > 0) this.host.begin(); };
    this.root.addEventListener('pointerup', release); this.root.addEventListener('pointercancel', release);
    window.setInterval(() => this.tick(), 1000);
    this.show();
  }
  get shown() { return !this.root.hidden; }
  /** Shows or hides the slider; hidden, it holds no time. */
  reveal(on: boolean) {
    if (on === this.shown) return;
    this.root.hidden = !on; this.dragging = false;
    if (!on) { this.left = 0; this.show(); }
    try { if (on) localStorage.setItem(SHOWN_KEY, '1'); else localStorage.removeItem(SHOWN_KEY); } catch { /* For this run only. */ }
  }
  private tick() {
    const now = performance.now(), passed = Math.min(2, (now - this.last) / 1000); this.last = now;
    // A timer that slept (the phone locked, the tab in the background) counts none of that time.
    if (this.left <= 0 || this.dragging || !this.host.running()) return;
    this.left = Math.max(0, this.left - passed); this.show();
    if (this.left <= 0) this.host.expire();
  }
  private show() {
    this.root.style.setProperty('--left', String(this.left / (LOOP_TIMER_MAX * 60)));
    this.root.classList.toggle('set', this.left > 0);
    this.root.setAttribute('aria-valuenow', String(Math.ceil(this.left / 60))); this.root.setAttribute('aria-valuetext', timerText(this.left) || '꺼짐');
    const text = timerText(this.left);
    if (this.text.textContent !== text) this.text.textContent = text;
  }
}
