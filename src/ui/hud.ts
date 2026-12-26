import type { SignKind } from '../contracts';
import type { Stick } from '../input/touch';
import type { InkPoint } from '../render/handwriting';
import { credits } from './credits';
import { CLOCK, EMPTY_MARK, HALF, ICON, round, SIGN_ICON, STICK, stick, TICK_MARK } from './icons';
import { FIELDS, type Settings } from './settings';

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, id: string, cls = '', html = ''): HTMLElementTagNameMap[K] => { const e = document.createElement(tag); if (id) e.id = id; if (cls) e.className = cls; e.innerHTML = html; return e; };

export interface HudEvents {
  rewind(on: boolean): void; hint(): void; freeze(): void; context(): void; sign(k: SignKind): void; back(): void; change(s: Settings): void; reset(): void;
  /** The menu opens or closes: the world waits meanwhile. */
  pause(open: boolean): void;
  /** Takes back the first half of an = that still waits. */
  cancelHalf(): void;
}
/** One line in the list of rooms. `chalk` is set once it is solved. */
export interface RoomRow { id: string; title: string; room: 0 | 1 | 2 | 3; open: boolean; here: boolean; record: number; chalk?: number; own?: boolean }
export interface MenuData { title: string; settings: Settings; rooms: RoomRow[]; offline: boolean; install: (() => void) | null; restart(): void; hint: (() => void) | null; go(id: string): void }
const ROOMS = ['The school', 'Negative Numbers', 'Equations', 'Powers'];
const NAMES: Record<SignKind, string> = { minus: 'Write minus', equals: 'Write equals', double: 'Write times two' };

export class Hud {
  private chalk = el('div', 'chalk'); private stickEl = { walk: el('div', 'stick-walk', 'stick', STICK.walk), look: el('div', 'stick-look', 'stick', STICK.look) };
  private menu = this.button('menu', 'Menu', ICON.menu); private hintB = this.button('hint-now', 'Give me a hint', ICON.hint); private rewindB = this.button('rewind', 'Rewind', ICON.rewind); private freezeB = this.button('freeze', 'Stop time', ICON.freeze); private contextB = this.button('context', 'Pick up', ICON.pick);
  private page = el('div', 'pageui', 'hidden'); private signs = el('div', 'signs'); private guessEl = el('div', 'guess'); private sayEl = el('div', 'say', 'hidden'); private backEl = el('div', 'rewound', 'hidden', CLOCK); private sheet: HTMLElement | null = null; private halfB = el('div', 'half', 'hidden', HALF);
  /** Open menu pages, the last one on top. */
  private pages: HTMLElement[] = [];
  private sayTimer = 0; private seen = { chalk: '', context: '', go: false, guess: '', half: false, back: '' };
  readonly debug = el('div', 'debug', 'hidden');

