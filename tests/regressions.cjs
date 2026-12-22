/**
 * Regression checks for bugs fixed after the level 4 release. Drives the real game in Chromium.
 *   npm run dev   (in another terminal)
 *   node tests/regressions.cjs [url]
 *
 *  - the platformer HUD is rebuilt for each level ("Niveau suivant" from level 1 to level 2,
 *    "Recommencer"): hearts of both characters, story card, contextual hints;
 *  - the end screens survive a window resize / phone rotation (platformer, driving, boss);
 *  - the static decor hidden off screen comes back when the camera reaches it.
 */
const { chromium } = require('playwright');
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
  const E = (fn, arg) => page.evaluate(fn, arg);
  const wait = (ms) => page.waitForTimeout(ms);
  const flat = `const flat = (l) => l.flatMap((o) => (o.list ? flat(o.list) : [o]));`;
  const uiTexts = (key) => E(new Function('key', `${flat} const u = window.__game.scene.getScene(key); return flat(u.children.list).filter((o) => o.type === 'Text' && o.visible).map((o) => o.text);`), key);

  // ------------------------------------------------------------------ level 1 → level 2
  await page.goto(BASE + '?level=forest1');
  await page.waitForFunction(() => window.__game?.scene.getScene('Game')?.chars, null, { timeout: 20000 });
  await wait(800);
  const hud = () => E(() => {
    const u = window.__game.scene.getScene('UI');
    const g = window.__game.scene.getScene('Game');
    return { level: g.level.def.id, rows: [...u.hearts.keys()], introShown: g.introShown, introOpen: g.introOpen };
  });
  let h = await hud();
  check('level 1: one row of hearts (Harley alone)', h.rows.join() === 'dog', h.rows.join());

  await E(() => window.__game.scene.getScene('Game').startLevel('forest2'));
  await page.waitForFunction(() => window.__game.scene.getScene('Game')?.level?.def.id === 'forest2' && window.__game.scene.isActive('UI'), null, { timeout: 20000 });
  await wait(1500);
  h = await hud();
  check('"Niveau suivant" to level 2 rebuilds the HUD: hearts of Georges and Harley', h.rows.length === 2, h.rows.join());
  check('level 2 story card is shown', h.introShown && h.introOpen);
  // the hints wait for the story card, then show up
  await page.keyboard.press('ArrowLeft');
  await page.waitForFunction(() => !window.__game.scene.getScene('Game').introOpen, null, { timeout: 15000 });
  await wait(600);
  const hints = await E(() => window.__game.scene.getScene('Game').level.hints.filter((x) => x.hint.visible).length);
  check('level 2 hints are shown once the story card is closed', hints > 0, `${hints} visible`);

  await E(() => window.__game.scene.getScene('Game').restartLevel());
  await wait(1500);
  h = await hud();
  check('"Recommencer" shows the story card again', h.level === 'forest2' && h.introShown && h.introOpen);

  // ------------------------------------------------------------------ decor culling
  const decor = await E(() => {
    const g = window.__game.scene.getScene('Game');
    const c = g.level.culler;
    const cam = g.cameras.main.worldView;
    const list = g.children.list.filter((o) => o.type === 'Image' && o.scrollFactorX === 1);
    return { culled: c.size, visible: list.filter((o) => o.visible).length, total: list.length, view: [cam.x, cam.right] };
  });
  check('off-screen decor is hidden', decor.culled > 100 && decor.visible < decor.total / 2, JSON.stringify(decor));
  await E(() => { const g = window.__game.scene.getScene('Game'); const d = g.chars.byId('dog'); g.chars.switchNext(); d.teleport(g.level.def.width - 600, 300); });
  await wait(2500);
  const far = await E(() => {
    const g = window.__game.scene.getScene('Game');
    const v = g.cameras.main.worldView;
    const inView = g.children.list.filter((o) => o.type === 'Image' && o.scrollFactorX === 1 && o.depth <= 0.5 && o.x > v.x + 50 && o.x < v.right - 50 && o.y > v.y && o.y < v.bottom);
    return { n: inView.length, hidden: inView.filter((o) => !o.visible).length };
  });
  check('decor reappears when the camera reaches it', far.n > 0 && far.hidden === 0, JSON.stringify(far));

  // ------------------------------------------------------------------ platformer end screen + resize
  await E(() => window.__game.scene.getScene('Game').restartLevel());
  await wait(1200);
  await E(() => { const g = window.__game.scene.getScene('Game'); const r = g.level.goal.rect; g.chars.characters.forEach((c) => c.teleport(r.centerX, r.bottom - 6)); });
  await page.waitForFunction(() => !!window.__game.scene.getScene('Game').result, null, { timeout: 20000 });
  await wait(2500);
  check('platformer end screen shown', (await uiTexts('UI')).includes('Rejouer'));
  await page.setViewportSize({ width: 1500, height: 700 });
  await wait(1500);
  check('platformer end screen still there after a resize / rotation', (await uiTexts('UI')).includes('Rejouer'));
  await page.setViewportSize({ width: 1280, height: 720 });

  // ------------------------------------------------------------------ driving end screen + resize
  await page.goto(BASE + '?level=road3');
  await page.waitForFunction(() => window.__game?.scene.getScene('Drive')?.van, null, { timeout: 20000 });
  await wait(800);
  // skipping the intro while a line is being written used to freeze the game
  await E(() => {
    const u = window.__game.scene.getScene('DriveUI');
    u.dialog('human', 'Bon, cette fois, on rentre à la maison.');
    u.dialog(null, '');
  });
  await wait(1500);
  const f0 = await E(() => window.__game.loop.frame);
  await wait(500);
  check('level 3: skipping the dialog mid-sentence does not freeze the game', (await E(() => window.__game.loop.frame)) > f0 && errors.length === 0, errors.join(' | '));
  await E(() => window.__game.scene.getScene('Drive').atHome());
  await page.waitForFunction(() => !!window.__game.scene.getScene('Drive').result, null, { timeout: 30000 });
  await wait(800);
  check('driving end screen shown', (await uiTexts('DriveUI')).includes('Rejouer'));
  await page.setViewportSize({ width: 1500, height: 700 });
  await wait(1500);
  check('driving end screen still there after a resize / rotation', (await uiTexts('DriveUI')).includes('Rejouer'));
  await page.setViewportSize({ width: 1280, height: 720 });

  // ------------------------------------------------------------------ boss game over + resize
  await page.goto(BASE + '?level=level4');
  await page.waitForFunction(() => window.__game?.scene.getScene('Boss')?.harley, null, { timeout: 20000 });
  await wait(800);
  await E(() => { const s = window.__game.scene.getScene('Boss'); s.phase = 'fight'; s.defeat(); });
  await page.waitForFunction(() => !!window.__game.scene.getScene('Boss').result, null, { timeout: 30000 });
  await wait(800);
  check('boss game-over panel shown', (await uiTexts('BossUI')).includes('Réessayer'));
  await page.setViewportSize({ width: 1500, height: 700 });
  await wait(1500);
  check('boss game-over panel still there after a resize / rotation', (await uiTexts('BossUI')).includes('Réessayer'));
  const cam = await E(() => { const s = window.__game.scene.getScene('Boss'); const c = s.cameras.main; return { mid: c.midPoint.x, arena: s.arena.width / 2 }; });
  check('boss room stays centred after a resize', Math.abs(cam.mid - cam.arena) < 2, JSON.stringify(cam));

  check('no runtime errors', errors.length === 0, errors.join(' | '));
  const failed = results.filter((r) => !r.ok).length;
  console.log(`\n${results.length - failed}/${results.length} checks passed`);
  await browser.close();
  process.exit(failed ? 1 : 0);
})();
