import { spawn } from 'node:child_process';
import { availableParallelism } from 'node:os';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { LevelData } from '../../src/contracts';
import { LEVELS as ROOMS, PLACES } from '../../src/content';
import { Pilot } from '../../src/content/pilot';
import { SOLUTIONS } from '../../src/content/solutions';
import { search, type Limits, type Found } from './search';
import { IDEAS } from './ideas';

/**
 * npm run solve [-- level …]      searches the levels in parallel, and keeps the results in tools/solver/results.
 * npm run solve -- --report       writes PUZZLES.md from those results.
 * TICKS and SEEDS change how far each question is searched. Results do not depend on the speed of the machine.
 */
export interface Question { name: string; limits: Limits; /** What we hope to hear. */ want: boolean }
export interface Answer { name: string; want: boolean; cells: number; ticks: number; found: Omit<Found, 'moves'>[] }
const LEVELS = [...ROOMS, PLACES.find(p => p.id === 'finale')!];
const TICKS = Number(process.env.TICKS ?? 6e6), SEEDS = Number(process.env.SEEDS ?? 2), OUT = new URL('../tools/solver/results/', import.meta.url);

export function questions(l: LevelData): Question[] {
  const q: Question[] = [{ name: `with all ${l.chalk} chalk`, limits: {}, want: true }];
  if (l.record < l.chalk) q.push({ name: `with ${l.record} chalk`, limits: { chalk: l.record }, want: true });
  if (l.record > 0) q.push({ name: `with ${l.record - 1} chalk`, limits: { chalk: l.record - 1 }, want: false });
  for (const i of IDEAS[l.id]?.needs ?? []) q.push({ name: i.name, limits: i.limits, want: false });
  for (const b of IDEAS[l.id]?.objects ?? []) q.push({ name: `without the ${b}`, limits: { without: [b] }, want: false });
  return q;
}

/** PUZZLES.md, from the answers. */
function report(): string {
  const n = (x: number): string => x.toLocaleString('en-GB'), out = [`# Puzzles

What the solver says about every room. It is written by \`npm run solve -- --report\`; do not edit it by hand.

The solver explores a room without knowing the idea. A way out that it finds is real: it is replayed from the start, and shortened. "No way out" means that it did not find one in the number of situations given, which makes one very unlikely and does not prove that there is none. It starts at the entrance, and also at every point along our own solutions. A situation is a different combination of places (to 0.8 m), signs, sizes and mechanisms.
`];
  for (const l of LEVELS) {
    const i = IDEAS[l.id]; out.push(`## ${l.title}\n\n\`${l.id}\`. ${l.chalk} chalk, record ${l.record}. ${i?.idea ?? ''}\n`, '| Question | Answer | Situations |', '|---|---|---|');
    const ways = new Map<string, Omit<Found, 'moves'>>();
    questions(l).forEach((q, k) => {
      const got: Answer[] = []; for (let s = 1; s <= SEEDS; s++) try { got.push(JSON.parse(readFileSync(file(l.id, k, s), 'utf8')) as Answer); } catch { /* not asked yet */ }
      const f = got.flatMap(a => a.found); if (q.want) for (const x of f) { const old = ways.get(x.key); if (!old || old.ticks > x.ticks) ways.set(x.key, x); }
      out.push(`| Can you get out ${q.name}? | ${!got.length ? 'not asked' : f.length ? `${q.want ? 'Yes' : '**Yes**'}${q.want ? '' : `: ${f[0]!.key}`}` : q.want ? '**Not found**' : 'No way out found'} | ${n(got.reduce((a, b) => a + b.cells, 0))} |`);
    });
    const list = [...ways.values()].sort((a, b) => a.peak - b.peak || a.ticks - b.ticks).slice(0, 5);
    if (list.length) out.push('', 'Ways out:', '', ...list.map(f => `- ${f.peak} chalk, about ${Math.round(f.ticks / 60)} s of walking and waiting: ${f.key}`));
    if (i?.kept) out.push('', i.kept);
    out.push('');
  }
  return out.join('\n');
}

const args = process.argv.slice(2), file = (l: string, q: number, seed: number): URL => new URL(`${l}.${q}.${seed}.json`, OUT);
if (args[0] === '--one') {
  const [, id, q, seed] = args, l = LEVELS.find(x => x.id === id)!, ask = questions(l)[Number(q)]!;
  const r = search(l, { seed: Number(seed), ticks: TICKS, limits: ask.limits, along: SOLUTIONS.filter(x => x.level === id).map(x => { const p = new Pilot(l); x.play(p); return p.time.record(); }) });
  mkdirSync(OUT, { recursive: true });
  writeFileSync(file(id!, Number(q), Number(seed)), JSON.stringify({ name: ask.name, want: ask.want, cells: r.cells, ticks: r.ticks, found: r.found.sort((a, b) => a.key.length - b.key.length).slice(0, 12) }));
} else if (args[0] === '--list') for (const l of LEVELS) console.log(l.id, questions(l).map(q => q.name).join(' | '));
else if (args[0] === '--report') writeFileSync(new URL('../PUZZLES.md', import.meta.url), report());
else {
  const jobs = LEVELS.filter(l => !args.length || args.includes(l.id)).flatMap(l => questions(l).flatMap((_, q) => Array.from({ length: SEEDS }, (_, i) => [l.id, q, i + 1] as const)));
  const work = async (): Promise<void> => {
    for (let j = jobs.shift(); j; j = jobs.shift()) {
      const [id, q, seed] = j;
      await new Promise<void>(done => spawn(process.execPath, [fileURLToPath(import.meta.url), '--one', id, String(q), String(seed)], { stdio: 'inherit' }).on('exit', () => done()));
      try { const a = JSON.parse(readFileSync(file(id, q, seed), 'utf8')) as Answer; console.log(`${a.found.length > 0 === a.want ? 'ok ' : '** '} ${id} ${a.name} #${seed}: ${a.cells} situations, ${a.found.map(f => f.key).slice(0, 6).join(' | ') || 'no way out'}`); } catch { console.log(`** ${id} ${q} #${seed} failed`); }
    }
  };
  await Promise.all(Array.from({ length: Math.max(1, availableParallelism() - 1) }, work));
}