  constructor(private readonly root: HTMLElement, private readonly on: HudEvents) {
    const back = this.button('back', 'Back', ICON.back);
    this.page.append(el('div', 'edge'), this.signs, back, this.guessEl);
    this.sayEl.setAttribute('role', 'status'); this.contextB.classList.add('hidden'); { const x = el('button', 'half-back'); x.setAttribute('aria-label', 'Take back the first half'); this.tap(x, () => on.cancelHalf()); this.halfB.append(x); }
    root.append(this.chalk, this.stickEl.walk, this.stickEl.look, this.menu, this.hintB, this.rewindB, this.freezeB, this.contextB, this.halfB, this.page, this.sayEl, this.backEl, this.debug);
    this.tap(this.freezeB, () => on.freeze()); this.tap(this.contextB, () => on.context()); this.tap(back, () => on.back()); this.tap(this.menu, () => this.on.pause(true)); this.tap(this.hintB, () => on.hint());
    const hold = (v: boolean) => (e: Event): void => { e.preventDefault(); this.rewindB.classList.toggle('held', v); on.rewind(v); };
    this.rewindB.addEventListener('pointerdown', hold(true)); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) this.rewindB.addEventListener(n, hold(false));
    this.rewindB.addEventListener('contextmenu', e => e.preventDefault());
  }
  private button(id: string, label: string, icon: string): HTMLButtonElement { const b = el('button', id, 'round', round(icon)); b.setAttribute('aria-label', label); return b; }
  private tap(b: HTMLElement, f: () => void): void { b.addEventListener('click', e => { e.preventDefault(); f(); }); }

  setSigns(kinds: SignKind[]): void {
    this.signs.replaceChildren(...kinds.map(k => { const b = this.button(`sign-${k}`, NAMES[k], SIGN_ICON[k]); this.tap(b, () => this.on.sign(k)); return b; }));
  }
  /** What is on screen: walking, writing, or nothing. */
  mode(m: 'play' | 'write' | 'none'): void {
    for (const e of [this.stickEl.walk, this.stickEl.look, this.menu, this.hintB, this.rewindB, this.freezeB]) e.classList.toggle('hidden', m !== 'play');
    this.chalk.classList.toggle('hidden', m === 'none'); if (m !== 'play') this.context(null);
    this.halfB.style.display = m === 'play' ? '' : 'none'; this.page.classList.toggle('hidden', m !== 'write'); if (m !== 'write') this.guess(null, false);
  }
  /** The button for a hint, as long as there is something to find. */
  hints(on: boolean): void { this.hintB.style.display = on ? '' : 'none'; }
  setChalk(left: number, total: number): void { const k = `${left}/${total}`; if (k === this.seen.chalk) return; this.seen.chalk = k; this.root.style.setProperty('--sticks', `${total}`); this.chalk.innerHTML = Array.from({ length: total }, (_, i) => stick(i < left)).join(''); this.chalk.setAttribute('aria-label', `${left} of ${total} pieces of chalk left`); }
  noChalk(): void { this.chalk.classList.remove('pulse'); void this.chalk.offsetWidth; this.chalk.classList.add('pulse'); }
  frozen(on: boolean): void { if (on === this.seen.go) return; this.seen.go = on; this.freezeB.classList.toggle('go', on); this.freezeB.innerHTML = round(on ? ICON.go : ICON.freeze); this.freezeB.setAttribute('aria-label', on ? 'Let time run' : 'Stop time'); }
  context(a: 'pick' | 'drop' | 'use' | null): void { const k = a ?? ''; if (k === this.seen.context) return; this.seen.context = k; this.contextB.classList.toggle('hidden', !a); if (a) { this.contextB.innerHTML = round(ICON[a]); this.contextB.setAttribute('aria-label', { pick: 'Pick up', drop: 'Put down', use: 'Use' }[a]); } }
  /** An = waits for its other side: a slip of paper says so, and the = button stands out. */
  waiting(on: boolean): void { if (on === this.seen.half) return; this.seen.half = on; this.halfB.classList.toggle('hidden', !on); this.signs.classList.toggle('half', on); }
  /** While you rewind: how much time you have taken back, and whether there is any left. Null puts the clock away. */
  rewound(ticks: number | null, left: number): void {
    const s = Math.floor((ticks ?? 0) / 60), k = ticks === null ? '' : left ? `${s} s back` : 'The start'; if (ticks !== null) this.backEl.querySelector('.hand')!.setAttribute('transform', `rotate(${-ticks / 10})`);
    if (k === this.seen.back) return; this.seen.back = k; this.backEl.classList.toggle('hidden', !k); if (k) this.backEl.querySelector('span')!.textContent = k;
  }
  /** The middles of the two sticks on the screen. */
  sticks(): Record<Stick, { x: number; y: number }> { const at = (e: HTMLElement): { x: number; y: number } => { const b = e.getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; }; return { walk: at(this.stickEl.walk), look: at(this.stickEl.look) }; }
  stick(which: Stick, dx: number, dy: number): void { const e = this.stickEl[which]; e.classList.toggle('held', !!(dx || dy)); e.querySelector<SVGElement>('.knob')!.style.transform = `translate(${dx * 0.7}px,${dy * 0.7}px)`; }
  guess(k: SignKind | null, waiting: boolean): void {
    const key = `${k}${waiting}`; if (key === this.seen.guess) return; this.seen.guess = key;
    this.guessEl.classList.remove('on'); if (!k) return;
    this.guessEl.innerHTML = `<svg viewBox="0 0 100 60">${`<g transform="translate(-4 0)">${SIGN_ICON[k]}</g>`}${waiting ? '<circle cx="78" cy="30" r="20" transform="rotate(-90 78 30)"/>' : ''}</svg>`;
    void this.guessEl.offsetWidth; this.guessEl.classList.add('on');
  }
  say(text: string, seconds = 3.6): void { this.sayEl.textContent = text; this.sayEl.classList.remove('hidden'); clearTimeout(this.sayTimer); this.sayTimer = window.setTimeout(() => this.sayEl.classList.add('hidden'), seconds * 1000); }
  hush(): void { this.sayEl.classList.add('hidden'); }

  title(resume: boolean, go: () => void): void {
    const s = el('div', 'title', 'sheet', `<h1>Krijt</h1><p>${resume ? 'The chalk is where you left it.' : 'Somebody left a piece of chalk.'}</p>`), b = el('button', 'start', 'word', resume ? 'Go on' : 'Pick it up');
    s.append(b); this.show(s); this.tap(b, () => { this.clear(); go(); });
  }
  result(o: { title: string; used: number; record: number; grade: string; note: string; own?: boolean }, buttons: [string, () => void][]): void {
    const s = el('div', 'result', 'sheet');
    const h = el('h2', '', '', ''); h.textContent = o.title;
    const t = el('div', '', 'tally', Array.from({ length: Math.max(o.used, o.record) }, (_, i) => stick(i < o.used)).join('')), p = el('p', '', '', ''), g = el('p', '', 'grade', ''), n = el('p', '', '', '');
    p.textContent = `Chalk used: ${o.used}. Best known: ${o.record}.`; g.textContent = `“${o.grade}”`; n.textContent = [o.own ? 'Solved your own way.' : '', o.note].filter(Boolean).join(' ');
    const row = el('div', ''); for (const [name, f] of buttons) { const b = el('button', '', 'word', name); this.tap(b, () => { this.clear(); f(); }); row.append(b); }
    s.append(h, t, p, g, n, row); this.show(s);
  }
  private show(s: HTMLElement): void { this.sheet?.remove(); this.sheet = s; this.root.append(s); }
  clear(): void { const s = this.sheet; this.sheet = null; if (s) { s.style.pointerEvents = 'none'; s.style.opacity = '0'; setTimeout(() => s.remove(), 500); } }

  // ------------------------------------------------------------ the menu
  get menuOpen(): number { return this.pages.length; }
  /** Closes the top page. False when nothing is open. */
  back(): boolean {
    const p = this.pages.pop(); if (!p) return false;
    p.remove(); if (!this.pages.length) this.on.pause(false); else this.pages.at(-1)!.querySelector('button')?.focus({ preventScroll: true });
    return true;
  }
  closeMenu(): void { while (this.back()); }
  private open(id: string, title: string): HTMLElement { const s = el('div', id, 'sheet paged'), h = el('h2', ''); h.textContent = title; s.setAttribute('role', 'dialog'); s.setAttribute('aria-label', title); s.append(h); this.pages.push(s); this.root.append(s); return s; }
  private word(id: string, text: string, f: () => void): HTMLButtonElement { const b = el('button', id, 'word'); b.textContent = text; this.tap(b, f); return b; }
  /** Asks a second time in the same button, for what cannot be undone. */
  private sure(id: string, text: string, again: string, f: () => void): HTMLButtonElement { let sure = 0; const b: HTMLButtonElement = this.word(id, text, () => { if (sure) { clearTimeout(sure); f(); return; } b.textContent = again; sure = window.setTimeout(() => { sure = 0; b.textContent = text; }, 4000); }); return b; }

  openMenu(d: MenuData): void {
    const s = this.open('menu-page', d.title), list = el('div', '', 'words');
    list.append(this.word('resume', 'Back to the room', () => this.back())); if (d.hint) { const f = d.hint; list.append(this.word('hint', 'Give me a hint', () => { this.closeMenu(); f(); })); }
    list.append(this.word('rooms-open', 'Rooms', () => this.rooms(d)), this.word('settings-open', 'Settings', () => this.settings(d.settings)), this.sure('restart', 'Start this room again', 'Everything back? Tap again', () => { this.closeMenu(); d.restart(); }));
    if (d.install) { const f = d.install, b = this.word('install', 'Put it on your home screen', () => { b.remove(); f(); }); list.append(b); }
    s.append(list); if (d.offline) { const p = el('p', '', 'small'); p.textContent = 'Saved on this phone. Works without internet.'; s.append(p); }
  }
  private rooms(d: MenuData): void {
    const s = this.open('rooms', 'Rooms'), grid = el('div', '', 'classes');
    for (const n of [1, 2, 3, 0] as const) {
      const rows = d.rooms.filter(r => r.room === n); if (!rows.length) continue;
      const box = el('section', ''), h = el('h3', ''); h.textContent = ROOMS[n]!; box.append(h);
      for (const r of rows) {
        const b = el('button', `room-${r.id}`, 'room', r.chalk === undefined ? EMPTY_MARK : TICK_MARK), t = el('span', '', 'name'), c = el('span', '', 'note'); t.textContent = r.open ? r.title : '…'; b.disabled = !r.open; if (r.here) b.setAttribute('aria-current', 'true');
        c.textContent = r.chalk === undefined ? (r.here ? 'you are here' : '') : `chalk ${r.chalk}, best ${Math.min(r.record, r.chalk)}${r.own ? ', your way' : ''}`;
        if (!r.open) b.setAttribute('aria-label', 'Not open yet'); b.append(t, c); this.tap(b, () => { this.closeMenu(); if (!r.here || r.chalk !== undefined) d.go(r.id); }); box.append(b);
      }
      grid.append(box);
    }
    s.append(grid, this.word('rooms-back', 'Back', () => this.back()));
  }
  private settings(s: Settings): void {
    const sheet = this.open('settings', 'Settings'), rows = el('div', '', 'rows');
    for (const f of FIELDS) {
      const l = el('label', ''), i = el('input', `set-${f.k}`); l.append(f.name, i);
      if (f.kind === 'range') { i.type = 'range'; i.min = `${f.min}`; i.max = `${f.max}`; i.step = `${f.step}`; i.value = `${s[f.k]}`; } else { i.type = 'checkbox'; i.checked = !!s[f.k]; }
      i.addEventListener('input', () => { (s as unknown as Record<string, unknown>)[f.k] = f.kind === 'range' ? +i.value : i.checked; this.on.change(s); });
      rows.append(l);
    }
    const foot = el('div', ''); foot.append(this.word('done', 'Back', () => this.back()), this.sure('wipe', 'Wipe all progress', 'Really? Tap again', () => this.on.reset()));
    sheet.append(rows, foot);
  }
  /** The end of the game. `hands` is everything the player wrote, oldest first. */
  credits(hands: { strokes: InkPoint[][] }[], calm: boolean, done: () => void): void { this.hush(); this.sheet?.remove(); this.sheet = credits(this.root, hands, { calm, done: () => { this.clear(); done(); } }); }
}
