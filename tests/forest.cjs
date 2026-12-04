/**
 * Play-test of level 1 (forest, Harley only). Drives the real game in Chromium.
 *   npm run dev   (in another terminal)
 *   node tests/forest.cjs [url]
 */
const { chromium } = require('playwright');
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

  // --- title → Jouer → forest
  await page.goto(BASE);
  await page.waitForFunction(() => window.__game && window.__game.scene.isActive('Title'), null, { timeout: 20000 });
  await page.waitForTimeout(1500);
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => window.__game.scene.getScene('Game')?.chars, null, { timeout: 20000 });
  await page.waitForTimeout(800);

  const G_ = (fn, arg) => page.evaluate(fn, arg);
  const wait = (ms) => page.waitForTimeout(ms);
  const hold = async (key, ms) => { await page.keyboard.down(key); await wait(ms); await page.keyboard.up(key); };
  const dog = () => G_(() => { const d = window.__game.scene.getScene('Game').chars.active;
    return { id: d.id, x: d.x, y: d.y, vy: d.body.velocity.y, ground: d.onGround, health: d.health }; });
  const teleport = (x, y) => G_(([x, y]) => window.__game.scene.getScene('Game').chars.active.teleport(x, y), [x, y]);
  const level = () => G_(() => { const s = window.__game.scene.getScene('Game'); return {
    id: s.level.def.id, chars: s.chars.characters.map((c) => c.id), npcs: [...s.npcs.keys()],
    biscuits: s.collectibles.collected, total: s.collectibles.total,
    hidden: s.level.biscuits.filter((b) => b.hidden).length, finished: s.finished }; });

  let L = await level();
  check('Jouer starts the forest level', L.id === 'forest1', L.id);
  check('only Harley is playable', L.chars.length === 1 && L.chars[0] === 'dog', L.chars.join(','));
  check('Georges waits in the level (NPC)', L.npcs.includes('human'));
  const ui = await G_(() => { const u = window.__game.scene.getScene('UI');
    const texts = u.children.list.flatMap((o) => (o.list ? o.list : [o])).filter((o) => o.type === 'Text').map((o) => o.text);
    return { texts, switchVisible: u.touch.switchBtn.gfx.visible }; });
  check('switch button hidden (single character)', !ui.switchVisible);
  check('story intro shown', ui.texts.some((t) => t.includes('perdu dans la forêt')));
  const tex = await G_(() => ['forest_bg', 'forest_tiles', 'forest_trap_open', 'forest_trap_closed', 'forest_runestone', 'forest_door_arch', 'forest_mushroom_purple_big', 'forest_log_long1']
    .filter((k) => !window.__game.textures.exists(k)));
  check('forest textures loaded', tex.length === 0, tex.join(','));
  check('biscuit total', L.total >= 18, `${L.total}`);

  // --- every floating platform / ledge is within Harley's jump: a step of at most (jump height - 23) px up
  // from a platform within 220 px sideways, or a bounce pad close enough that launches high enough
  const unreachable = await G_(() => {
    const sc = window.__game.scene.getScene('Game');
    const def = sc.level.def;
    const jump = sc.chars.active.def.movement.jumpHeight - 23;
    const pads = def.objects.filter((o) => o.type === 'bouncePad');
    const gap = (a, b) => Math.max(0, Math.max(a.x, b.x) - Math.min(a.x + a.width, b.x + b.width));
    const groundTop = Math.max(...def.platforms.map((q) => q.y));
    const mustReach = def.platforms.filter((p) => p.oneWay || (p.y > 500 && p.y < 800));
    return mustReach.filter((p) => {
      const step = def.platforms.some((q) => q !== p && q.y > p.y && q.y - p.y <= jump && gap(p, q) <= 220);
      const pad = pads.some((o) => gap(p, { x: o.x, width: 0 }) <= 220 && o.height >= groundTop - p.y + 10);
      return !(step || pad);
    }).map((p) => `${p.sprite ?? p.style}@${p.x},${p.y}`);
  });
  check("all floating platforms are within Harley's jump", unreachable.length === 0, unreachable.join(' '));

  // --- run & jump
  let d = await dog();
  const x0 = d.x;
  await hold('d', 500);
  d = await dog();
  check('Harley runs', d.x > x0 + 80, `dx=${(d.x - x0).toFixed(0)}`);
  check('Harley stands on the forest ground', d.ground && Math.abs(d.y - G) < 3, `y=${d.y.toFixed(1)}`);

  // --- sniff reveals the hidden biscuit near the sign
  await teleport(1250, G); await wait(300);
  const h0 = (await level()).hidden;
  await page.keyboard.press('r'); await wait(1500);
  check('sniff reveals a hidden biscuit', (await level()).hidden < h0, `${h0} → ${(await level()).hidden}`);

  // --- wolf traps hurt
  await teleport(1900, G); await wait(300);
  const hp0 = (await dog()).health;
  await hold('d', 450); await wait(300);
  check('wolf trap hurts Harley', (await dog()).health < hp0);
  await G_(() => window.__game.scene.getScene('Game').chars.active.restoreHealth());

  const sfx = () => G_(() => window.__sfxLog.slice());
  await G_(() => { window.__sfxLog.length = 0; });
  await teleport(2380, G); await wait(1400); await page.keyboard.press('Space'); await wait(300);
  check('jump plays a sound', (await sfx()).includes('jump'), (await sfx()).join(','));

  // --- dig
  await teleport(2380, G); await wait(1400);
  const b0 = (await level()).biscuits;
  await page.keyboard.press('e'); await wait(2200);
  check('digging gives a biscuit', (await level()).biscuits > b0, `${b0} → ${(await level()).biscuits}`);
  check('dig + biscuit sounds', (await sfx()).includes('dig') && (await sfx()).includes('biscuit'), (await sfx()).join(','));

  // --- bounce mushroom up to the high ledge
  await teleport(2650, G - 300); await wait(50);
  let minY = 9999;
  for (let i = 0; i < 25; i++) { minY = Math.min(minY, (await dog()).y); await wait(40); }
  check('mushroom bounces Harley high', minY < G - 420, `apex y=${minY.toFixed(0)} (ledge top ${G - 320})`);
  await teleport(2650, G - 300); await wait(250);
  await hold('d', 1300); await wait(400);
  d = await dog();
  check('bounce + run lands on the high ledge', d.x > 2760 && Math.abs(d.y - (G - 320)) < 4, `x=${d.x.toFixed(0)} y=${d.y.toFixed(0)}`);

  // --- burrow
  await teleport(3820, G); await wait(300);
  await hold('d', 1600);
  d = await dog();
  check('Harley crawls through the burrow', d.x > 4230 && Math.abs(d.y - G) < 4, `x=${d.x.toFixed(0)}`);

  // --- rune stone / door
  const doorOpen = () => G_(() => !window.__game.scene.getScene('Game').level.gates[0].body.enable);
  await teleport(4470, G); await wait(300);
  await hold('d', 700);
  d = await dog();
  check('door blocks the way before barking', d.x < 4560 && !(await doorOpen()), `x=${d.x.toFixed(0)}`);
  await page.keyboard.press('b'); await wait(1200);
  check('barking at the rune stone opens the door', await doorOpen());
  check('bark plays a sound', (await sfx()).includes('bark'));
  await hold('d', 600);
  check('Harley goes through the door', (await dog()).x > 4660);

  // --- drifting logs
  const log = () => G_(() => { const m = window.__game.scene.getScene('Game').level.movingPlatforms[0]; return { x: m.x, top: m.body.top }; });
  let lg = await log();
  await teleport(lg.x, lg.top - 20); await wait(500);
  // sample while the log is moving (it pauses at both ends)
  let d1, l1, d2, l2;
  for (let i = 0; i < 4; i++) {
    d1 = await dog(); l1 = await log();
    await wait(700);
    d2 = await dog(); l2 = await log();
    if (Math.abs(l2.x - l1.x) > 8) break;
  }
  check('Harley rides a drifting log', d2.ground && Math.abs((d2.x - d1.x) - (l2.x - l1.x)) < 25 && Math.abs(l2.x - l1.x) > 8,
    `dog dx=${(d2.x - d1.x).toFixed(0)} log dx=${(l2.x - l1.x).toFixed(0)}`);

  // --- pit costs a heart, respawn at the lantern
  await G_(() => window.__game.scene.getScene('Game').chars.active.restoreHealth());
  await teleport(5000, 1150); await wait(1600);
  d = await dog();
  check('falling in the gorge: -1 heart and respawn', d.health === 2 && d.y <= G + 2 && d.x < 4900, `hp=${d.health} x=${d.x.toFixed(0)}`);

  // --- reunion
  await page.screenshot({ path: process.env.SHOT_MID || '/tmp/forest-mid.png' });
  await teleport(7150, G); await wait(300);
  await hold('d', 700); await wait(2200);
  L = await level();
  check('reaching Georges completes the level', L.finished);
  const endTexts = await G_(() => {
    const flat = (l) => l.flatMap((o) => (o.list ? flat(o.list) : [o]));
    return flat(window.__game.scene.getScene('UI').children.list).filter((o) => o.type === 'Text').map((o) => o.text);
  });
  check('end screen shown with Niveau suivant', endTexts.some((t) => t.includes('Niveau suivant')) && endTexts.includes('Rejouer'));
  await page.screenshot({ path: process.env.SHOT || '/tmp/forest-end.png' });
  const unlocked = await G_(() => JSON.parse(localStorage.getItem('gh_progress_v1') || '{}').unlocked || []);
  check('level 2 unlocked', unlocked.includes('forest2'), unlocked.join(','));
  await G_(() => {
    const flat = (l) => l.flatMap((o) => (o.list ? [o, ...flat(o.list)] : [o]));
    const btn = flat(window.__game.scene.getScene('UI').children.list).find((o) => o.list && o.list.some((t) => t.type === 'Text' && t.text.includes('Niveau suivant')));
    btn.emit('pointerdown');
  });
  await page.waitForFunction(() => window.__game.scene.getScene('Game')?.level?.def.id === 'forest2' && window.__game.scene.getScene('Game').chars, null, { timeout: 15000 }).catch(() => {});
  const next2 = await G_(() => { const sc = window.__game.scene.getScene('Game'); return { id: sc.level.def.id, chars: sc.chars.characters.map((c) => c.id) }; });
  check('Niveau suivant starts level 2 with both characters', next2.id === "forest2" && next2.chars.length === 2, JSON.stringify(next2));
  await page.waitForTimeout(1200);
  const hud = await G_(() => { const u = window.__game.scene.getScene('UI'); return { sw: u.touch.switchBtn.gfx.visible, n: u.playable.length }; });
  check('level 2 HUD after Niveau suivant: switch button + both characters', hud.sw && hud.n === 2, JSON.stringify(hud));
  await page.keyboard.press('Tab'); await wait(300);
  check('TAB switches character after Niveau suivant', (await G_(() => window.__game.scene.getScene('Game').chars.active.id)) === 'dog');
  // title screen: JOUER now continues at level 2, level buttons shown
  await page.goto(BASE);
  await page.waitForFunction(() => window.__game && window.__game.scene.isActive('Title'), null, { timeout: 20000 });
  await page.waitForTimeout(1800);
  const lvl = await G_(() => window.__game.scene.getScene('Title').children.list.filter((o) => o.getData && o.getData('level')).map((o) => o.getData('level')));
  check('title shows the level buttons', lvl.join(',') === 'forest1,forest2', lvl.join(','));
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => window.__game.scene.getScene('Game')?.chars, null, { timeout: 20000 });
  check('JOUER continues at the last unlocked level', (await G_(() => window.__game.scene.getScene('Game').level.def.id)) === 'forest2');

  check('no errors in the console', errors.length === 0, errors.slice(0, 5).join(' | '));
  const failed = results.filter((r) => !r.ok);
  console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
  await browser.close();
  process.exit(failed.length ? 1 : 0);
})();
