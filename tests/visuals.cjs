/**
 * Visual effects (src/render/): they never change the game, stay sharp, and leave
 * nothing behind. The game loop is stepped by the test: results do not depend on the machine.
 *   node tests/visuals.cjs [url]
 */
const { chromium } = require('playwright');
const BASE = process.argv[2] || 'http://localhost:5173/';
const results = [];
const check = (name, ok, info = '') => {
  results.push(ok);
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${info ? `  — ${info}` : ''}`);
};
const SCENES = { forest1: ['Game', 'chars'], forest2: ['Game', 'chars'], road3: ['Drive', 'van'], level4: ['Boss', 'harley'] };

(async () => {
  const browser = await chromium.launch();
  const errors = [];
  const open = async (level, fx) => {
    const p = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    p.on('pageerror', (e) => errors.push(`${level}: ${e.message}`));
    p.on('console', (m) => (m.type() === 'error' || /WebGL.*(INVALID|error)/i.test(m.text())) && errors.push(`${level}: ${m.text()}`));
    // same random numbers and same clock in every run
    await p.addInitScript(() => {
      let s = 12345;
      Math.random = () => ((s = (s * 16807) % 2147483647) / 2147483647);
      window.reseed = () => (s = 777);
    });
    await p.goto(`${BASE}?level=${level}&fx=${fx}`);
    await p.waitForFunction(([s, f]) => window.__game?.scene.getScene(s)?.[f] && window.__game.scene.isActive(s), SCENES[level], { timeout: 40000 });
    await p.evaluate(async () => {
      const g = window.__game;
      g.loop.sleep();
      g.loop.wake = () => {};
      window.stage = (k) => g.scene.getScene(k).data.get('stage');
      let t = 100000;
      Date.now = () => 1.7e12 + t;
      window.S = (k) => g.scene.getScene(k);
      window.run = (n, each) => {
        for (let i = 0; i < n; i++) {
          t += 1000 / 60;
          Object.assign(g.loop, { time: t, now: t, delta: 1000 / 60, frame: g.loop.frame + 1 });
          each?.(i);
          g.headlessStep(t, 1000 / 60);
        }
      };
      window.draw = () => {
        t += 1000 / 60;
        g.step(t, 1000 / 60);
      };
      window.key = (type, code, keyCode) => {
        const e = new KeyboardEvent(type, { code, key: code, bubbles: true });
        Object.defineProperty(e, 'keyCode', { value: keyCode });
        window.dispatchEvent(e);
      };
    });
    return p;
  };

  // --- the same keys give exactly the same game with and without the effects
  const trace = async (level, fx) => {
    const p = await open(level, fx);
    const out = await p.evaluate((name) => {
      reseed();
      S(name).restartLevel();
      run(60);
      const s = S(name);
      const out = [];
      run(900, (i) => {
        if (i === 30) key('keydown', 'ArrowRight', 39);
        if (i % 75 === 40) key('keydown', 'Space', 32);
        if (i % 75 === 58) key('keyup', 'Space', 32);
        if (i % 200 === 150) key('keydown', 'KeyB', 66);
        if (i % 200 === 155) key('keyup', 'KeyB', 66);
        if (i % 30) return;
        if (s.van) out.push([s.van.x, s.van.y, s.van.speed, s.enemies.knocked, s.collectibles.collected]);
        else if (s.harley) out.push([s.harley.x, s.harley.y, s.boss.x, s.boss.health, s.harley.health]);
        else for (const c of s.chars.characters) out.push([c.body.x, c.body.y, c.body.width, c.body.height, c.health, s.collectibles.collected]);
      });
      return JSON.stringify(out.map((r) => r.map((v) => Math.round(v * 1000) / 1000)));
    }, SCENES[level][0]);
    await p.close();
    return out;
  };
  const same = async (level) => {
    const [a, b] = await Promise.all([trace(level, 'high'), trace(level, 'off')]);
    const moved = new Set(JSON.parse(a).map((r) => r[0])).size;
    check(`${level}: same game with and without the effects`, a === b && moved > 5, `${moved} positions compared`);
  };

  const shadows = async () => {
    const p = await open('forest1', 'high');
    const r = await p.evaluate(() => {
      const G = S('Game');
      const c = G.chars.active;
      c.teleport(400, 894);
      run(90);
      const caster = stage('Game').shadows.casters.find((k) => k.obj === c);
      const read = () => ({ y: caster.img.y, w: caster.img.displayWidth, a: caster.img.alpha, on: caster.img.visible, feet: c.y });
      const ground = read();
      key('keydown', 'Space', 32);
      let top = ground;
      run(70, () => {
        const n = read();
        if (n.feet < top.feet) top = n;
      });
      key('keyup', 'Space', 32);
      run(60);
      const back = read();
      c.teleport(1488, 700); // over the pit
      run(3);
      const pit = read();
      c.teleport(1408 - 8, 894); // on the edge
      run(20);
      const edge = caster.img.isCropped && G.level.def.platforms[0].width === 1408;
      return { ground, top, back, pit, edge };
    });
    check('shadow stays on the ground during a jump', r.top.y === r.ground.y && r.top.feet < r.ground.feet - 60, `jump of ${Math.round(r.ground.feet - r.top.feet)} px`);
    check('shadow gets smaller and fainter with the height', r.top.w < r.ground.w * 0.85 && r.top.a < r.ground.a * 0.85, `${Math.round(r.ground.w)} → ${Math.round(r.top.w)} px`);
    check('shadow is back to normal after the landing', Math.abs(r.back.w - r.ground.w) < 3 && Math.abs(r.back.a - r.ground.a) < 0.05);
    check('no shadow over a pit, cut at the edge of the ground', !r.pit.on && r.edge);

    // lights react to the game
    const l = await p.evaluate(() => {
      const G = S('Game');
      const st = stage('Game');
      const cp = G.level.checkpoints[0];
      const lamp = st.map.lights.find((k) => k.x === cp.lamp.x && k.y === cp.lamp.y);
      const before = lamp.level;
      G.chars.active.teleport(cp.x, 894);
      run(120);
      return { before, after: lamp.level };
    });
    check('a lantern lights up its surroundings once reached', l.before < 0.2 && l.after > 0.9);

    // the final pass keeps every pixel where it is
    const diff = await p.evaluate(async () => {
      const g = stage('Game').preset.grade;
      Object.assign(g, { contrast: 1, saturation: 1, shadows: [0, 0, 0], highlights: [1, 1, 1], vignette: 0, bloom: 0, relief: 0 });
      const cam = S('Game').cameras.main;
      const grab = () => {
        __game.step(200000, 0);
        const c = document.createElement('canvas');
        c.width = 1280;
        c.height = 720;
        const x = c.getContext('2d');
        x.drawImage(__game.canvas, 0, 0);
        return x.getImageData(0, 0, 1280, 720).data;
      };
      S('Game').sys.pause();
      const a = grab();
      cam.resetPostPipeline();
      const b = grab();
      let moved = 0;
      let lit = 0;
      for (let i = 0; i < a.length; i++) {
        if (i % 4) continue;
        if (Math.max(Math.abs(a[i] - b[i]), Math.abs(a[i + 1] - b[i + 1]), Math.abs(a[i + 2] - b[i + 2])) > 1) moved++;
        if (a[i] > 40) lit++;
      }
      return { moved: moved / (1280 * 720), lit };
    });
    // (the outline of a few rotated quads is smoothed by the screen itself: not in the final pass)
    check('final pass keeps every pixel sharp (neutral settings = same picture)', diff.moved < 0.001 && diff.lit > 10000, `${(100 - diff.moved * 100).toFixed(2)} % identical`);
    await p.close();
  };

  const sessions = async () => {
    const p = await open('forest2', 'high');
    const r = await p.evaluate(() => {
      const g = __game;
      const count = () => ({ objects: S('Game').children.length, textures: Object.keys(g.textures.list).length, targets: g.renderer.renderTarget ? g.renderer.glFramebufferWrappers.length : 0, listeners: g.scale.listenerCount('resize'), blends: g.renderer.blendModes.length });
      const cycle = () => {
        S('Game').restartLevel();
        run(20);
        draw();
      };
      cycle();
      cycle();
      const first = count();
      for (let i = 0; i < 10; i++) cycle();
      const last = count();
      run(120);
      const before = S('Game').children.length;
      run(3600);
      return { first, last, grown: S('Game').children.length - before };
    });
    check('nothing piles up after 10 restarts', JSON.stringify(r.first) === JSON.stringify(r.last), JSON.stringify(r.last));
    check('nothing piles up during a minute of play', Math.abs(r.grown) < 12, `${r.grown}`);
    // rotation of the screen
    await p.setViewportSize({ width: 1000, height: 720 });
    await p.waitForTimeout(400);
    const z = await p.evaluate(() => {
      run(5);
      draw();
      const st = stage('Game');
      return { w: st.map.texture.width, screen: __game.scale.width, cover: st.map.screen.displayWidth * S('Game').cameras.main.zoom };
    });
    check('light map follows the size of the screen', Math.abs(z.w * 4 - z.screen) <= 8 && Math.abs(z.cover - z.screen) < 2, JSON.stringify(z));
    await p.close();
  };

  await Promise.all([same('forest1').then(() => same('forest2')), same('road3').then(() => same('level4')), shadows(), sessions()]);
  check('no error in the console', errors.length === 0, errors.slice(0, 3).join(' | '));
  await browser.close();
  const ok = results.filter(Boolean).length;
  console.log(`\n${ok}/${results.length}`);
  process.exit(ok === results.length ? 0 : 1);
})();
