/**
 * Automated play-test: drives the real game in Chromium with the keyboard and
 * checks every prototype mechanic through the live game state.
 *   npm run dev   (in another terminal)
 *   node tests/playtest.cjs [url]
 */
const { chromium } = require('playwright');
const { openTitleMenu, steadyLoop } = require('./lib-title.cjs');
const URL = process.argv[2] || 'http://localhost:5173/';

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
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(URL);
  // --- title screen → press Enter → game
  await page.waitForFunction(() => window.__game && window.__game.scene.isActive('Title'), null, { timeout: 15000 });
  await openTitleMenu(page);
  check('title screen shown first', await page.evaluate(() => window.__game.scene.isActive('Title') && !window.__game.scene.isActive('Game')));
  if (process.env.TITLE_SHOT) await page.screenshot({ path: process.env.TITLE_SHOT });
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => window.__game.scene.getScene('Game')?.chars, null, { timeout: 15000 });
  check('Enter on the title starts the game', await page.evaluate(() => window.__game.scene.isActive('Game') && !window.__game.scene.isActive('Title')));
  // the title starts level 1 (forest, see tests/forest.cjs); this suite runs on the test level
  await page.goto(URL + (URL.includes('?') ? '&' : '?') + 'level=test');
  await page.waitForFunction(() => window.__game && window.__game.scene.getScene('Game')?.chars, null, { timeout: 15000 });
  await steadyLoop(page);
  await page.waitForTimeout(800);

  const G = (fn, arg) => page.evaluate(fn, arg);
  // record every animation start inside the page (robust against slow frame rates)
  await G(() => { const sc = window.__game.scene.getScene('Game'); window.__animLog = [];
    sc.chars.characters.forEach((c) => c.on('animationstart', (a) => window.__animLog.push(a.key))); });
  const clearLog = () => G(() => { window.__animLog.length = 0; });
  const logHas = (k) => G((k) => window.__animLog.includes(k), k);
  const state = () => G(() => {
    const s = window.__game.scene.getScene('Game');
    const pick = (c) => ({ id: c.id, x: c.x, y: c.y, vx: c.body.velocity.x, vy: c.body.velocity.y, ground: c.onGround,
      health: c.health, dead: c.dead, anim: c.anims.currentAnim ? c.anims.currentAnim.key : null, controlled: c.isControlled, action: c.anim.actionName });
    return { active: s.chars.active.id, human: pick(s.chars.byId('human')), dog: pick(s.chars.byId('dog')),
      biscuits: s.collectibles.collected, total: s.collectibles.total, cam: s.cameras.main.scrollX };
  });
  const hold = async (key, ms) => { await page.keyboard.down(key); await page.waitForTimeout(ms); await page.keyboard.up(key); };
  const tap = async (key) => { await page.keyboard.press(key); await page.waitForTimeout(60); };
  const teleport = (id, x, y) => G(([id, x, y]) => { const s = window.__game.scene.getScene('Game'); s.chars.byId(id).teleport(x, y); }, [id, x, y]);
  const setActive = async (id) => { for (let i = 0; i < 2; i++) { if ((await state()).active === id) return; await tap('Tab'); } };
  const wait = (ms) => page.waitForTimeout(ms);

  // --- characters & sprites
  let s = await state();
  const sheets = (who, names) => G(([who, names]) => { const t = window.__game.textures; return names.map(n => { const tx = t.get(who + '_' + n); return [n, tx.frameTotal - 1, tx.get(0).width, tx.get(0).height]; }); }, [who, names]);
  const tex = await sheets('dog', ['idle','run','jump','fall','landing','hurt','interact','bark','sniff','dig']);
  check('dog spritesheets loaded & sliced', tex.every(([, n, w, h]) => n > 0 && w === 264 && h === 228), JSON.stringify(tex.map(([n, f]) => n + ':' + f)));
  const htex = await sheets('human', ['idle','run','jump','fall','landing','hurt','interact','death']);
  const expected = { idle: 6, run: 8, jump: 4, fall: 2, landing: 3, hurt: 3, interact: 4, death: 5 };
  check('human spritesheets loaded & sliced', htex.every(([n, f, w, h]) => f === expected[n] && w === 272 && h === 296), JSON.stringify(htex.map(([n, f]) => n + ':' + f)));
  check('human idle animation', s.human.anim === 'human:idle', s.human.anim);
  check('both characters spawned', s.human && s.dog && s.human.ground && s.dog.ground);
  check('idle animation when still', s.dog.anim === 'dog:idle');

  // --- movement (human)
  const x0 = s.human.x;
  await page.keyboard.down('d'); await wait(500);
  s = await state();
  check('human moves right (D)', s.human.x > x0 + 20 && s.human.vx > 250, `dx=${(s.human.x - x0).toFixed(0)} vx=${s.human.vx.toFixed(0)}`);
  check('human run animation', s.human.anim === 'human:run', s.human.anim);
  await page.keyboard.up('d'); await wait(400);
  s = await state();
  check('human decelerates to a stop', Math.abs(s.human.vx) < 1, `vx=${s.human.vx}`);
  const x1 = s.human.x;
  await hold('ArrowLeft', 300);
  s = await state();
  check('human moves left (arrow)', s.human.x < x1);

  // --- jump: full height (on clear ground, away from the dog so the jump can't land on it)
  await teleport('human', 380, 920);
  await wait(500);
  const yGround = (await state()).human.y;
  await page.keyboard.down('Space');
  let apex = yGround;
  for (let i = 0; i < 40; i++) { const st = await state(); apex = Math.min(apex, st.human.y); await wait(16); }
  await page.keyboard.up('Space');
  await wait(600);
  s = await state();
  check('jump reaches configured height (~140px)', yGround - apex > 115 && yGround - apex < 160, `height=${(yGround - apex).toFixed(0)}`);
  check('lands back on the ground (no fall-through)', s.human.ground && Math.abs(s.human.y - yGround) < 2, `ground=${s.human.ground} y=${s.human.y.toFixed(0)} yGround=${yGround.toFixed(0)} anim=${s.human.anim}`);

  // --- variable jump (short tap)
  await tap('Space');
  apex = yGround;
  for (let i = 0; i < 30; i++) { const st = await state(); apex = Math.min(apex, st.human.y); await wait(16); }
  check('short tap = lower jump (variable height)', yGround - apex < 100, `height=${(yGround - apex).toFixed(0)}`);
  await wait(500);

  // --- no double jump: press jump while falling from high above the ground (landing is far away,
  //     so a jump-buffer can't explain an upward velocity)
  await teleport('human', 380, 300); await wait(300);
  await tap('Space');
  let vyUpAgain = false;
  for (let i = 0; i < 8; i++) { const st = await state(); if (st.human.vy < -100) vyUpAgain = true; await wait(20); }
  check('double jump disabled', !vyUpAgain);
  await wait(500);

  // --- switching
  await teleport('human', 60, 920); await wait(300); // keep Georges out of the dog's way
  const humanPos = (await state()).human;
  await tap('Tab');
  s = await state();
  check('switch human → dog (TAB)', s.active === 'dog' && s.dog.controlled && !s.human.controlled);
  await page.keyboard.down('d'); await wait(400);
  s = await state();
  check('dog runs (run animation)', s.dog.anim === 'dog:run' && s.dog.vx > 0, s.dog.anim);
  check('inactive human keeps its position', Math.abs(s.human.x - humanPos.x) < 1);
  await page.keyboard.up('d'); await wait(300);
  await clearLog();
  await page.keyboard.down('Space'); await wait(120);
  check('dog jump animation while rising', await logHas('dog:jump'));
  await wait(650);
  await page.keyboard.up('Space');
  await wait(1200);
  check('dog fall animation while descending', await logHas('dog:fall'));
  check('dog landing animation on touchdown', await logHas('dog:landing'), await G(() => JSON.stringify(window.__animLog) + ' ' + JSON.stringify(window.__game.scene.getScene('Game').chars.byId('dog').body.position)));
  await wait(500);
  s = await state();
  check('dog back to idle', s.dog.anim === 'dog:idle', s.dog.anim);
  await tap('Tab');
  s = await state();
  check('switch dog → human', s.active === 'human');
  await wait(900);
  s = await state();
  // the camera is clamped to the level bounds, so compare with the clamped expectation
  check('camera follows the active character', Math.abs(s.cam - Math.max(0, s.human.x - 640)) < 260, `scrollX ${s.cam.toFixed(0)} human ${s.human.x.toFixed(0)}`);
  await teleport('human', 1700, 920); await wait(1500);
  s = await state();
  check('camera re-centres on a far-away character', Math.abs(s.cam + 640 - s.human.x) < 200, `cam centre ${(s.cam + 640).toFixed(0)} human ${s.human.x.toFixed(0)}`);

  // --- biscuits
  // each character is dropped onto a biscuit that nothing else could have taken earlier (no timing-dependent run)
  const b0 = s.biscuits;
  await teleport('human', 810, 850); await wait(600);
  s = await state();
  check('biscuit collected by human, counter +1', s.biscuits === b0 + 1, `${b0} → ${s.biscuits} / ${s.total}`);
  await setActive('dog');
  await teleport('dog', 1100, 690); await wait(600);
  s = await state();
  check('biscuit collected by dog', s.biscuits === b0 + 2, `${s.biscuits}`);

  // --- hurt (thorns)
  await teleport('dog', 1180, 920); await wait(100);
  await hold('d', 400);
  let sawHurt = false;
  for (let i = 0; i < 20; i++) { const st = await state(); if (st.dog.anim === 'dog:hurt') sawHurt = true; await wait(16); }
  check('thorns: hurt animation + knock-back', sawHurt);
  s = await state();
  check('thorns cost one heart (3 → 2)', s.dog.health === 2, `health=${s.dog.health}`);
  await wait(1300);

  // --- fall in pit → respawn
  await teleport('dog', 1470, 700); await wait(2400);
  await wait(1800); // respawn invulnerability lasts longer in wall-clock time when rendering is slow
  s = await state();
  check('falling in a pit respawns the character', s.dog.y <= 921 && s.dog.ground, `y=${s.dog.y.toFixed(0)} x=${s.dog.x.toFixed(0)}`);

  check('falling in a pit costs one heart (2 → 1)', s.dog.health === 1, `health=${s.dog.health}`);

  // --- last heart lost on thorns: death animation, then respawn with full health
  await teleport('dog', 1180, 920); await wait(150);
  await hold('d', 500);
  await wait(300);
  s = await state();
  check('losing the last heart triggers the death state', s.dog.dead && s.dog.health === 0, `dead=${s.dog.dead} health=${s.dog.health}`);
  await wait(2200);
  s = await state();
  check('respawn after death restores full health', !s.dog.dead && s.dog.health === 3 && s.dog.ground, `health=${s.dog.health} dead=${s.dog.dead}`);

  // --- interact button with nothing to dig must NOT sniff
  await teleport('dog', 800, 920); await wait(200);
  await tap('e'); await wait(200);
  s = await state();
  check('E with nothing to dig does not trigger sniff', s.dog.anim !== 'dog:sniff', s.dog.anim);
  await wait(300);

  // --- human falls in the pit: death animation then respawn
  await setActive('human');
  await G(() => { window.__game.scene.getScene('Game').chars.byId('human').health = 1; });
  await teleport('human', 1470, 900); await wait(900);
  s = await state();
  check('human death animation when falling in a pit', s.human.anim === 'human:death', s.human.anim);
  await wait(2400);
  s = await state();
  check('human respawns after death with full health', s.human.ground && s.human.y <= 921 && s.human.health === 3, `x=${s.human.x.toFixed(0)} health=${s.human.health}`);
  await setActive('dog');

  // --- sniff hidden biscuits
  const hiddenBefore = await G(() => window.__game.scene.getScene('Game').level.biscuits.filter(b => b.hidden).length);
  await teleport('dog', 2120, 920); await wait(150);
  await tap('r'); await wait(150);
  s = await state();
  check('sniff animation (R)', s.dog.anim === 'dog:sniff', s.dog.anim);
  await wait(900);
  const hiddenAfter = await G(() => window.__game.scene.getScene('Game').level.biscuits.filter(b => b.hidden).length);
  check('sniff reveals hidden biscuits', hiddenAfter === hiddenBefore - 2, `${hiddenBefore} → ${hiddenAfter}`);

  // --- crate push: dog cannot, human can
  const crateX = () => G(() => window.__game.scene.getScene('Game').level.crates[0].x);
  await teleport('dog', 1780, 920); await wait(200);
  const c0 = await crateX();
  await hold('d', 700);
  const c1 = await crateX();
  check('dog cannot push the crate', Math.abs(c1 - c0) < 2, `crate dx=${(c1 - c0).toFixed(1)}`);
  await teleport('dog', 1650, 920);
  await setActive('human');
  await teleport('human', 1780, 920); await wait(200);
  await hold('d', 900);
  const c2 = await crateX();
  check('human pushes the crate', c2 - c1 > 40, `crate dx=${(c2 - c1).toFixed(0)}`);
  await hold('d', 6000);
  const c3 = await crateX();
  if (process.env.DEBUG && c3 < 2250) console.log(await G(() => { const s = window.__game.scene.getScene('Game'); const h = s.chars.byId('human'); const d = s.chars.byId('dog'); const c = s.level.crates[0];
    return { hx: h.x, hy: h.y, hvx: h.body.velocity.x, dx: d.x, dy: d.y, cx: c.x, cy: c.y, cb: JSON.stringify(c.body.blocked), ct: JSON.stringify(c.body.touching), anim: h.anim.actionName }; }));
  check('crate stops against the ledge', c3 > 2250 && c3 <= 2300 - 39, `crate x=${c3.toFixed(0)}`);
  // climb: crate → ledge
  // step back, jump onto the crate, then onto the ledge
  await hold('a', 350); await wait(200);
  await page.keyboard.down('d');
  await hold('Space', 350); await wait(900);
  s = await state();
  check('human can stand on the crate', Math.abs(s.human.y - 840) < 3, `y=${s.human.y.toFixed(0)}`);
  await hold('Space', 350); await wait(900);
  await page.keyboard.up('d'); await wait(300);
  s = await state();
  check('human climbs the ledge using the crate', s.human.y <= 721 && s.human.x > 2300, `x=${s.human.x.toFixed(0)} y=${s.human.y.toFixed(0)}`);

  // --- lever (human only)
  const gateOpen = (i) => G((i) => !window.__game.scene.getScene('Game').level.gates[i].body.enable, i);
  await setActive('dog'); await teleport('dog', 2540, 720); await wait(200);
  await tap('e'); await wait(400);
  check('dog cannot use the lever', !(await gateOpen(0)));
  await setActive('human'); await teleport('human', 2540, 720); await wait(200);
  await tap('e'); await wait(120);
  s = await state();
  check('human interact animation on the lever', s.human.anim === 'human:interact', s.human.anim);
  await wait(500);
  check('human activates the lever → gate opens', await gateOpen(0));
  await teleport('human', 2850, 720); await wait(100);
  await hold('d', 500);
  s = await state();
  check('human walks through the opened gate', s.human.x > 2940, `x=${s.human.x.toFixed(0)}`);

  // --- tunnel: human blocked, dog passes
  await teleport('human', 3700, 920); await wait(100);
  await hold('d', 1200);
  s = await state();
  check('human cannot enter the narrow tunnel', s.human.x < 3800, `x=${s.human.x.toFixed(0)}`);
  await setActive('dog'); await teleport('dog', 3700, 920); await wait(100);
  await hold('d', 1300);
  s = await state();
  check('dog goes through the tunnel', s.dog.x > 4000, `x=${s.dog.x.toFixed(0)}`);

  // --- dig
  const bTotal = await G(() => window.__game.scene.getScene('Game').level.biscuits.length);
  await teleport('dog', 4140, 920); await wait(200);
  await tap('e'); await wait(150);
  s = await state();
  check('dig animation (E on dig spot)', s.dog.anim === 'dog:dig', s.dog.anim);
  await wait(1100);
  const bTotal2 = await G(() => window.__game.scene.getScene('Game').level.biscuits.length);
  check('digging reveals a buried biscuit', bTotal2 === bTotal + 1);

  // --- bark → gate 2
  await teleport('dog', 4560, 920); await wait(200);
  await tap('b'); await wait(150);
  s = await state();
  check('bark animation (B)', s.dog.anim === 'dog:bark', s.dog.anim);
  await wait(600);
  check('barking at the bell opens gate 2', await gateOpen(1));
  await setActive('human'); await wait(100);
  await hold('d', 1400);
  s = await state();
  check('human passes through opened gate 2', s.human.x > 4000, `x=${s.human.x.toFixed(0)}`);

  // --- moving platform carries the character
  await teleport('human', 4760, 920); await wait(100);
  const mp = () => G(() => { const m = window.__game.scene.getScene('Game').level.movingPlatforms[0]; return { x: m.x, y: m.body.top }; });
  // wait for the platform to be at its left end
  for (let i = 0; i < 200; i++) { const m = await mp(); if (m.x < 4905) break; await wait(50); }
  await page.keyboard.down('d'); await hold('Space', 200); await wait(250); await page.keyboard.up('d');
  await wait(500);
  const onP = await state(); const m1 = await mp();
  await wait(1200);
  const onP2 = await state(); const m2 = await mp();
  check('moving platform carries the character', onP.human.ground && onP2.human.ground && Math.abs((onP2.human.x - onP.human.x) - (m2.x - m1.x)) < 12,
    `char dx=${(onP2.human.x - onP.human.x).toFixed(0)} platform dx=${(m2.x - m1.x).toFixed(0)}`);

  // --- goal
  await teleport('human', 6380, 920); await teleport('dog', 6440, 920); await wait(400);
  const done = await G(() => window.__game.scene.getScene('Game').finished);
  check('level complete when both characters reach the goal', done);
  await page.screenshot({ path: process.env.SHOT || 'playtest-end.png' });

  check('no runtime errors', errors.length === 0, errors.slice(0, 3).join(' | '));
  const failed = results.filter((r) => !r.ok);
  console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
  await browser.close();
  process.exit(failed.length ? 1 : 0);
})();
