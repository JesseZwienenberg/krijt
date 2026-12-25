import './coach.css';

const FINGER = '<svg class="hand" viewBox="0 0 64 76" aria-hidden="true"><path d="M13 7C14 1 22 1 23 7L25 31C29 26 36 27 37 32C41 28 47 30 48 35C53 32 58 36 57 42L55 58C53 69 46 74 36 74C26 74 21 69 16 61L4 44C1 38 8 34 12 39L16 43Z"/></svg>';
const RING = '<svg viewBox="0 0 96 96" aria-hidden="true"><g class="ring"><path class="halo" d="M50 8C75 9 89 27 87 50C85 74 69 88 46 87C22 86 8 70 9 46C10 24 26 9 53 9"/><path stroke-width="4" d="M50 8C75 9 89 27 87 50C85 74 69 88 46 87C22 86 8 70 9 46C10 24 26 9 53 9"/></g></svg>';
/** Points down at the middle of the mark. */
const ARROW = '<svg viewBox="0 0 96 96" aria-hidden="true"><g class="point"><path class="halo" d="M48 -22L47 34M30 17L47 37L66 16"/><path stroke-width="5" d="M48 -22L47 34M30 17L47 37L66 16"/></g></svg>';

/** `mark`: a ring with a finger, or an arrow that points at it. `turn` is the direction of the arrow in degrees, 0 is down. */
export interface Coaching { id: string; text: string; title?: string; low?: boolean; hand?: 'walk' | 'look' | 'stroke'; mark?: { x: number; y: number; kind: 'tap' | 'ring' | 'arrow'; turn: number } }

/** Draws what the guide says. It never catches a touch. */
export class Coach {
  private el = document.createElement('div'); private card = document.createElement('div'); private mark = document.createElement('div'); private hands = document.createElement('div'); private seen = { id: '', kind: '' };
  constructor(root: HTMLElement) {
    this.el.id = 'coach'; this.el.className = 'hidden'; this.card.className = 'card'; this.card.setAttribute('role', 'status'); this.mark.className = 'mark';
    this.el.append(this.hands, this.mark, this.card); root.append(this.el);
  }
  show(c: Coaching | null, slip = false): void {
    this.el.classList.toggle('hidden', !c); this.el.classList.toggle('slip', slip); this.el.classList.toggle('low', !!c?.low); if (!c) { this.seen.id = ''; return; }
    if (c.id !== this.seen.id) {
      this.seen.id = c.id; this.card.textContent = c.text; if (c.title) { const t = document.createElement('b'); t.textContent = c.title; this.card.prepend(t); } this.card.classList.remove('new'); void this.card.offsetWidth; this.card.classList.add('new');
      this.hands.innerHTML = c.hand ? (c.hand === 'stroke' ? '<svg class="trail" viewBox="0 0 154 12"><path d="M4 7L150 5"/></svg>' : '') + FINGER.replace('class="hand"', `class="hand ${c.hand}"`) : '';
    }
    const m = c.mark, kind = m?.kind ?? ''; if (kind !== this.seen.kind) { this.seen.kind = kind; this.mark.innerHTML = kind === 'arrow' ? ARROW : kind ? RING + (kind === 'tap' ? FINGER : '') : ''; }
    if (m) this.mark.style.transform = `translate(${m.x.toFixed(1)}px,${m.y.toFixed(1)}px) rotate(${m.turn.toFixed(1)}deg)`;
  }
}
