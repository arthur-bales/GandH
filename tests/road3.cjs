/**
 * Play-test of level 3 (driving the Trafic home). Drives the real game in Chromium.
 *   npm run dev   (in another terminal)
 *   node tests/road3.cjs [url]          SHOTS=<dir> also saves screenshots
 */
const { chromium, devices } = require('playwright');
const { openTitleMenu } = require('./lib-title.cjs');
const BASE = process.argv[2] || 'http://localhost:5173/';
const SHOTS = process.env.SHOTS;

const results = [];
function check(name, ok, info = '') {
  results.push({ name, ok, info });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${info ? '  — ' + info : ''}`);
}

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.stack || e.message));
  page.on('console', (m) => { if (m.type() === 'error' || (m.type() === 'warning' && /\[(level|assets)/.test(m.text()))) errors.push(m.text()); });
  const E = (fn, arg) => page.evaluate(fn, arg);
  const wait = (ms) => page.waitForTimeout(ms);
  /** Waits `ms` of GAME time (headless browsers run below 60 fps: Phaser then plays in slow motion). */
  const gwait = async (ms, pg = page) => {
    const t0 = await pg.evaluate(() => window.__game.scene.getScene('Drive').simTime);
    await pg.waitForFunction((t) => window.__game.scene.getScene('Drive').simTime >= t, t0 + ms / 1000, { timeout: ms * 10 + 5000, polling: 16 });
  };
  const shot = async (name) => { if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}.png` }); };
  const st = () => E(() => {
    const s = window.__game.scene.getScene('Drive');
    const cam = s.cameras.main;
    return { phase: s.phase, x: s.van.x, y: s.van.y, v: s.van.speed, grounded: s.van.grounded, ko: s.enemies.knocked, koTotal: s.enemies.total,
      hit: s.enemies.enemies.filter((e) => e.hit).length, b: s.collectibles.collected, bTotal: s.collectibles.total, flashed: s.flashed,
      screenX: s.van.x - cam.scrollX, camW: cam.width, ctrl: s.van.controlsEnabled };
  });
  const hudTexts = () => E(() => {
    const flat = (l) => l.flatMap((o) => (o.list ? flat(o.list) : [o]));
    return flat(window.__game.scene.getScene('DriveUI').children.list).filter((o) => o.type === 'Text' && o.visible && o.alpha > 0).map((o) => o.text.replace(/\u200C/g, ''));
  });
  /** Puts the van at x with a speed (keeps the road / camera consistent). */
  const place = (x, v) => E(([x, v]) => {
    const s = window.__game.scene.getScene('Drive');
    s.van.x = x; s.van.y = s.road.groundY(x); s.van.vy = 0; s.van.grounded = true; s.van.speed = v;
    s.cameras.main.scrollX = Math.max(0, x - s.cameras.main.width * 0.25);
  }, [x, v]);
  const sample = async (ms, step = 100) => { const out = []; for (let t = 0; t < ms; t += step) { out.push((await st()).v); await gwait(step); } return out; };
  await E(() => localStorage.removeItem('gh_progress_v1')).catch(() => {});

  // ------------------------------------------------------------------ loading
  await page.goto(BASE + '?level=road3');
  await E(() => localStorage.removeItem('gh_progress_v1'));
  await page.waitForFunction(() => window.__game?.scene.getScene('Drive')?.van, null, { timeout: 20000 });
  await wait(400);
  let s = await st();
  check('level 3 loads in its own scene (Drive + DriveUI)', await E(() => window.__game.scene.isActive('Drive') && window.__game.scene.isActive('DriveUI') && !window.__game.scene.isActive('Game')));
  const tex = await E(() => {
    const t = window.__game.textures;
    const img = (k) => { const i = t.get(k).getSourceImage(); return [i.width, i.height]; };
    const s = window.__game.scene.getScene('Drive');
    return { van: s.van.root.list[0].list[0].texture.key, vanSize: img('trafic'), villainFrames: t.get('villain').frameTotal - 1, house: img('road_house'), road: img('road_tile'),
      wheels: t.exists('trafic_wheel_rear') && t.exists('trafic_wheel_front'), houseKey: s.road.house.texture.key };
  });
  check('the van is the Trafic asset (640×303) with spinning wheels cut from it', tex.van === 'trafic' && tex.vanSize[0] === 640 && tex.wheels, JSON.stringify(tex.vanSize));
  check('villain spritesheet: 4 poses', tex.villainFrames === 4, `${tex.villainFrames}`);
  check('house = the provided house asset', tex.houseKey === 'road_house' && tex.house[0] > 300, JSON.stringify(tex.house));
  check(`protesters placed (${s.koTotal}) and biscuits (${s.bTotal})`, s.koTotal >= 20 && s.bTotal >= 25);

  // ------------------------------------------------------------------ intro
  check('intro: the van waits', s.phase === 'intro' && !s.ctrl);
  await gwait(1200);
  let texts = await hudTexts();
  await shot('01-intro');
  check('dialog: Georges « Bon, cette fois, on rentre à la maison. »', texts.some((t) => t.startsWith('Bon, cette fois')), texts.filter((t) => t.length > 3).slice(0, 6).join(' | '));
  await page.waitForFunction(() => window.__game.scene.getScene('Drive').phase === 'drive', null, { timeout: 8000 });
  texts = await hudTexts();
  check('Harley answers « Wouf ! » before the start', await E(() => window.__sfxLog.includes('bark')));
  check('controls card shown', texts.some((t) => t.includes('accélérer')), '');
  await shot('02-controls');

  // ------------------------------------------------------------------ driving
  await page.keyboard.down('ArrowRight');
  const acc = await sample(2000, 200);
  await page.keyboard.up('ArrowRight');
  await place(420, (await st()).v); // keep the next trials away from the first protester
  const inc = acc.every((v, i) => i === 0 || v >= acc[i - 1] - 0.5);
  check('acceleration is progressive (speed rises over ~2 s, never jumps)', inc && acc[1] < 300 && acc[acc.length - 1] > 450, acc.map((v) => v.toFixed(0)).join(' '));
  await page.keyboard.down('d');
  await gwait(2500);
  s = await st();
  check('top speed reached and capped (D key too)', s.v <= 761 && s.v > 700, s.v.toFixed(0));
  check('camera keeps the van on the left third, road ahead visible', s.screenX > s.camW * 0.15 && s.screenX < s.camW * 0.4, `${(s.screenX / s.camW * 100).toFixed(0)} %`);
  await shot('03-speed');
  await page.keyboard.up('d');
  await place(420, 760);
  const coast = await sample(600, 200);
  await page.keyboard.down('ArrowLeft');
  const brake = await sample(600, 200);
  await page.keyboard.up('ArrowLeft');
  const rate = (a) => (a[0] - a[a.length - 1]) / ((a.length - 1) * 0.2);
  check('coasting slows down gently', rate(coast) > 50 && rate(coast) < 400, `${rate(coast).toFixed(0)} px/s²`);
  check('braking is reactive (much stronger)', rate(brake) > 3 * rate(coast), `${rate(brake).toFixed(0)} px/s²`);
  await page.keyboard.down('ArrowLeft'); await gwait(800); await page.keyboard.up('ArrowLeft');
  s = await st();
  check('the van stops (no reverse)', s.v === 0, s.v.toFixed(1));

  // ------------------------------------------------------------------ collisions
  // first protester (x 2700): arrive fast
  await place(2350, 520);
  await page.keyboard.down('ArrowRight');
  await gwait(900);
  s = await st();
  check('knocking a protester over at speed', s.ko === 1 && s.hit === 1, `ko=${s.ko}`);
  check('the van keeps rolling after the hit', s.v > 400, s.v.toFixed(0));
  await page.keyboard.up('ArrowRight');
  await shot('04-hit');
  await place(2750, 0); // parked where he stood (and far from the second protester)
  await gwait(800);
  s = await st();
  check('a protester is only counted once', s.ko === 1 && s.hit === 1, `ko=${s.ko}`);
  check('HUD counter shows 1 / ' + s.koTotal, (await hudTexts()).includes(`1 / ${s.koTotal}`));
  const flyer = await E(() => { const e = window.__game.scene.getScene('Drive').enemies.enemies[0]; return { hit: e.hit, active: e.sprite.active, y: e.sprite.y }; });
  check('the knocked protester flew off and was removed (cartoon, no gore)', flyer.hit && (!flyer.active || flyer.y < 300), JSON.stringify(flyer));

  // too slow: the second protester (x 3700) stands firm
  await place(3700 - 175, 130);
  await gwait(700);
  s = await st();
  const e2 = await E(() => window.__game.scene.getScene('Drive').enemies.enemies[1].hit);
  check('too slow: the protester stands firm, the van bounces back', !e2 && s.ko === 1 && s.x < 3700 - 150, `x=${s.x.toFixed(0)}`);
  check('"Trop lent !" hint', (await hudTexts()).some((t) => t.startsWith('Trop lent')));

  // horn
  await place(3200, 0);
  await gwait(200);
  await page.keyboard.press('Space');
  await gwait(150);
  const scared = await E(() => window.__game.scene.getScene('Drive').enemies.enemies[1].state);
  check('Space = horn: the protester ahead jumps and freezes', scared === 'scared' && (await E(() => window.__sfxLog.includes('honk'))), scared);

  // biscuits along the road (trail at 4050)
  const b0 = (await st()).b;
  await place(3900, 300);
  await page.keyboard.down('ArrowRight'); await gwait(2200); await page.keyboard.up('ArrowRight');
  s = await st();
  check('biscuits are collected by the van', s.b >= b0 + 2, `${b0} → ${s.b}`);
  check('the third protester was knocked over on the way', s.ko === 2, `ko=${s.ko}`);

  // ------------------------------------------------------------------ bump
  const bump = await E(() => window.__game.scene.getScene('Drive').def.bumps[0]);
  // (the van is held level here: its balance is tested below)
  await E(() => { const s = window.__game.scene.getScene('Drive'); s.events.on('preupdate', (window.__level = () => { if (!s.van.grounded && !s.van.crashed) { s.van.root.rotation = 0; s.van.spin = 0; } })); });
  await place(bump - 700, 760);
  const b1 = (await st()).b;
  await page.keyboard.down('ArrowRight');
  let air = 0, minY = 9999;
  for (let i = 0; i < 40; i++) { const q = await st(); if (!q.grounded) air++; minY = Math.min(minY, q.y); if (air === 5 && !q.grounded) await shot('05-jump'); if (air > 0 && q.grounded) break; await gwait(50); }
  await page.keyboard.up('ArrowRight');
  s = await st();
  check('the van follows the bump and takes off at speed', air >= 5 && minY < 380, `air frames ${air}, top y ${minY.toFixed(0)}`);
  check('flying collects the biscuits above the bump', s.b >= b1 + 3, `${b1} → ${s.b}`);
  check('the van lands back on the road', s.grounded);
  await place(bump - 700, 0); // stopped: must not roll on into the speed-camera zone
  check('a level landing is no accident', await E(() => window.__game.scene.getScene('Drive').crashes === 0));

  // ------------------------------------------------------------------ trials: balance, accidents, checkpoints, obstacles
  const trial = () => E(() => { const s = window.__game.scene.getScene('Drive'); return { crashes: s.crashes, phase: s.phase, x: s.van.x, v: s.van.speed, respawn: s.checkpoints.respawnX, spin: s.van.spin, grounded: s.van.grounded, ctrl: s.van.controlsEnabled }; });
  const inAir = () => page.waitForFunction(() => { const v = window.__game.scene.getScene('Drive').van; return !v.grounded && v.airTime > 0.1; }, null, { timeout: 15000, polling: 16 });
  const obstacle = await E(() => window.__game.scene.getScene('Drive').def.obstacles[0].x);
  const bump2 = await E(() => window.__game.scene.getScene('Drive').def.bumps[1]);
  await place(bump2 - 400, 760);
  await page.keyboard.down('ArrowRight'); await inAir(); await gwait(900); await page.keyboard.up('ArrowRight');
  await gwait(700);
  let q = await trial();
  check('held level, the van clears the log at full speed', q.crashes === 0 && q.x > obstacle + 100, `x=${q.x.toFixed(0)} log=${obstacle}`);
  await E(() => window.__game.scene.getScene('Drive').events.off('preupdate', window.__level));

  await place(bump - 400, 760);
  await page.keyboard.down('ArrowRight'); await inAir(); await gwait(250);
  const up = (await trial()).spin;
  await page.keyboard.up('ArrowRight');
  await page.keyboard.down('ArrowLeft'); await gwait(450);
  const down = (await trial()).spin;
  await page.keyboard.up('ArrowLeft');
  check('in the air: throttle lifts the nose, brake drops it', up < -0.3 && down > up + 0.5, `${up.toFixed(2)} → ${down.toFixed(2)} rad/s`);
  await page.waitForFunction(() => { const s = window.__game.scene.getScene('Drive'); return s.phase === 'drive' && s.van.grounded; }, null, { timeout: 15000 });

  const crashes0 = (await trial()).crashes;
  await place(bump - 400, 760);
  await page.keyboard.down('ArrowRight');
  await page.waitForFunction((n) => window.__game.scene.getScene('Drive').crashes > n, crashes0, { timeout: 15000 });
  await page.keyboard.up('ArrowRight');
  await gwait(200);
  await shot('05b-crash');
  q = await trial();
  check('throttle held during the whole jump: accident', q.phase === 'crash' && !q.ctrl, q.phase);
  await page.waitForFunction(() => window.__game.scene.getScene('Drive').phase === 'drive', null, { timeout: 15000 });
  q = await trial();
  check('starts again, stopped, from the last checkpoint', q.v < 60 && Math.abs(q.x - q.respawn) < 60 && q.ctrl, `x=${q.x.toFixed(0)} checkpoint=${q.respawn}`);

  // throttle released during the jump: the van levels itself and lands safely
  await place(bump - 400, 760);
  await page.keyboard.down('ArrowRight'); await inAir(); await gwait(350); await page.keyboard.up('ArrowRight');
  await page.waitForFunction(() => { const s = window.__game.scene.getScene('Drive'); return s.phase !== 'drive' || s.van.grounded; }, null, { timeout: 15000, polling: 16 });
  q = await trial();
  check('throttle released during the jump: the van levels itself, no accident', q.phase === 'drive' && q.crashes === crashes0 + 1, `crashes ${q.crashes}`);

  await place(obstacle - 400, 300);
  await page.waitForFunction((n) => window.__game.scene.getScene('Drive').crashes > n, crashes0 + 1, { timeout: 15000 }).catch(() => {});
  q = await trial();
  check('running into an obstacle: accident', q.crashes === crashes0 + 2, `${q.crashes}`);
  await page.waitForFunction(() => window.__game.scene.getScene('Drive').phase === 'drive', null, { timeout: 15000 });

  // ------------------------------------------------------------------ speed camera
  check('not flashed outside the zone', (await st()).flashed === 0);
  await place(8150, 700);
  const b2 = (await st()).b;
  await page.keyboard.down('ArrowRight'); await gwait(500);
  texts = await hudTexts();
  check('speed-camera zone: limit sign shown on the speedometer', texts.includes('60'));
  await page.keyboard.up('ArrowRight'); await gwait(300);
  s = await st();
  texts = await hudTexts();
  check('flashed over 60 km/h: fine in biscuits', s.flashed === 1 && texts.some((t) => t.startsWith('Flashé')), `${texts.find((t) => t.startsWith('Flashé'))} (${b2} → ${s.b})`);
  await shot('06-radar');

  // ------------------------------------------------------------------ groups / marchers
  const before = (await st()).ko;
  await place(18500, 600);
  await page.keyboard.down('ArrowRight'); await gwait(3200); await page.keyboard.up('ArrowRight');
  s = await st();
  check('last stretch: a group of protesters cleared in a row', s.ko >= before + 4, `${before} → ${s.ko}`);
  const marchers = await E(() => window.__game.scene.getScene('Drive').enemies.enemies.filter((e) => e.def.kind !== 'static').map((e) => Math.round(e.x - e.def.x)));
  check('moving protesters do move', marchers.some((d) => d !== 0), marchers.join(','));
  check('every protester counted at most once', s.ko === s.hit, `${s.ko} / ${s.hit}`);

  // ------------------------------------------------------------------ pause
  await page.keyboard.press('Escape'); await wait(300);
  const paused = await E(() => window.__game.scene.isPaused('Drive'));
  texts = await hudTexts();
  check('Échap pauses (menu shown)', paused && texts.includes('Reprendre'));
  const x0 = (await st()).x;
  await wait(400);
  check('nothing moves while paused', Math.abs((await st()).x - x0) < 0.01);
  await page.keyboard.press('Escape'); await wait(300);
  check('Échap resumes', !(await E(() => window.__game.scene.isPaused('Drive'))));

  // ------------------------------------------------------------------ arrival
  await place(23700, 650);
  await page.keyboard.down('ArrowRight'); await gwait(1200); await page.keyboard.up('ArrowRight');
  s = await st();
  check('arrival: the autopilot takes the wheel', s.phase === 'arrival' || s.phase === 'done', s.phase);
  await page.waitForFunction(() => window.__game.scene.getScene('Drive').phase === 'done', null, { timeout: 10000 }).catch(() => {});
  s = await st();
  const house = await E(() => { const s = window.__game.scene.getScene('Drive'); return { x: s.road.house.x, stop: s.def.house.stopX, w: s.road.house.displayWidth }; });
  check('the Trafic slows down and stops in front of the house', s.phase === 'done' && s.v === 0 && Math.abs(s.x - house.stop) < 3, `x=${s.x.toFixed(1)} stop=${house.stop}`);
  await gwait(1600);
  await shot('07-home');
  texts = await hudTexts();
  check('« Enfin à la maison ! »', texts.includes('Enfin à la maison !'));
  check('Georges and Harley get out and walk to the door', await E(() => window.__game.scene.getScene('Drive').children.list.filter((o) => o.type === 'Sprite' && /^(human|dog)_/.test(o.texture.key)).length === 2));
  await gwait(3200);
  texts = await hudTexts();
  await shot('08-end');
  check('end screen: stats + Niveau suivant / Rejouer / Menu', texts.some((t) => t.includes('Méchants écartés')) && await E(() => window.__game.scene.getScene('DriveUI').children.list.some((o) => o.list && o.list.some((i) => i.type === 'Image' && i.texture.key === 'end_road'))) && texts.some((t) => t.startsWith('Niveau suivant')) && texts.includes('Rejouer'), texts.filter((t) => t.length > 4).slice(-8).join(' | '));
  const save = await E(() => JSON.parse(localStorage.getItem('gh_progress_v1') || '{}'));
  check('level 4 unlocked and level 3 result saved', save.unlocked?.includes('level4') && save.best?.road3?.enemies >= 1, JSON.stringify(save));
  check('« Niveau 4 débloqué ! » on the end screen', texts.some((t) => t.includes('Niveau 4 débloqué')));
  // "Niveau suivant" → comic page about level 4 → Continuer → level 4
  const clickBtn = (label) => E((l) => {
    const flat = (a) => a.flatMap((o) => (o.list ? [o, ...flat(o.list)] : [o]));
    const b = flat(window.__game.scene.getScene('DriveUI').children.list).find((o) => o.list && o.list.some((t) => t.type === 'Text' && t.text.replace(/‌/g, '').includes(l)));
    if (b) { b.emit('pointerdown'); b.emit('pointerup'); }
    return !!b;
  }, label);
  check('Niveau suivant is clickable', await clickBtn('Niveau suivant'));
  await wait(900);
  await shot('11-story-level4');
  check('comic page of level 4 shown after Niveau suivant', await E(() => window.__game.scene.getScene('DriveUI').children.list.some((o) => o.list && o.list.some((i) => i.type === 'Image' && i.texture.key === 'story_level4'))));
  check('Continuer button on the comic page', (await hudTexts()).some((t) => t.startsWith('Continuer')));
  await clickBtn('Continuer');
  await wait(900);
  texts = await hudTexts();
  await page.waitForFunction(() => window.__game.scene.isActive('Boss') && window.__game.scene.getScene('Boss').boss, null, { timeout: 10000 }).catch(() => {});
  check('Continuer starts level 4 (the boss fight)', await E(() => window.__game.scene.isActive('Boss') && window.__game.scene.isActive('BossUI') && !window.__game.scene.isActive('Drive') && !window.__game.scene.isActive('DriveUI')));
  check('no errors in the console', errors.length === 0, errors.slice(0, 3).join(' | '));

  // ------------------------------------------------------------------ title screen: level buttons
  await page.goto(BASE);
  await page.waitForFunction(() => window.__game?.scene.isActive('Title'), null, { timeout: 20000 });
  await openTitleMenu(page);
  const lv = await E(() => window.__game.scene.getScene('Title').children.list.filter((o) => o.getData && o.getData('level')).map((o) => o.getData('level')));
  check('title screen lists Niveau 3 and Niveau 4', lv.includes('road3') && lv.includes('level4'), lv.join(','));

  // ------------------------------------------------------------------ mobile: touch pedals (continuous press)
  const ctx = await browser.newContext({ ...devices['iPhone 13 landscape'] });
  const m = await ctx.newPage();
  const merr = [];
  m.on('pageerror', (e) => merr.push(e.message));
  await m.goto(BASE + '?level=road3');
  await m.waitForFunction(() => window.__game?.scene.getScene('Drive')?.van, null, { timeout: 20000 });
  await m.waitForFunction(() => window.__game.scene.getScene('Drive').phase === 'drive', null, { timeout: 40000 });
  const pos = await m.evaluate(() => {
    const u = window.__game.scene.getScene('DriveUI');
    const c = window.__game.canvas.getBoundingClientRect();
    const k = c.width / window.__game.scale.width;
    const at = (id) => { const p = u.pedals.pedals.find((q) => q.id === id); return { x: c.left + p.x * k, y: c.top + p.y * k, visible: p.gfx.visible }; };
    return { gas: at('throttle'), brake: at('brake'), horn: at('horn') };
  });
  check('mobile: GAZ / FREIN / KLAXON pedals shown', pos.gas.visible && pos.brake.visible && pos.horn.visible);
  const cdp = await ctx.newCDPSession(m);
  const touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map((p, i) => ({ x: p.x, y: p.y, id: i })) });
  await touch('touchStart', [pos.gas]);
  await gwait(1000, m);
  const v1 = await m.evaluate(() => window.__game.scene.getScene('Drive').van.speed);
  await gwait(500, m);
  const v2 = await m.evaluate(() => window.__game.scene.getScene('Drive').van.speed);
  await touch('touchEnd', []);
  check('mobile: holding GAZ accelerates continuously', v1 > 200 && v2 > v1, `${v1.toFixed(0)} → ${v2.toFixed(0)}`);
  await touch('touchStart', [pos.brake]);
  await gwait(500, m);
  const v3 = await m.evaluate(() => window.__game.scene.getScene('Drive').van.speed);
  await touch('touchEnd', []);
  check('mobile: holding FREIN brakes', v3 < v2 * 0.3, `${v2.toFixed(0)} → ${v3.toFixed(0)}`);
  await m.evaluate(() => { window.__sfxLog.length = 0; });
  await touch('touchStart', [pos.horn]); await m.waitForTimeout(80); await touch('touchEnd', []);
  await m.waitForTimeout(200);
  check('mobile: KLAXON button honks', await m.evaluate(() => window.__sfxLog.includes('honk')));
  // pause button
  const pb = await m.evaluate(() => { const u = window.__game.scene.getScene('DriveUI'); const c = window.__game.canvas.getBoundingClientRect(); const k = c.width / window.__game.scale.width; return { x: c.left + u.pauseBtn.x * k, y: c.top + u.pauseBtn.y * k }; });
  await m.touchscreen.tap(pb.x, pb.y); await m.waitForTimeout(300);
  check('mobile: pause button', await m.evaluate(() => window.__game.scene.isPaused('Drive')));
  if (SHOTS) await m.screenshot({ path: `${SHOTS}/09-mobile-pause.png` });
  await m.evaluate(() => window.__game.scene.getScene('DriveUI').togglePause()); // "Reprendre"
  await m.waitForTimeout(300);
  check('mobile: resumed', !(await m.evaluate(() => window.__game.scene.isPaused('Drive'))));
  if (SHOTS) await m.screenshot({ path: `${SHOTS}/10-mobile.png` });
  check('mobile: no errors', merr.length === 0, merr.join(' | '));

  const failed = results.filter((r) => !r.ok);
  console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
  await browser.close();
  process.exit(failed.length ? 1 : 0);
})();
