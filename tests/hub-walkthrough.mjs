// Headless Chrome walkthrough of the arcade: the hub intro, the in-screen menu and its views, exit/unplug,
// paging, and the way back from every game (Swing, Chess, Hop, Snake, Lanes). Screenshots go to ../screenshots/ (git-ignored).
//
//   node tests/hub-walkthrough.mjs [path-to-chrome]
//
// Needs Node 22+ (built-in WebSocket) and Chrome or Edge. Prints one line per check and exits 1 on any failure.
import { spawn } from 'node:child_process';
import { writeFileSync, mkdirSync, readFileSync, existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const shots = join(root, 'screenshots');
const work = join(tmpdir(), 'claude-arcade-test');
const chrome = process.argv[2] || [
  'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium',
].find(existsSync);
if (!chrome) { console.error('Chrome not found: pass its path as the first argument'); process.exit(2); }
rmSync(shots, { recursive: true, force: true }); mkdirSync(shots, { recursive: true }); mkdirSync(work, { recursive: true });

const port = 9335;
const proc = spawn(chrome, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${join(work, 'profile')}`, '--no-first-run', 'about:blank'], { stdio: 'ignore' });
const sleep = ms => new Promise(r => setTimeout(r, ms));
let targets;
for (let i = 0; i < 50 && !targets; i++) { try { targets = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); } catch { await sleep(200); } }
const ws = new WebSocket(targets.find(t => t.type === 'page').webSocketDebuggerUrl);
await new Promise(r => ws.addEventListener('open', r));
let id = 0; const pending = new Map(); const errors = [];
ws.addEventListener('message', ev => {
  const m = JSON.parse(ev.data);
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
  if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
  if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push(m.params.args.map(a => a.value).join(' '));
});
const send = (method, params = {}) => new Promise(r => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const js = async expr => { const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true }); if (r.result.exceptionDetails) throw new Error(expr + ' -> ' + r.result.exceptionDetails.text); return r.result.result.value; };
const shot = async name => { const r = await send('Page.captureScreenshot', { format: 'png' }); writeFileSync(join(shots, `${name}.png`), Buffer.from(r.result.data, 'base64')); return r.result.data; };
const click = async (x, y) => { for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) await send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 }); };
const KEYS = { Escape: 27, Enter: 13, Tab: 9, ArrowDown: 40, ArrowUp: 38, ArrowLeft: 37, ArrowRight: 39 };
const key = async k => { for (const type of ['rawKeyDown', 'keyUp']) await send('Input.dispatchKeyEvent', { type, key: k, code: k, windowsVirtualKeyCode: KEYS[k] }); };
const center = async sel => JSON.parse(await js(`(()=>{const r=document.querySelector(${JSON.stringify(sel)}).getBoundingClientRect();return JSON.stringify({x:r.left+r.width/2,y:r.top+r.height/2})})()`));
const go = async (u, w = 1280, h = 800, reduced = false) => {
  await send('Page.navigate', { url: 'about:blank' }); await sleep(150);
  await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false });
  await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: reduced ? 'reduce' : 'no-preference' }] });
  await send('Page.navigate', { url: u }); await sleep(900);
};
const state = () => js(`document.body.dataset.state`);
const view = () => js(`[...document.querySelectorAll('.view')].find(s => !s.hidden)?.dataset.view`);
const focused = () => js(`(document.activeElement.getAttribute('aria-label') || document.activeElement.textContent || '').trim()`);
let failed = 0;
const check = (name, ok, detail = '') => { if (!ok) failed++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? '  (' + detail + ')' : ''}`); };
const plugIn = async () => { const c = await center('#plug .plug-body'); await click(c.x, c.y); };

await send('Page.enable'); await send('Runtime.enable');
const url = pathToFileURL(join(root, 'index.html')).href;

// --- desktop: plug in, the menu is on the screen, zoom
await go(url);
await shot('01-unplugged');
const glassAspect = await js(`(()=>{const r=document.getElementById('glass').getBoundingClientRect();return r.width/r.height})()`);
check('CRT matches the window aspect', Math.abs(glassAspect - 1280 / 800) < 0.02, glassAspect.toFixed(3));
await plugIn(); await sleep(1500); await shot('02-powered-menu-on-screen');
check('powered: terminal visible on the screen', await state() === 'powering' && await js(`getComputedStyle(tv).opacity`) === '1');
await sleep(1000); await shot('03-zooming');
await sleep(1300); await shot('04-zoomed-main');
check('zoomed into the main menu', await state() === 'zoomed' && await view() === 'main' && (await focused()).includes('start'));

