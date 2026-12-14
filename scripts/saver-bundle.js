// Builds the files a screen saver carries: every scene's embed page and assets, the shared runtime, a list of the
// scenes and a launcher page, in screensaver/build/web/. The Mac and Linux savers serve these from their own
// nightcity:// address, so a scene runs offline and never touches the live site.
//
//   node scripts/saver-bundle.js            build the site, then the bundle
//   node scripts/saver-bundle.js --no-build  use the _site/ already there
//
// The launcher is index.html?scene=basketball-court, Half Court when no scene is given, or ?scene=shuffle for a different scene each time, and it
// passes ?salt=n on, the display's number, so each display gets its own seed.
import { execSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const SITE = '_site', OUT = 'screensaver/build/web';

if (!process.argv.includes('--no-build')) execSync('npx @11ty/eleventy --quiet', { stdio: 'inherit' });
if (!existsSync(SITE)) throw new Error('No _site/ to bundle. Run without --no-build.');

// Scenes, newest first, from each scene folder's data file, the same files the landing page is built from.
const scenes = readdirSync('.').filter(d => existsSync(join(d, `${d}.11tydata.json`))).map(folder => {
  const data = JSON.parse(readFileSync(join(folder, `${folder}.11tydata.json`), 'utf8'));
  return { folder, title: data.title, description: data.description, order: data.order };
}).filter(s => existsSync(join(SITE, s.folder, 'embed', 'index.html'))).sort((a, b) => b.order - a.order);
if (!scenes.length) throw new Error('No scenes found in _site/.');

rmSync(OUT, { recursive: true, force: true });
mkdirSync(join(OUT, 'assets/js'), { recursive: true });
cpSync(join(SITE, 'assets/js/nightcity.js'), join(OUT, 'assets/js/nightcity.js'));

// Share images and the landing card's clips are only for the website. The card stills stay, for the saver's preview.
const skip = p => /\/og\.jpg$|\/card(-wide)?\.gif$|\.DS_Store$/.test(p);
let bytes = 0;
for (const { folder } of scenes) {
  cpSync(join(SITE, folder, 'embed'), join(OUT, folder, 'embed'), { recursive: true });
  cpSync(join(SITE, folder, 'assets'), join(OUT, folder, 'assets'), { recursive: true, filter: p => !skip(p) });
}

// A scene's style.css may import the overlay's web font, which an embed never shows. Drop it so the saver makes no
// requests over the network at all.
(function walk(d) {
  for (const name of readdirSync(d)) {
    const p = join(d, name);
    if (statSync(p).isDirectory()) { walk(p); continue; }
    if (p.endsWith('.css')) {
      const css = readFileSync(p, 'utf8'), out = css.replace(/^\s*@import\s+url\(["']?https?:[^)]*\)\s*;?\s*\n?/gm, '');
      if (out !== css) writeFileSync(p, out);
    }
    bytes += statSync(p).size;
  }
})(OUT);

const list = scenes.map(({ folder, title, description }) => ({ folder, title, description }));
writeFileSync(join(OUT, 'scenes.json'), JSON.stringify(list, null, 2) + '\n');

// The launcher. It reads ?scene and ?salt and moves on to that scene's embed page in saver mode. Shuffle picks from
// the browser's own random numbers, not a scene's generator, because the choice of scene isn't part of any scene.
writeFileSync(join(OUT, 'index.html'), `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Night City</title>
<style>html,body{margin:0;height:100%;background:#07081a}</style>
</head>
<body>
<script>
(()=>{
  const SCENES=${JSON.stringify(list.map(s => s.folder))};
  const q=new URLSearchParams(location.search);
  let scene=q.get('scene')||(SCENES.includes('basketball-court')?'basketball-court':SCENES[0]);
  if(scene==='shuffle'||!SCENES.includes(scene))scene=SCENES[crypto.getRandomValues(new Uint32Array(1))[0]%SCENES.length];
  const salt=(q.get('salt')||'').replace(/\\D/g,'');
  location.replace(scene+'/embed/?saver'+(salt?'&salt='+salt:''));
})();
</script>
</body>
</html>
`);

console.log(`Bundled ${scenes.length} scenes into ${OUT}/ (${(bytes / 1048576).toFixed(1)} MB).`);
