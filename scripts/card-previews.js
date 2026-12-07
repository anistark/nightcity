// Records the short clips the landing page shows on each scene's card. The landing page plays a small GIF of a scene
// instead of running it, so a new scene needs these, and a scene whose look changes needs them recorded again.
// Each scene gets four files in its assets/images: card.gif for an ordinary card, card-wide.gif for a wide one, and
// card.webp and card-wide.webp, one still of each for viewers who prefer reduced motion.
//
//   just serve                                    in one terminal, then in another:
//   node scripts/card-previews.js                 every scene
//   node scripts/card-previews.js bonfire room    only these
//   node scripts/card-previews.js mandala --wait=40 --query="debug&done"
//
// --wait is how many seconds a scene runs before recording starts (20 by default), --query adds to the scene's
// address, and --only=card or --only=wide records one of the two. A scene is stepped a frame at a time with
// nightcity.step(), so the clip's timing is exact however long a screenshot takes, and the end of the clip fades into
// its start so the loop has no jump. It needs Chrome and ffmpeg. Set CHROME to the browser's path if it isn't found,
// and SITE if the site is served somewhere other than http://localhost:8765.
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

// Frames a second, seconds in the loop, and frames that fade the end into the start.
const FPS = 10, SECONDS = 3, FADE = 5;
// Width, height and the most bytes a clip should take. A scene where everything moves makes a heavy GIF, so the
// settings in TRIES are tried in turn until it fits: colours in the palette, frames a second, and how much it is
// smoothed over time.
const SIZES = { card: [480, 300, 500 * 1024], wide: [720, 258, 700 * 1024] };
const TRIES = [[64, 10, 6], [48, 10, 10], [32, 10, 16], [32, 5, 16]];
const args = process.argv.slice(2);
const flag = (name, d) => { const a = args.find(a => a.startsWith(`--${name}=`)); return a ? a.slice(name.length + 3) : d; };
const wait = Number(flag('wait', 20)), query = flag('query', ''), only = flag('only', '');
const site = (process.env.SITE || 'http://localhost:8765').replace(/\/$/, '');
const all = readdirSync('.').filter(d => existsSync(join(d, `${d}.11tydata.json`)) && [].concat(JSON.parse(readFileSync(join(d, `${d}.11tydata.json`), 'utf8')).tags || []).includes('scene'));
const scenes = args.filter(a => !a.startsWith('--'));
for (const s of scenes) if (!all.includes(s)) { console.error(`No scene called ${s}`); process.exit(1); }
const chrome = [process.env.CHROME, '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'].find(p => p && existsSync(p));
if (!chrome) { console.error('Chrome not found. Set CHROME to its path.'); process.exit(1); }
if (spawnSync('ffmpeg', ['-version']).status !== 0) { console.error('ffmpeg not found.'); process.exit(1); }

const sleep = ms => new Promise(r => setTimeout(r, ms));
const port = 9300 + Math.floor(Math.random() * 400), work = mkdtempSync(join(tmpdir(), 'card-previews-'));
const browser = spawn(chrome, ['--headless=new', '--hide-scrollbars', '--no-first-run', `--remote-debugging-port=${port}`, `--user-data-dir=${join(work, 'profile')}`, 'about:blank'], { stdio: 'ignore' });
// Chrome is still writing to its profile until it has gone, so wait for that before removing the folder.
const done = async code => {
  await new Promise(r => { browser.once('exit', r); browser.kill(); });
  rmSync(work, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  process.exit(code);
};

let ws;
for (let i = 0; i < 50 && !ws; i++) {
  try {
    const page = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(p => p.type === 'page');
    if (page) ws = new WebSocket(page.webSocketDebuggerUrl);
  } catch { /* Chrome is still starting. */ }
  if (!ws) await sleep(200);
}
if (!ws) { console.error('Chrome did not start.'); await done(1); }
await new Promise(r => { ws.onopen = r; });
let id = 0;
const waiting = {}, errors = [];
ws.onmessage = m => {
  const d = JSON.parse(m.data);
  if (d.id && waiting[d.id]) { waiting[d.id](d); delete waiting[d.id]; }
  else if (d.method === 'Runtime.exceptionThrown') errors.push(d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text);
};
const send = (method, params = {}) => new Promise(r => { waiting[++id] = r; ws.send(JSON.stringify({ id, method, params })); });
await send('Runtime.enable');
await send('Page.enable');
// The dev server reloads a page whenever a file changes, and these clips are files. Keep its reload script out.
await send('Network.enable');
await send('Network.setBlockedURLs', { urls: ['*/.11ty/*'] });

const frames = Math.round(FPS * SECONDS) + FADE, kb = f => `${Math.round(statSync(f).size / 1024)} KB`;
// Step the scene by one frame, then wait until the browser has shown it.
const step = `nightcity.step(${1 / FPS});new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))`;
for (const scene of scenes.length ? scenes : all) {
  for (const [name, [width, height, budget]] of Object.entries(SIZES)) {
    if (only && only !== name) continue;
    errors.length = 0;
    await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
    await send('Page.navigate', { url: `${site}/${scene}/embed/?q=high${query ? '&' + query : ''}` });
    await sleep(wait * 1000);
    for (let i = 0; i < frames; i++) {
      const r = await send('Runtime.evaluate', { expression: step, awaitPromise: true });
      const failed = r.error || r.result.exceptionDetails;
      if (failed) errors.push(failed.message || failed.exception?.description || failed.text);
      const shot = await send('Page.captureScreenshot', { format: 'png' });
      writeFileSync(join(work, `${String(i).padStart(3, '0')}.png`), Buffer.from(shot.result.data, 'base64'));
    }
    const base = join(scene, 'assets', 'images', name === 'card' ? 'card' : 'card-wide');
    const still = await send('Page.captureScreenshot', { format: 'webp', quality: 80 });
    writeFileSync(`${base}.webp`, Buffer.from(still.result.data, 'base64'));
    // The clip starts FADE frames in, and its last FADE frames fade into the first ones, which the loop then runs on from.
    // A GIF only stores the pixels that change, so a little smoothing over time and a steady dither keep it small.
    const cut = `[0:v]split[a][b];[a]trim=start_frame=${FADE},setpts=PTS-STARTPTS,fps=${FPS},settb=AVTB[m];[b]trim=end_frame=${FADE},setpts=PTS-STARTPTS,fps=${FPS},settb=AVTB[h];` +
      `[m][h]xfade=transition=fade:duration=${FADE / FPS}:offset=${(frames - 2 * FADE) / FPS}`;
    let used;
    for (used of TRIES) {
      const [colors, fps, smooth] = used;
      const filter = `${cut},hqdn3d=0:0:${smooth}:${smooth},fps=${fps},split[x][y];[x]palettegen=max_colors=${colors}[p];[y][p]paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle`;
      const ff = spawnSync('ffmpeg', ['-y', '-v', 'error', '-framerate', String(FPS), '-i', join(work, '%03d.png'), '-filter_complex', filter, '-loop', '0', `${base}.gif`], { encoding: 'utf8' });
      if (ff.status !== 0) { errors.push(ff.stderr.trim()); break; }
      if (statSync(`${base}.gif`).size <= budget) break;
    }
    console.log(`${base}.gif  ${width}x${height}  ${kb(`${base}.gif`)} at ${used[0]} colours and ${used[1]} fps, still ${kb(`${base}.webp`)}${errors.length ? '  ERROR ' + errors[0] : ''}`);
  }
}
ws.close();
await done(0);
