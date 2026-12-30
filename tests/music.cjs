/**
 * Checks the music: each level streams and plays its own song, which follows the pause menu,
 * the "Son" option, the window focus, the end screen and a restart. The title screen has its own tune, which starts on the first key press.
 *   npm run dev   (in another terminal)
 *   node tests/music.cjs [url]
 */
const { chromium } = require('playwright');
const { openTitleMenu } = require('./lib-title.cjs');
const BASE = process.argv[2] || 'http://localhost:5173/';

const results = [];
function check(name, ok, info = '') {
  results.push({ name, ok, info });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${info ? '  — ' + info : ''}`);
}

const LEVELS = [
  ['forest1', 'Game', 'UI', 'level1.mp3'],
  ['forest2', 'Game', 'UI', 'level2.mp3'],
  ['road3', 'Drive', 'DriveUI', 'level3.mp3'],
  ['level4', 'Boss', 'BossUI', 'level4.mp3'],
];

(async () => {
  const browser = await chromium.launch();
  const errors = [];

  async function open(query) {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    page.songs = new Set();
    page.on('request', (q) => q.url().includes('/music/') && page.songs.add(q.url().split('/').pop()));
    // keep the <audio> element and the last gain it goes through
    await page.addInitScript(() => {
      const Native = window.Audio;
      window.Audio = function (...a) { return (window.__el = new Native(...a)); };
      const create = AudioContext.prototype.createMediaElementSource;
      AudioContext.prototype.createMediaElementSource = function (el) {
        const node = create.call(this, el);
        const an = (window.__an = this.createAnalyser());
        const connect = node.connect.bind(node);
        node.connect = (dest) => { window.__gain = dest; dest.connect(an); return connect(dest); };
        return node;
      };
    });
    await page.goto(BASE + query);
    return page;
  }
  const state = (page) => page.evaluate(() => ({ src: window.__el?.src.split('/').pop(), paused: window.__el?.paused, t: window.__el?.currentTime ?? 0, gain: window.__gain?.gain.value }));
  const until = (page, fn, arg) => page.waitForFunction(fn, arg, { timeout: 30000 }).then(() => true, () => false);
  const playing = (page) => until(page, () => window.__el && !window.__el.paused && window.__el.currentTime > 0.2);
  const stopped = (page) => until(page, () => window.__el.paused);

  await Promise.all(LEVELS.map(async ([id, scene, ui, file]) => {
    const page = await open(`?level=${id}`);
    await page.waitForFunction((s) => window.__game?.scene.isActive(s), scene, { timeout: 40000 });
    await page.mouse.click(640, 200);
    const on = await playing(page);
    const s = await state(page);
    const peak = await page.evaluate(async () => {
      const buf = new Float32Array(window.__an.fftSize);
      let p = 0;
      for (let i = 0; i < 150; i++) {
        window.__an.getFloatTimeDomainData(buf);
        for (const v of buf) p = Math.max(p, Math.abs(v));
        await new Promise((r) => setTimeout(r, 20));
      }
      return p;
    });
    const requested = [...page.songs];
    check(`${id}: plays ${file}, audible and not saturated`, on && s.src === file && peak > 0.02 && peak < 0.6, `${s.src} peak ${peak.toFixed(2)}`);
    check(`${id}: only its own song is downloaded`, requested.length === 1 && requested[0] === file, requested.join(','));

    await page.evaluate((u) => window.__game.scene.getScene(u).togglePause(), ui);
    const held = await stopped(page);
    await page.evaluate((u) => window.__game.scene.getScene(u).togglePause(), ui);
    check(`${id}: silent in the pause menu, then goes on`, held && (await playing(page)));
    await page.close();
  }));

  // --- the rest of the behaviour, on the boss level
  const page = await open('?level=level4');
  await page.waitForFunction(() => window.__game?.scene.isActive('Boss'), null, { timeout: 40000 });
  await page.mouse.click(640, 200);
  await playing(page);
  const mute = (on) => page.evaluate(async (m) => (await import('/src/audio/Sfx.ts')).Sfx.setMuted(m), on);
  await mute(true);
  const cut = await stopped(page);
  await mute(false);
  check('« Son : désactivé » cuts the music, « activé » brings it back', cut && (await playing(page)));

  await page.evaluate(() => window.__game.events.emit('blur'));
  const away = await stopped(page);
  await page.evaluate(() => window.__game.events.emit('focus'));
  check('waits while the window is in the background', away && (await playing(page)));

  const before = await state(page);
  await page.evaluate(() => {
    const boss = window.__game.scene.getScene('Boss');
    boss.skipIntro(); // a defeat only counts during the fight
    boss.defeat();
  });
  check('softer on the end screen', await until(page, () => window.__gain.gain.value < 0.2 && !window.__el.paused));
  await page.evaluate(() => window.__game.scene.getScene('BossUI').restart());
  const back = await until(page, () => window.__gain.gain.value > 0.38 && !window.__el.paused);
  const after = await state(page);
  check('« Recommencer » lets the song go on, at full volume', back && after.t > before.t, `${before.t.toFixed(1)} s → ${after.t.toFixed(1)} s`);

  await page.evaluate(() => window.__game.scene.getScene('BossUI').toTitle());
  await page.waitForFunction(() => window.__game.scene.isActive('Title'), null, { timeout: 8000 });
  const titleTune = await until(page, () => window.__el.src.endsWith('title.mp3') && !window.__el.paused && window.__el.currentTime > 0.2);
  check('back to the title screen: its tune, and the menu at once', titleTune && !(await page.evaluate(() => window.__game.scene.getScene('Title').waitingForPress)));
  await openTitleMenu(page);
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => window.__game.scene.isActive('Game'), null, { timeout: 8000 });
  const lvl = await playing(page);
  const first = await state(page);
  await page.evaluate(() => window.__game.scene.getScene('Game').startLevel('forest2'));
  const swapped = await until(page, () => window.__el.src.endsWith('level2.mp3') && !window.__el.paused && window.__el.currentTime > 0.2);
  check('the next level changes the song', lvl && swapped, `${first.src} → ${(await state(page)).src}`);

  // --- first visit: the browser keeps the page silent until a key press / tap
  const visit = await open('');
  await visit.waitForFunction(() => window.__game?.scene.isActive('Title'), null, { timeout: 40000 });
  const waits = await visit.evaluate(() => window.__game.scene.getScene('Title').waitingForPress);
  const silent = (await state(visit)).paused;
  if (process.env.SHOT) await visit.waitForTimeout(1700).then(() => visit.screenshot({ path: `${process.env.SHOT}-1.png` }));
  await visit.mouse.click(640, 520); // where JOUER appears
  const tune = await playing(visit);
  const src = (await state(visit)).src;
  await openTitleMenu(visit);
  await visit.waitForTimeout(600);
  if (process.env.SHOT) await visit.screenshot({ path: `${process.env.SHOT}-2.png` });
  const still = await visit.evaluate(() => window.__game.scene.isActive('Title'));
  check('first visit: a first press starts the title tune and shows the menu', waits && silent && tune && still && src === 'title.mp3', JSON.stringify({ waits, silent, tune, still, src }));
  await visit.mouse.click(640, 520);
  const started = await until(visit, () => window.__game.scene.isActive('Game') && window.__el.src.endsWith('level1.mp3') && !window.__el.paused);
  check('…then JOUER starts level 1 and its song', started);
  await visit.close();

  check('no errors in the console', errors.length === 0, errors.slice(0, 5).join(' | '));
  await browser.close();
  const failed = results.filter((r) => !r.ok);
  console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
  process.exit(failed.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
