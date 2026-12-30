/**
 * Checks the recorded sound effects: files loaded, played instead of the synth, audible, cut by the "Son" option.
 *   npm run dev   (in another terminal)
 *   node tests/sounds.cjs [url]
 */
const { chromium } = require('playwright');
const { openTitleMenu } = require('./lib-title.cjs');
const BASE = process.argv[2] || 'http://localhost:5173/';

const results = [];
function check(name, ok, info = '') {
  results.push({ name, ok, info });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${info ? '  — ' + info : ''}`);
}

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' || (m.type() === 'warning' && m.text().includes('[assets]'))) errors.push(m.text()); });
  const E = (fn, arg) => page.evaluate(fn, arg);

  await page.goto(BASE);
  await page.waitForFunction(() => window.__game && window.__game.scene.isActive('Title'), null, { timeout: 20000 });
  await openTitleMenu(page);
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => window.__game.scene.getScene('Game')?.chars && window.__game.sound.context.state === 'running', null, { timeout: 20000 });

  // same module instances as the running game (Vite dev server)
  const files = await E(async () => {
    const { SOUND_FILES, soundKey } = await import('/src/config/sounds.ts');
    return SOUND_FILES.map((f) => ({ f, ok: window.__game.cache.audio.exists(soundKey(f)) }));
  });
  check('every recording is loaded', files.length > 0 && files.every((x) => x.ok), `${files.length} files ${files.filter((x) => !x.ok).map((x) => x.f).join(',')}`);

  const played = await E(async () => {
    const { RECORDINGS } = await import('/src/config/sounds.ts');
    const { Sfx } = await import('/src/audio/Sfx.ts');
    const scene = window.__game.scene.getScene('Game');
    const sm = scene.sound;
    const out = {};
    for (const [name, r] of Object.entries(RECORDINGS)) {
      const takes = new Set();
      let peak = 0;
      for (let i = 0; i < r.takes.length; i++) {
        const before = new Set(sm.sounds);
        Sfx.play(scene, name);
        for (const s of sm.sounds.filter((x) => !before.has(x))) {
          takes.add(s.key);
          for (const v of s.audioBuffer.getChannelData(0)) peak = Math.max(peak, Math.abs(v) * s.currentConfig.volume);
          s.destroy();
        }
        await new Promise((res) => setTimeout(res, 60)); // the same effect is ignored for 45 ms
      }
      out[name] = { takes: takes.size, of: r.takes.length, peak: +peak.toFixed(2) };
    }
    return out;
  });
  const bad = Object.entries(played).filter(([, p]) => p.peak < 0.1 || p.peak > 0.9 || p.takes < Math.min(2, p.of));
  check('every effect plays its recordings, neither silent nor saturated', bad.length === 0, JSON.stringify(bad.length ? bad : Object.fromEntries(Object.entries(played).map(([k, p]) => [k, p.peak]))));

  // listen to what really goes to the speakers, on a long sound (polling can miss a short one)
  const live = await E(async () => {
    const { Sfx } = await import('/src/audio/Sfx.ts');
    const scene = window.__game.scene.getScene('Game');
    const an = scene.sound.context.createAnalyser();
    scene.sound.masterVolumeNode.connect(an);
    const buf = new Float32Array(an.fftSize);
    Sfx.play(scene, 'victory');
    let peak = 0;
    for (let i = 0; i < 60; i++) {
      an.getFloatTimeDomainData(buf);
      for (const v of buf) peak = Math.max(peak, Math.abs(v));
      await new Promise((r) => setTimeout(r, 20));
    }
    Sfx.setMuted(true);
    Sfx.setMuted(false);
    return peak;
  });
  check('the sound reaches the output', live > 0.03, live.toFixed(2));

  const ended = await E(async () => {
    const { Sfx } = await import('/src/audio/Sfx.ts');
    const scene = window.__game.scene.getScene('Game');
    const n = () => scene.sound.sounds.filter((s) => !s.pendingRemove).length;
    const n0 = n();
    Sfx.play(scene, 'bark');
    const during = n() - n0;
    await new Promise((r) => setTimeout(r, 1200));
    const after = n() - n0;
    Sfx.play(scene, 'victory');
    Sfx.setMuted(true);
    const muted = n() - n0;
    Sfx.play(scene, 'bark');
    const whileMuted = n() - n0;
    Sfx.setMuted(false);
    return { during, after, muted, whileMuted };
  });
  check('a finished sound is released', ended.during === 1 && ended.after === 0, JSON.stringify(ended));
  check('« Son : désactivé » cuts the current sound and the next ones', ended.muted === 0 && ended.whileMuted === 0, JSON.stringify(ended));

  // --- driving level: the engine loops follow the speed
  await page.goto(`${BASE}?level=road3`);
  await page.waitForFunction(() => window.__game?.scene.getScene('Drive')?.van, null, { timeout: 20000 });
  await page.mouse.click(640, 200);
  await page.waitForFunction(() => window.__game.sound.context.state === 'running', null, { timeout: 5000 });
  const engine = await E(async () => {
    const { EngineSound } = await import('/src/driving/EngineSound.ts');
    const scene = window.__game.scene.getScene('Drive');
    const en = new EngineSound(scene);
    const run = async (speed, throttle, running) => {
      for (let i = 0; i < 20; i++) { en.update(speed, throttle, running); await new Promise((r) => setTimeout(r, 40)); }
      return { rate: en.slow.source.playbackRate.value, slow: en.slow.gain.gain.value, high: en.high.gain.gain.value, out: en.gain.gain.value };
    };
    const idle = await run(0, false, true);
    const fast = await run(1, true, true);
    const off = await run(1, true, false);
    en.stop();
    return { idle, fast, off };
  });
  check('engine: idle loop at rest, high revs at full speed', engine.idle.slow > 0.9 && engine.idle.high < 0.1 && engine.fast.high > 0.9 && engine.fast.rate > engine.idle.rate && engine.fast.out > engine.idle.out);
  check('engine silent when the van is off', engine.off.out < 0.01, engine.off.out.toFixed(4));

  check('no errors in the console', errors.length === 0, errors.slice(0, 5).join(' | '));
  await browser.close();
  const failed = results.filter((r) => !r.ok);
  console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
  process.exit(failed.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
