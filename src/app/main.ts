import '@fontsource/caveat/latin-700.css';
import '../ui/ui.css';
import { Game } from './game';

declare global { interface Window { krijt?: Game } }

async function main(): Promise<void> {
  // The boards are drawn with this font, so it has to be there first.
  await document.fonts.load('700 40px Caveat').catch(() => []);
  const game = new Game(document.getElementById('c') as HTMLCanvasElement, document.getElementById('ui')!);
  if (game.q.has('debug')) window.krijt = game;
  if ('serviceWorker' in navigator && import.meta.env.PROD) void navigator.serviceWorker.register('sw.js').catch(() => undefined);
}
void main();
