/**
 * Bugs fixed by the final polish pass, odd inputs and long sessions.
 * The game loop is stepped by the test: results do not depend on the machine.
 *   node tests/polish.cjs [url]
 */
const { chromium } = require('playwright');
const BASE = process.argv[2] || 'http://localhost:5173/';
const results = [];
const check = (name, ok, info = '') => {
  results.push(ok);
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${info ? `  — ${info}` : ''}`);
};

(async () => {
  const browser = await chromium.launch({ args: ['--js-flags=--expose-gc', '--enable-precise-memory-info'] });
  const errors = [];
  const open = async (level, scene, field) => {
    const p = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    p.on('pageerror', (e) => errors.push(`${level}: ${e.message}`));
    p.on('console', (m) => m.type() === 'error' && errors.push(`${level}: ${m.text()}`));
    await p.goto(`${BASE}?level=${level}`);
    await p.waitForFunction(([s, f]) => window.__game?.scene.getScene(s)?.[f] && window.__game.scene.isActive(s), [scene, field], { timeout: 40000 });
    await p.evaluate(() => {
      const g = window.__game;
      g.loop.sleep();
      g.loop.wake = () => {};
      let t = g.loop.time;
      const zero = Date.now() - t;
      Date.now = () => zero + t; // the clock of Phaser's tweens
      window.S = (k) => g.scene.getScene(k);
      window.run = (frames, dt = 1000 / 60, each) => {
        for (let i = 0; i < frames; i++) {
          t += dt;
          Object.assign(g.loop, { time: t, now: t, delta: dt, frame: g.loop.frame + 1 });
          each?.(i);
          g.headlessStep(t, dt);
        }
      };
      const CODES = { ArrowLeft: 37, ArrowRight: 39, Space: 32, Escape: 27, Tab: 9, KeyE: 69, KeyB: 66, KeyR: 82, KeyP: 80 };
      window.key = (type, code, repeat = false) => {
        const e = new KeyboardEvent(type, { code, key: code, repeat, bubbles: true, cancelable: true });
        Object.defineProperty(e, 'keyCode', { value: CODES[code] });
        window.dispatchEvent(e);
      };
      window.CODES = Object.keys(CODES);
      run(90);
    });
    return p;
  };

  await Promise.all([
    (async () => {
      const p = await open('forest1', 'Game', 'chars');
      const pause = await p.evaluate(() => {
        run(500);
        const seen = [];
        for (let i = 0; i < 6; i++) { key('keydown', 'Escape', i > 0); run(3); seen.push(S('UI').paused); }
        key('keyup', 'Escape');
        const before = S('Game').playTime;
        run(300);
        const during = S('Game').playTime - before;
        S('UI').togglePause();
        run(60);
        return { seen, during, after: S('Game').playTime - before };
      });
      check('holding Échap opens the pause menu once', pause.seen.every(Boolean), pause.seen.join());
      check('the level time stops during the pause', pause.during === 0 && Math.abs(pause.after - 1) < 0.1, JSON.stringify(pause));

      const fast = await p.evaluate(() => {
        let n = 0;
        const count = () => n++;
        S('UI').input.keyboard.on('keydown-F', count);
        for (let i = 0; i < 4; i++) {
          for (const type of ['keydown', 'keyup']) {
            const e = new KeyboardEvent(type, { code: 'KeyF', key: 'f' });
            Object.defineProperty(e, 'keyCode', { value: 70 });
            window.dispatchEvent(e);
            const t0 = performance.now();
            while (performance.now() - t0 < 2);
          }
        }
        run(2);
        return n;
      });
      check('4 presses during one slow frame count 4 times', fast === 4, String(fast));

      const jumps = await p.evaluate(() => {
        const c = S('Game').chars.active;
        const height = (dt, mash) => {
          c.teleport(400, 896);
          run(Math.round(800 / dt), dt);
          const y0 = c.y;
          let top = y0;
          run(Math.round(500 / dt), dt, (i) => {
            if (mash ? i % 2 === 0 : i === 0) key('keydown', 'Space');
            else if (mash) key('keyup', 'Space');
            top = Math.min(top, c.y);
          });
          key('keyup', 'Space');
          run(Math.round(800 / dt), dt);
          return Math.round(y0 - top);
        };
        return { 60: height(1000 / 60), 144: height(1000 / 144), 240: height(1000 / 240), mash240: height(1000 / 240, true) };
      });
      check('same jump height at 60, 144 and 240 images per second', Math.max(jumps[60], jumps[144], jumps[240]) - Math.min(jumps[60], jumps[144], jumps[240]) <= 6, JSON.stringify(jumps));
      check('mashing jump never jumps twice', jumps.mash240 <= jumps[60] + 4, `${jumps.mash240} px`);

      const dig = await p.evaluate(() => {
        const c = S('Game').chars.active;
        const n0 = S('Game').collectibles.collected;
        c.teleport(2390, 896);
        run(60);
        key('keydown', 'KeyE'); run(2); key('keyup', 'KeyE');
        run(5);
        c.anim.cancelAction(); // cut short (a blow…)
        run(150);
        return S('Game').collectibles.collected - n0;
      });
      check('digging gives its biscuit even when the animation is cut short', dig === 1, String(dig));

      const both = await p.evaluate(() => {
        const c = S('Game').chars.active;
        c.teleport(400, 896); run(60);
        const y0 = c.y; let top = y0;
        key('keydown', 'Space'); key('keydown', 'KeyB');
        run(40, undefined, () => (top = Math.min(top, c.y)));
        key('keyup', 'Space'); key('keyup', 'KeyB');
        run(90);
        return { rose: Math.round(y0 - top), back: Math.abs(c.y - y0) < 2, free: !c.anim.locked, scale: c.scaleX };
      });
      check('jump + bark together: jumps, lands, stays in control', both.rose > 20 && both.back, JSON.stringify(both));

      const leave = await p.evaluate(() => {
        const ui = S('UI');
        ui.togglePause(); run(2);
        ui.restart(); ui.restart(); ui.toTitle(); // hurried fingers: the first choice wins
        run(6);
        key('keydown', 'Escape'); key('keyup', 'Escape');
        run(60);
        const ok = window.__game.scene.isActive('Game') && !S('UI').paused && !window.__game.scene.isPaused('Game');
        S('UI').restart(); run(14); S('UI').toTitle(); // during the opening fade
        run(40);
        return { ok, title: window.__game.scene.isActive('Title') };
      });
      check('restart pressed several times: one clean restart', leave.ok);
      check('main menu during the opening fade is not lost', leave.title);
      await p.close();
    })(),
    ...[['forest1', 'Game', 'chars', 'UI'], ['forest2', 'Game', 'chars', 'UI'], ['road3', 'Drive', 'van', 'DriveUI'], ['level4', 'Boss', 'harley', 'BossUI']].map(async ([level, scene, field, ui]) => {
      const p = await open(level, scene, field);
      // random keys, several at once, for 100 s of game
      const mad = await p.evaluate(([scene, ui]) => {
        let seed = 7;
        const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
        const chars = () => (scene === 'Game' ? S('Game').chars.characters : scene === 'Boss' ? [S('Boss').harley] : []);
        const base = chars().map((c) => [c.scaleX, c.body.width, c.body.height]);
        const down = new Set();
        let bad = '';
        let n = 0;
        for (let i = 0; i < 1500; i++) {
          for (let k = 0; k < 2; k++) {
            const c = CODES[Math.floor(rnd() * CODES.length)];
            if ((c === 'Escape' || c === 'KeyP') && rnd() < 0.8) continue;
            if (down.has(c)) { down.delete(c); key('keyup', c); } else { down.add(c); key('keydown', c); }
          }
          run(4, rnd() < 0.2 ? 33 : 1000 / 60);
          n++;
          for (const c of chars()) if (![c.x, c.y, c.body.velocity.x, c.body.velocity.y].every(Number.isFinite)) bad ||= `position of ${c.id} at ${i}`;
        }
        down.forEach((c) => key('keyup', c));
        if (S(ui).paused) S(ui).togglePause();
        run(240);
        chars().forEach((c, i) => {
          if (Math.abs(c.body.width - base[i][1]) > 0.5 || Math.abs(c.body.height - base[i][2]) > 0.5) bad ||= `hitbox ${c.body.width}x${c.body.height} instead of ${base[i][1]}x${base[i][2]}`;
        });
        return { bad, n };
      }, [scene, ui]);
      check(`${level}: 100 s of random keys, no invalid position, hitboxes intact`, !mad.bad, mad.bad);

      const soak = await p.evaluate(([scene, ui]) => {
        const game = window.__game;
        const count = () => {
          gc();
          const sc = S(scene);
          const u = S(ui);
          return {
            objects: sc.children.length + u.children.length,
            tweens: sc.tweens.getTweens().length + u.tweens.getTweens().length,
            listeners: game.events.eventNames().reduce((a, e) => a + game.events.listenerCount(e), 0) + game.scale.eventNames().reduce((a, e) => a + game.scale.listenerCount(e), 0) + sc.events.eventNames().reduce((a, e) => a + sc.events.listenerCount(e), 0),
            textures: Object.keys(game.textures.list).length,
            mb: Math.round(performance.memory.usedJSHeapSize / 1e5) / 10,
          };
        };
        const again = () => {
          if (S(ui).paused) S(ui).togglePause();
          run(20); S(ui).restart(); run(80);
        };
        for (let i = 0; i < 3; i++) again();
        const a = count();
        for (let i = 0; i < 20; i++) again();
        const b = count();
        run(60 * 120); // two minutes without touching anything
        return { a, b, idle: count() };
      }, [scene, ui]);
      const { a, b, idle } = soak;
      check(`${level}: nothing piles up after 20 restarts`, Math.abs(b.objects - a.objects) <= 6 && b.listeners <= a.listeners && b.textures <= a.textures && b.mb < a.mb + 8, JSON.stringify([a, b]));
      check(`${level}: nothing piles up when left alone for two minutes`, idle.objects <= b.objects + 25 && idle.tweens <= b.tweens + 25 && idle.mb < b.mb + 8, JSON.stringify(idle));
      await p.close();
    }),
  ]);
  check('no errors in the console', errors.length === 0, [...new Set(errors)].slice(0, 5).join(' | '));
  await browser.close();
  console.log(`\n${results.filter(Boolean).length}/${results.length} checks passed`);
  process.exit(results.every(Boolean) ? 0 : 1);
})().catch((e) => { console.error(e); process.exit(1); });
