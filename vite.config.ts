import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { defineConfig, type Plugin } from 'vite';

/** Writes the list of built files into sw.js, so the service worker can store the whole game at install. */
function precache(): Plugin {
  let out = 'dist';
  return {
    name: 'krijt-precache',
    apply: 'build',
    configResolved(c) { out = c.build.outDir; },
    closeBundle() {
      const walk = (d: string): string[] => readdirSync(d, { withFileTypes: true }).flatMap(e => (e.isDirectory() ? walk(join(d, e.name)) : [join(d, e.name)]));
      const files = walk(out).map(f => relative(out, f).replaceAll('\\', '/')).filter(f => f !== 'sw.js' && !f.endsWith('.map')).sort();
      const hash = createHash('sha256');
      for (const f of files) hash.update(f).update(readFileSync(join(out, f)));
      const sw = join(out, 'sw.js');
      writeFileSync(sw, readFileSync(sw, 'utf8').replace('__VERSION__', hash.digest('hex').slice(0, 12)).replace("['__FILES__']", JSON.stringify(['./', ...files])));
    },
  };
}

// Relative base: the game works under /krijt/ on GitHub Pages and at any other path.
export default defineConfig({
  base: './',
  build: { target: 'es2022', chunkSizeWarningLimit: 900 },
  plugins: [precache()],
});
