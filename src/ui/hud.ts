import type { SignKind } from '../contracts';
import { ICON, round, SIGN_ICON, stick } from './icons';
import { FIELDS, type Settings } from './settings';

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, id: string, cls = '', html = ''): HTMLElementTagNameMap[K] => { const e = document.createElement(tag); if (id) e.id = id; if (cls) e.className = cls; e.innerHTML = html; return e; };

export interface HudEvents {
  rewind(on: boolean): void; freeze(): void; context(): void; sign(k: SignKind): void; back(): void; settings(open: boolean): void; change(s: Settings): void; reset(): void;
}

export class Hud {
  private chalk = el('div', 'chalk'); private knob: SVGElement; private stickEl = el('div', 'stick', 'hidden', '<svg viewBox="-62 -62 124 124"><path d="M0 -57C34 -58 57 -33 56 1C55 33 32 57 -2 56C-34 55 -57 32 -56 -2C-55 -34 -31 -57 4 -57" stroke-width="2"/><circle class="knob" r="22" stroke-width="2.4"/></svg>');
  private menu = this.button('menu', 'Settings', ICON.menu); private rewindB = this.button('rewind', 'Rewind', ICON.rewind); private freezeB = this.button('freeze', 'Stop time', ICON.freeze); private contextB = this.button('context', 'Pick up', ICON.pick);
  private page = el('div', 'pageui', 'hidden'); private signs = el('div', 'signs'); private guessEl = el('div', 'guess'); private sayEl = el('div', 'say', 'hidden'); private sheet: HTMLElement | null = null;
  private sayTimer = 0; private seen = { chalk: '', context: '', go: false, guess: '' };
  readonly debug = el('div', 'debug', 'hidden');

  constructor(private readonly root: HTMLElement, private readonly on: HudEvents) {
    this.knob = this.stickEl.querySelector('.knob')!;
    const back = this.button('back', 'Back', ICON.back);
    this.page.append(this.signs, back, this.guessEl);
    this.sayEl.setAttribute('role', 'status'); this.contextB.classList.add('hidden');
    root.append(this.chalk, this.stickEl, this.menu, this.rewindB, this.freezeB, this.contextB, this.page, this.sayEl, this.debug);
    this.tap(this.freezeB, () => on.freeze()); this.tap(this.contextB, () => on.context()); this.tap(back, () => on.back()); this.tap(this.menu, () => on.settings(true));
    const hold = (v: boolean) => (e: Event): void => { e.preventDefault(); this.rewindB.classList.toggle('held', v); on.rewind(v); };
    this.rewindB.addEventListener('pointerdown', hold(true)); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) this.rewindB.addEventListener(n, hold(false));
    this.rewindB.addEventListener('contextmenu', e => e.preventDefault());
  }
  private button(id: string, label: string, icon: string): HTMLButtonElement { const b = el('button', id, 'round', round(icon)); b.setAttribute('aria-label', label); return b; }
  private tap(b: HTMLElement, f: () => void): void { b.addEventListener('click', e => { e.preventDefault(); f(); }); }

  setSigns(kinds: SignKind[]): void {
    this.signs.replaceChildren(...kinds.map(k => { const b = this.button(`sign-${k}`, k, SIGN_ICON[k]); this.tap(b, () => this.on.sign(k)); return b; }));
  }
  /** What is on screen: walking, writing, or nothing. */
  mode(m: 'play' | 'write' | 'none'): void {
    for (const e of [this.menu, this.rewindB, this.freezeB]) e.classList.toggle('hidden', m !== 'play');
    this.chalk.classList.toggle('hidden', m === 'none'); if (m !== 'play') this.context(null);
    this.page.classList.toggle('hidden', m !== 'write'); if (m !== 'write') this.guess(null, false);
  }
  setChalk(left: number, total: number): void { const k = `${left}/${total}`; if (k === this.seen.chalk) return; this.seen.chalk = k; this.chalk.innerHTML = Array.from({ length: total }, (_, i) => stick(i < left)).join(''); this.chalk.setAttribute('aria-label', `${left} of ${total} pieces of chalk left`); }
  noChalk(): void { this.chalk.classList.remove('pulse'); void this.chalk.offsetWidth; this.chalk.classList.add('pulse'); }
  frozen(on: boolean): void { if (on === this.seen.go) return; this.seen.go = on; this.freezeB.classList.toggle('go', on); this.freezeB.innerHTML = round(on ? ICON.go : ICON.freeze); this.freezeB.setAttribute('aria-label', on ? 'Let time run' : 'Stop time'); }
  context(a: 'pick' | 'drop' | 'use' | null): void { const k = a ?? ''; if (k === this.seen.context) return; this.seen.context = k; this.contextB.classList.toggle('hidden', !a); if (a) { this.contextB.innerHTML = round(ICON[a]); this.contextB.setAttribute('aria-label', { pick: 'Pick up', drop: 'Put down', use: 'Use' }[a]); } }
  stick(s: { x: number; y: number; dx: number; dy: number } | null): void { this.stickEl.classList.toggle('hidden', !s); if (s) { this.stickEl.style.transform = `translate(${s.x}px,${s.y}px)`; this.knob.setAttribute('transform', `translate(${s.dx * 0.8} ${s.dy * 0.8})`); } }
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
  result(o: { title: string; used: number; record: number; grade: string; note: string }, buttons: [string, () => void][]): void {
    const s = el('div', 'result', 'sheet');
    const h = el('h2', '', '', ''); h.textContent = o.title;
    const t = el('div', '', 'tally', Array.from({ length: Math.max(o.used, o.record) }, (_, i) => stick(i < o.used)).join('')), p = el('p', '', '', ''), g = el('p', '', 'grade', ''), n = el('p', '', '', '');
    p.textContent = `Chalk used: ${o.used}. Best known: ${o.record}.`; g.textContent = `“${o.grade}”`; n.textContent = o.note;
    const row = el('div', ''); for (const [name, f] of buttons) { const b = el('button', '', 'word', name); this.tap(b, () => { this.clear(); f(); }); row.append(b); }
    s.append(h, t, p, g, n, row); this.show(s);
  }
  private show(s: HTMLElement): void { this.sheet?.remove(); this.sheet = s; this.root.append(s); }
  clear(): void { const s = this.sheet; this.sheet = null; if (s) { s.style.pointerEvents = 'none'; s.style.opacity = '0'; setTimeout(() => s.remove(), 500); } }

  settings(s: Settings): void {
    const sheet = el('div', 'settings', 'sheet', '<h2>Settings</h2>'), rows = el('div', '', 'rows');
    for (const f of FIELDS) {
      const l = el('label', ''), i = el('input', `set-${f.k}`); l.append(f.name, i);
      if (f.kind === 'range') { i.type = 'range'; i.min = `${f.min}`; i.max = `${f.max}`; i.step = `${f.step}`; i.value = `${s[f.k]}`; } else { i.type = 'checkbox'; i.checked = !!s[f.k]; }
      i.addEventListener('input', () => { (s as unknown as Record<string, unknown>)[f.k] = f.kind === 'range' ? +i.value : i.checked; this.on.change(s); });
      rows.append(l);
    }
    const done = el('button', 'done', 'word', 'Back to the room'), wipe = el('button', 'wipe', 'word', 'Wipe all progress'), foot = el('div', ''); let sure = false;
    this.tap(done, () => { sheet.remove(); this.on.settings(false); });
    this.tap(wipe, () => { if (sure) this.on.reset(); else { sure = true; wipe.textContent = 'Really? Tap again'; } });
    foot.append(done, wipe); sheet.append(rows, foot); this.root.append(sheet);
  }
}