// --- start: grid, arrows, previews, locked slot
await key('Enter'); await sleep(300); await shot('05-games');
check('start opens the game select', await view() === 'games');
check('page 1/2: only next lit', await js(`prev.getAttribute('aria-disabled') + next.getAttribute('aria-disabled')`) === 'truefalse');
const fa = await shot('06-games-frame-a'); await sleep(400); const fb = await shot('06-games-frame-b');
check('previews animate', fa !== fb);
check('chess box is listed second', (await js(`document.querySelectorAll('.box.game')[1]?.textContent || ''`)).includes('claude-chess'));
check('hop box is listed third', (await js(`document.querySelectorAll('.box.game')[2]?.textContent || ''`)).includes('claude-hop'));
check('snake box is listed fourth', (await js(`document.querySelectorAll('.box.game')[3]?.textContent || ''`)).includes('claude-snake'));
// slot 5 (lanes) is the first on page 2 (paging keeps the row); slot 6 is the first empty one
await key('ArrowRight'); await key('ArrowRight'); await sleep(150);
check('arrow keys turn the page at the edge', (await js('pageinfo.textContent')).startsWith('page 2/2') && (await focused()).startsWith('claude-lanes'));
await shot('06b-games-page2');
await key('ArrowRight'); await key('Enter'); await sleep(150); await shot('07-denied');
check('locked slot is denied', (await js(`deny.textContent`)).includes('slot-06: Permission denied'));
await key('ArrowLeft'); check('arrow keys move the selection', (await focused()).startsWith('claude-lanes'));

// --- settings + back
await key('Escape'); await sleep(100); await key('ArrowDown'); await key('Enter'); await sleep(200); await shot('08-settings');
check('settings placeholder opens', await view() === 'settings');
await key('Escape'); await sleep(100);
check('esc goes back to main', await view() === 'main');

// --- exit / red close / screen click / unplug / replug
let c = await center('.row[data-act=exit]'); await click(c.x, c.y); await sleep(1700); await shot('09-exited-cabinet-on');
check('exit zooms out with the cabinet still on', await state() === 'on');
c = await center('#screenBtn'); await click(c.x, c.y); await sleep(1700);
check('clicking the screen zooms back in', await state() === 'zoomed');
c = await center('#close'); await click(c.x, c.y); await sleep(1700);
check('red close light exits to the cabinet', await state() === 'on');
await plugIn(); await sleep(250); await shot('10-unplugging'); await sleep(900); await shot('11-off-again');
check('pulling the plug powers off', await state() === 'off');
await plugIn(); await sleep(4300);
check('plugging in again works', await state() === 'zoomed' && (await focused()).includes('start'));
await key('Enter'); await sleep(200); c = await center('.box.game'); await click(c.x, c.y); await sleep(900);
check('the Swing box opens the game', (await js('location.pathname')).endsWith('claude-swing/index.html'));

// --- back from Claude Swing: red close light, and the exit menu row
await shot('12-swing-menu');
c = await center('.bar .close'); await click(c.x, c.y); await sleep(900);
check('Swing red close returns to the game select', (await js('location.hash')) === '#games' && await view() === 'games' && await state() === 'zoomed');
await shot('13-back-at-game-select');
await go(pathToFileURL(join(root, 'claude-swing', 'index.html')).href);
for (let i = 0; i < 4; i++) await key('ArrowDown');
await shot('14-swing-exit-row');
await key('Enter'); await sleep(900);
check('Swing exit row returns to the game select', (await js('location.hash')) === '#games' && await view() === 'games');

