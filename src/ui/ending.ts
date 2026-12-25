/** The last lines on the board, written by a hand that nobody sees. A tap does not hurry it. */
export function ending(root: HTMLElement, lines: readonly { text: string; after: number }[], o: { scribble(seconds: number): void; done(): void }): void {
  const sheet = document.createElement('div'), board = document.createElement('div'); sheet.id = 'ending'; sheet.className = 'sheet'; board.className = 'slate'; board.setAttribute('role', 'status'); sheet.append(board); root.append(sheet);
  let at = 0.9;
  for (const { text, after } of lines) {
    const p = document.createElement('p'), long = text.length * 0.075; p.textContent = text; p.style.transition = `clip-path ${long}s linear`; board.append(p);
    setTimeout(() => { p.classList.add('on'); o.scribble(long); }, at * 1000); at += long + after;
  }
  setTimeout(() => { sheet.style.opacity = '0'; setTimeout(() => sheet.remove(), 600); o.done(); }, at * 1000);
}
