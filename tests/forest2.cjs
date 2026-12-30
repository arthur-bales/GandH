/**
 * Play-test of level 2 (forest, Harley + Georges, switching). Drives the real game in Chromium.
 *   npm run dev   (in another terminal)
 *   node tests/forest2.cjs [url]
 */
const { chromium, devices } = require('playwright');
const BASE = process.argv[2] || 'http://localhost:5173/';
const G = 896;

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
  page.on('console', (m) => { if (m.type() === 'error' || (m.type() === 'warning' && m.text().includes('[level'))) errors.push(m.text()); });

  await page.goto(BASE + '?level=forest2');
  await page.waitForFunction(() => window.__game?.scene.getScene('Game')?.chars, null, { timeout: 20000 });
  await page.waitForTimeout(800);

  const E = (fn, arg) => page.evaluate(fn, arg);
  const wait = (ms) => page.waitForTimeout(ms);
  const hold = async (key, ms) => { await page.keyboard.down(key); await wait(ms); await page.keyboard.up(key); };
  const st = () => E(() => {
    const s = window.__game.scene.getScene('Game');
    const ch = (c) => ({ x: c.x, y: c.y, ground: c.onGround, hp: c.health });
    const cam = s.cameras.main.worldView;
    return { level: s.level.def.id, active: s.chars.active.id, human: ch(s.chars.byId('human')), dog: ch(s.chars.byId('dog')),
      camX: cam.centerX, biscuits: s.collectibles.collected, total: s.collectibles.total, finished: s.finished, switched: s.switched,
      gates: Object.fromEntries(s.level.gates.map((g) => [g.id, g.isOpen])), bridge: s.level.movingPlatforms[0].activated,
      crates: s.level.crates.map((k) => ({ x: k.body.x, right: k.body.right, y: k.body.y })),
      hints: s.level.hints.filter((h) => h.hint.visible).map((h) => h.hint.x) };
  });
  const tp = (id, x, y = G) => E(([id, x, y]) => window.__game.scene.getScene('Game').chars.byId(id).teleport(x, y), [id, x, y]);
  const select = async (id) => { for (let i = 0; i < 2 && (await st()).active !== id; i++) { await page.keyboard.press('Tab'); await wait(150); } };
  const heal = () => E(() => window.__game.scene.getScene('Game').chars.characters.forEach((c) => c.restoreHealth()));
  const toasts = [];
  await E(() => { window.__toasts = []; window.__game.scene.getScene('UI').events; });
  await E(() => {
    const ui = window.__game.scene.getScene('UI');
    const orig = ui.toast.bind(ui);
    ui.toast = (t) => { window.__toasts.push(t); orig(t); };
  });
  const toastList = () => E(() => window.__toasts.slice());

  // --- start
  let s = await st();
  check('level 2 loads', s.level === 'forest2');
  const chars = await E(() => window.__game.scene.getScene('Game').chars.characters.map((c) => [c.id, c.visible, c.alpha]));
  check('Harley and Georges both in the world and visible', chars.length === 2 && chars.every((c) => c[1] && c[2] > 0.9), JSON.stringify(chars));
  check('starts with Georges', s.active === 'human');
  const ui = await E(() => { const u = window.__game.scene.getScene('UI');
    const flat = (l) => l.flatMap((o) => (o.list ? flat(o.list) : [o]));
    return { texts: flat(u.children.list).filter((o) => o.type === 'Text').map((o) => o.text), sw: u.touch.switchBtn.gfx.visible }; });
  check('switch button shown (two characters)', ui.sw);
  check('intro: "On doit retrouver le Trafic"', ui.texts.some((t) => t.replace(/\u200C/g, '').includes('retrouver le Trafic')));
  check('Trafic texture loaded and placed', await E(() => { const v = window.__game.scene.getScene('Game').level.vehicle; return !!v && v.texture.key === 'trafic' && v.visible; }));
  check('biscuits spread over the level (≥ 25)', s.total >= 25, `${s.total}`);

  // --- reachability: every floating platform within a jump (or a block / mushroom step)
  const unreachable = await E(() => {
    const sc = window.__game.scene.getScene('Game');
    const def = sc.level.def;
    const jump = Math.max(...sc.chars.characters.map((c) => c.def.movement.jumpHeight)) - 23;
    const pads = def.objects.filter((o) => o.type === 'bouncePad');
    const crates = def.objects.filter((o) => o.type === 'crate');
    const gap = (a, b) => Math.max(0, Math.max(a.x, b.x) - Math.min(a.x + a.width, b.x + b.width));
    const groundTop = Math.max(...def.platforms.map((q) => q.y));
    const must = def.platforms.filter((p) => p.oneWay || (p.y > 500 && p.y < 800));
    return must.filter((p) => {
      const step = def.platforms.some((q) => q !== p && q.y > p.y && q.y - p.y <= jump && gap(p, q) <= 220);
      const pad = pads.some((o) => gap(p, { x: o.x, width: 0 }) <= 220 && o.height >= groundTop - p.y + 10);
      const block = crates.some((o) => Math.abs(o.x - p.x) < 420 && (o.y) - p.y <= jump);
      return !(step || pad || block);
    }).map((p) => `${p.sprite ?? p.style}@${p.x},${p.y}`);
  });
  check('all platforms reachable (jump, block or mushroom)', unreachable.length === 0, unreachable.join(' '));

  // --- wait for the intro to close, then the switch hint shows
  await page.waitForFunction(() => window.__game.scene.getScene('Game').level.hints[0].hint.visible, null, { timeout: 15000 }).catch(() => {});
  s = await st();
  check('switch hint shown at the start', s.hints.includes(330), JSON.stringify(s.hints));

  // --- switching: instant, positions kept, camera follows, no teleport
  await hold('d', 400); await wait(300);
  const before = await st();
  await page.keyboard.press('Tab'); await wait(60);
  const after = await st();
  check('TAB switches to Harley', after.active === 'dog');
  check('positions kept when switching', Math.abs(after.human.x - before.human.x) < 6 && Math.abs(after.dog.x - before.dog.x) < 1,
    `georges ${before.human.x.toFixed(0)}→${after.human.x.toFixed(0)} harley ${before.dog.x.toFixed(0)}→${after.dog.x.toFixed(0)}`);
  await hold('d', 700); await wait(1200);
  s = await st();
  check('only the active character moves', s.dog.x > after.dog.x + 80 && Math.abs(s.human.x - after.human.x) < 6, `harley +${(s.dog.x - after.dog.x).toFixed(0)}, georges +${(s.human.x - after.human.x).toFixed(0)}`);
  check('camera follows the active character', Math.abs(s.camX - s.dog.x) < 260, `cam ${s.camX.toFixed(0)} harley ${s.dog.x.toFixed(0)}`);
  check('switch hint gone after the first switch', !s.hints.includes(330));
  await page.keyboard.press('Tab'); await wait(1400);
  s = await st();
  check('switch back: camera glides to Georges', s.active === 'human' && Math.abs(s.camX - s.human.x) < 260);
  // mid-air switch: the jumping character keeps falling and lands where physics says
  await page.keyboard.down('Space'); await wait(120); await page.keyboard.press('Tab'); await page.keyboard.up('Space');
  await wait(900);
  s = await st();
  check('switching mid-jump: Georges lands normally', s.active === 'dog' && s.human.ground && (Math.abs(s.human.y - G) < 3 || Math.abs(s.human.y - (G - 50)) < 4), `y=${s.human.y.toFixed(1)} (ground, or on Harley's back)`);

  // --- 2: burrow + rune stone
  await tp('human', 1850); await tp('dog', 1800); await wait(300);
  await select('human');
  await hold('d', 900);
  s = await st();
  check('Georges is blocked by the rocks', s.human.x < 1980, `x=${s.human.x.toFixed(0)}`);
  check('hint "Essaie avec Harley" shown to Georges', s.hints.includes(1870));
  await select('dog'); await wait(200);
  check('hint "Harley peut passer ici" shown to Harley', (await st()).hints.includes(1880));
  await hold('d', 1500);
  s = await st();
  check('Harley crawls through the burrow', s.dog.x > 2130 && Math.abs(s.dog.y - G) < 4, `x=${s.dog.x.toFixed(0)}`);
  await page.keyboard.press('b'); await wait(1200);
  s = await st();
  check('barking at the rune stone lifts the rocks', s.gates.rocks1);
  await select('human');
  await hold('d', 1200);
  s = await st();
  check('Georges goes through', s.human.x > 2150, `x=${s.human.x.toFixed(0)}`);

  // --- 3: stone block, lever, log
  await select('dog');
  await tp('dog', 2840); await wait(300);
  const c0 = (await st()).crates[0].x;
  await hold('d', 900);
  check('Harley cannot push the stone block', Math.abs((await st()).crates[0].x - c0) < 2);
  await tp('dog', 2700); await wait(200);
  await select('human');
  await tp('human', 2840); await wait(300);
  await page.keyboard.down('d');
  for (let i = 0; i < 40 && (await st()).crates[0].right < 3196; i++) await wait(150);
  s = await st();
  check('Georges pushes the block against the ledge', s.crates[0].right > 3190, `right=${s.crates[0].right.toFixed(0)}`);
  await hold('Space', 380); await wait(250); await hold('Space', 380);
  await wait(700);
  await page.keyboard.up('d');
  s = await st();
  check('Georges climbs block → ledge', s.human.y <= G - 178 && s.human.x > 3200, `x=${s.human.x.toFixed(0)} y=${s.human.y.toFixed(0)}`);
  await tp('human', 3440, G - 180); await wait(400);
  await page.keyboard.press('e'); await wait(800);
  s = await st();
  check('the lever starts the drifting log', s.bridge);
  // ride across with both (teleport onto the log, let it carry them)
  for (const id of ['human', 'dog']) {
    const lg = await E(() => { const m = window.__game.scene.getScene('Game').level.movingPlatforms[0]; return { x: m.x, top: m.body.top }; });
    await tp(id, lg.x, lg.top - 4); await wait(400);
  }
  const l1 = await E(() => window.__game.scene.getScene('Game').level.movingPlatforms[0].x);
  const d1 = await st();
  await wait(800);
  const l2 = await E(() => window.__game.scene.getScene('Game').level.movingPlatforms[0].x);
  const d2 = await st();
  check('both ride the log (the inactive one too)', Math.abs(l2 - l1) > 8 && Math.abs((d2.human.x - d1.human.x) - (l2 - l1)) < 25 && Math.abs((d2.dog.x - d1.dog.x) - (l2 - l1)) < 25,
    `log ${(l2 - l1).toFixed(0)} georges ${(d2.human.x - d1.human.x).toFixed(0)} harley ${(d2.dog.x - d1.dog.x).toFixed(0)}`);

  // --- 4: trap, cliff two ways
  await heal();
  await tp('dog', 4650); await tp('human', 4700); await wait(300);
  await select('human');
  await tp('human', 4890); await wait(300);
  const hp0 = (await st()).human.hp;
  await hold('d', 450); await wait(300);
  check('wolf trap hurts Georges', (await st()).human.hp < hp0);
  await heal();
  await tp('human', 5070); await wait(1400);
  await page.keyboard.down('d');
  for (let i = 0; i < 40 && (await st()).crates[1].right < 5301; i++) await wait(150);
  await hold('Space', 380); await wait(250); await hold('Space', 380);
  await wait(700); await page.keyboard.up('d');
  s = await st();
  check('Georges climbs the cliff with the block', s.human.y <= G - 188 && s.human.x > 5400, `x=${s.human.x.toFixed(0)} y=${s.human.y.toFixed(0)}`);
  await select('dog');
  // the block is as far right as it goes: Harley still gets past it and into the burrow
  await tp('dog', 5150); await wait(300);
  const crawl = await E(() => window.__game.scene.getScene('Game').level.biscuits.find((b) => b.x === 5560 && b.y > 800)?.collected ?? true);
  await page.keyboard.down('d'); await wait(150); await hold('Space', 380); await wait(1500); await page.keyboard.up('d');
  s = await st();
  const crawled = await E(() => window.__game.scene.getScene('Game').level.biscuits.find((b) => b.x === 5560 && b.y > 800)?.collected ?? true);
  check('the pushed block does not close the burrow: Harley gets its biscuit', !crawl && crawled, `block right=${s.crates[1].right.toFixed(0)} harley x=${s.dog.x.toFixed(0)}`);
  await tp('dog', 5330); await wait(300);
  await hold('d', 1800);
  s = await st();
  check('Harley crawls under the cliff', s.dog.x > 5730 && Math.abs(s.dog.y - G) < 4, `x=${s.dog.x.toFixed(0)}`);

  // --- 5: pressure plate + hatch + rune stone
  await heal();
  await tp('human', 6990); await tp('dog', 7070); await wait(500);
  await toastList();
  s = await st();
  check('Harley alone is too light for the plate', !s.gates.hatch && (await toastList()).includes('Harley est trop léger !'));
  await tp('dog', 7140); await select('human');
  await hold('d', 350); await wait(500);
  s = await st();
  check('Georges on the plate opens the hatch', s.gates.hatch, `x=${s.human.x.toFixed(0)}`);
  await select('dog');
  await hold('d', 1600);
  s = await st();
  check('Georges stays on the plate while Harley goes through', s.gates.hatch && s.dog.x > 7450 && Math.abs(s.human.x - 7070) < 50, `harley x=${s.dog.x.toFixed(0)} georges x=${s.human.x.toFixed(0)}`);
  await tp('dog', 7560); await wait(300);
  await page.keyboard.press('b'); await wait(1200);
  s = await st();
  check('barking opens the last rock door', s.gates.final && s.gates.hatch);
  await select('human');
  await hold('d', 1600);
  s = await st();
  check('Georges leaves the plate and walks through (door stays open)', s.human.x > 7450 && s.gates.hatch, `x=${s.human.x.toFixed(0)}`);
  // a held gate never closes on someone: hold again via a fresh check on a plate gate
  const crush = await E(() => {
    const sc = window.__game.scene.getScene('Game');
    const g = sc.level.gates.find((x) => x.id === 'hatch');
    g.setActivated(false); // un-latch for the test
    g.setHeld(true);
    const dog = sc.chars.byId('dog');
    dog.teleport(7262, 896);
    g.setHeld(false);
    return g.isOpen;
  });
  check('a gate never closes onto a character', crush === true);
  await E(() => { const sc = window.__game.scene.getScene('Game'); sc.chars.byId('dog').teleport(7600, 896); sc.level.gates.find((x) => x.id === 'hatch').setActivated(true); });

  // --- 6: the Trafic
  await select('dog');
  await tp('dog', 8700); await wait(600);
  s = await st();
  check('one character alone does not finish', !s.finished && (await toastList()).includes('Il manque Georges !'));
  await tp('human', 8800); await wait(500);
  s = await st();
  check('both at the Trafic: level complete', s.finished);
  await wait(2600);
  const van = await E(() => window.__game.scene.getScene('Game').level.vehicle.x);
  check('the Trafic drives away', van > 9000, `van x=${van.toFixed(0)}`);
  await wait(2500);
  const end = await E(() => {
    const flat = (l) => l.flatMap((o) => (o.list ? flat(o.list) : [o]));
    return flat(window.__game.scene.getScene('UI').children.list).filter((o) => o.type === 'Text').map((o) => o.text);
  });
  check('end screen: "Enfin ! On peut rentrer !" + Niveau suivant', end.some((t) => t.replace(/\u200C/g, '') === 'Enfin ! On peut rentrer !') && end.some((t) => t.includes('Niveau suivant')), end.slice(-6).join(' | '));
  const save = await E(() => JSON.parse(localStorage.getItem('gh_progress_v1') || '{}'));
  check('progress saved (level 2 completed)', !!save.best?.forest2 && save.unlocked.includes('forest2'), JSON.stringify(save));
  check('biscuits were collected along the way', s.biscuits > 3, `${s.biscuits}`);
  await page.screenshot({ path: process.env.SHOT || '/tmp/forest2-end.png' });
  check('no errors in the console', errors.length === 0, errors.slice(0, 5).join(' | '));

  // --- mobile: touch switch button
  const ctx = await browser.newContext({ ...devices['iPhone 13 landscape'] });
  const m = await ctx.newPage();
  await m.goto(BASE + '?level=forest2');
  await m.waitForFunction(() => window.__game?.scene.getScene('Game')?.chars, null, { timeout: 20000 });
  await m.waitForTimeout(1500);
  const pos = await m.evaluate(() => {
    const u = window.__game.scene.getScene('UI');
    const b = u.touch.switchBtn;
    const c = window.__game.canvas.getBoundingClientRect();
    const sx = c.width / window.__game.scale.width;
    return { x: c.left + b.x * sx, y: c.top + b.y * sx, active: window.__game.scene.getScene('Game').chars.active.id };
  });
  await m.touchscreen.tap(pos.x, pos.y); await m.waitForTimeout(400);
  const act2 = await m.evaluate(() => window.__game.scene.getScene('Game').chars.active.id);
  check('mobile: tapping CHANGER switches character', pos.active === 'human' && act2 === 'dog', `${pos.active} → ${act2}`);
  await m.screenshot({ path: process.env.SHOT_MOBILE || '/tmp/forest2-mobile.png' });

  const failed = results.filter((r) => !r.ok);
  console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
  await browser.close();
  process.exit(failed.length ? 1 : 0);
})();