// --- Claude Chess: opens from its box; red close, exit row and esc all lead back
await key('ArrowRight'); await key('Enter'); await sleep(900);
check('the Chess box opens the game', (await js('location.pathname')).endsWith('claude-chess/index.html'));
await shot('14b-chess-menu');
c = await center('.bar .close'); await click(c.x, c.y); await sleep(900);
check('Chess red close returns to the game select', (await js('location.hash')) === '#games' && await view() === 'games');
const chessUrl = pathToFileURL(join(root, 'claude-chess', 'index.html')).href;
await go(chessUrl);
for (let i = 0; i < 6; i++) await key('ArrowDown');
await key('Enter'); await sleep(900);
check('Chess exit row returns to the game select', (await js('location.hash')) === '#games' && await view() === 'games');
await go(chessUrl); await key('Escape'); await sleep(900);
check('Chess esc on the menu returns to the game select', (await js('location.hash')) === '#games');
// --- Claude Hop: opens from its box; red close, exit row and esc all lead back
await go(url + '#games'); await key('ArrowDown'); await key('Enter'); await sleep(900);
check('the Hop box opens the game', (await js('location.pathname')).endsWith('claude-hop/index.html'));
await shot('14c-hop-menu');
c = await center('.bar .close'); await click(c.x, c.y); await sleep(900);
check('Hop red close returns to the game select', (await js('location.hash')) === '#games' && await view() === 'games');
const hopUrl = pathToFileURL(join(root, 'claude-hop', 'index.html')).href;
await go(hopUrl);
for (let i = 0; i < 3; i++) await key('ArrowDown');
await key('Enter'); await sleep(900);
check('Hop exit row returns to the game select', (await js('location.hash')) === '#games' && await view() === 'games');
await go(hopUrl); await key('Escape'); await sleep(900);
check('Hop esc on the menu returns to the game select', (await js('location.hash')) === '#games');
// --- Claude Snake (page 1, slot 4) and Claude Lanes (page 2, slot 5): open, red close, exit row, esc
for (const [name, dir, keys, rows] of [['snake', 'claude-snake', ['ArrowDown', 'ArrowRight'], 4], ['lanes', 'claude-lanes', ['ArrowRight', 'ArrowRight'], 3]]) {
  const Name = name[0].toUpperCase() + name.slice(1);
  await go(url + '#games'); for (const k of keys) await key(k); await key('Enter'); await sleep(900);
  check(`the ${Name} box opens the game`, (await js('location.pathname')).endsWith(`${dir}/index.html`));
  await shot(`14-${name}-menu`);
  c = await center('.bar .close'); await click(c.x, c.y); await sleep(900);
  check(`${Name} red close returns to the game select`, (await js('location.hash')) === '#games' && await view() === 'games');
  const gameUrl = pathToFileURL(join(root, dir, 'index.html')).href;
  await go(gameUrl); for (let i = 0; i < rows; i++) await key('ArrowDown');
  await key('Enter'); await sleep(900);
  check(`${Name} exit row returns to the game select`, (await js('location.hash')) === '#games' && await view() === 'games');
  await go(gameUrl); await key('Escape'); await sleep(900);
  check(`${Name} esc on the menu returns to the game select`, (await js('location.hash')) === '#games');
}
await go(chessUrl + '?perft'); await sleep(6000);
check('Chess move generator passes perft', await js('window.perftResult') === true);

// --- portrait, reduced motion, skip, #menu
await go(url, 390, 844);
await shot('15-portrait-unplugged');
const pAspect = await js(`(()=>{const r=document.getElementById('glass').getBoundingClientRect();return r.width/r.height})()`);
check('portrait CRT matches the window aspect', Math.abs(pAspect - 390 / 844) < 0.02, pAspect.toFixed(3));
await plugIn(); await sleep(4000); await shot('16-portrait-zoomed');
await key('Enter'); await sleep(400); await shot('17-portrait-games');
check('portrait reaches the game select', await view() === 'games');
await go(url, 1280, 800, true); await plugIn(); await sleep(700);
check('reduced motion skips the zoom', await state() === 'zoomed');
await go(url); await plugIn(); await sleep(800); await key('Escape'); await sleep(200);
check('esc skips the intro', await state() === 'zoomed');
await go(url + '#menu'); check('#menu starts zoomed in', await state() === 'zoomed' && await view() === 'main');

// --- paging with the page buttons (5 games: 2 pages)
await go(url + '#games');
c = await center('#next'); await click(c.x, c.y); await sleep(300);
check('next button: page 2/2, only prev lit', await js(`prev.getAttribute('aria-disabled') + next.getAttribute('aria-disabled')`) === 'falsetrue');
await shot('18-paged-p2');
c = await center('#prev'); await click(c.x, c.y); await sleep(200);
check('prev button: back to page 1/2', (await js('pageinfo.textContent')).startsWith('page 1/2'));

check('no console errors', errors.length === 0, errors.join(' | '));
console.log(`\n${failed ? failed + ' check(s) failed' : 'all checks passed'}; screenshots in ${shots}`);
ws.close(); proc.kill(); process.exit(failed ? 1 : 0);
