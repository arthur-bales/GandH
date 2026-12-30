/**
 * Play-test of level 4 (boss fight Harley vs Poupy the chihuahua). Drives the real game in Chromium.
 *   npm run dev   (in another terminal)
 *   node tests/level4.cjs [url]          SHOTS=<dir> also saves screenshots
 *
 * Inputs go through the same path as the touch buttons (window.__virtualInput),
 * driven once per game step by a small "bot" (game 'prestep' event), so dodges
 * are timed on the game clock even when headless Chromium runs below 60 fps.
 */
const { chromium, devices } = require('playwright');
const BASE = process.argv[2] || 'http://localhost:5173/';
const SHOTS = process.env.SHOTS;

const results = [];
function check(name, ok, info = '') {
  results.push({ name, ok: !!ok, info });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${info ? '  — ' + info : ''}`);
}

/** Installed in the page: per-step bot + helpers. */
function installHelpers() {
  if (window.__helpers) return;
  window.__helpers = true;
  const G = window.__game;
  const V = window.__virtualInput;
  const S = () => G.scene.getScene('Boss');
  window.__bot = null;
  window.__botLog = [];
  G.events.on('prestep', () => {
    const s = S();
    // the touch buttons write the held state every frame: let the bot drive it instead
    const u = G.scene.getScene('BossUI');
    if (u?.touch && !u.touch.__patched) {
      const orig = u.touch.update.bind(u.touch);
      u.touch.update = () => { if (!window.__bot) orig(); };
      u.touch.__patched = true;
    }
    if (!window.__bot || !s || !s.sys.isActive() || !s.harley) return;
    window.__bot(s, V);
  });
  // ---- bot behaviours
  window.__bots = {
    idle(s, V) { V.left = V.right = V.jump = V.bark = false; },
    /** Jumps when the charging chihuahua gets close. */
    jumpCharge(s, V) {
      const dx = s.boss.x - s.harley.x;
      const coming = s.ai.state === 'charge' && Math.sign(dx) === -Math.sign(s.ai.vx || dx) && Math.abs(dx) < 175;
      V.jump = coming || (V.jump && !s.harley.body.blocked.down);
      V.left = V.right = V.bark = false;
    },
    /** Walks away while the bite is announced. */
    fleeBite(s, V) {
      const away = s.harley.x >= s.boss.x ? 1 : -1;
      const flee = s.ai.state === 'biteWindup' || s.ai.state === 'bite';
      V.right = flee && away > 0;
      V.left = flee && away < 0;
      V.jump = V.bark = false;
    },
    /** Plays the whole fight like a (careful) player. */
    player(s, V) {
      const h = s.harley;
      const ai = s.ai;
      const dx = s.boss.x - h.x;
      const ad = Math.abs(dx);
      const dir = Math.sign(dx) || 1;
      V.left = V.right = false;
      V.bark = false;
      const grounded = h.body.blocked.down;
      if (ai.state === 'charge') {
        const coming = Math.sign(ai.vx) === -dir;
        V.jump = (coming && ad < 175) || (V.jump && !grounded);
        return;
      }
      V.jump = V.jump && !grounded;
      if (ai.state === 'biteWindup' || ai.state === 'bite') {
        if (dir > 0) V.left = true; else V.right = true;
        return;
      }
      if (ai.vulnerable) {
        if (ad > 95) { if (dir > 0) V.right = true; else V.left = true; }
        if (ad < 150 && !window.__barkPrev) V.bark = true;
        window.__barkPrev = V.bark;
        return;
      }
      window.__barkPrev = false;
      // keep a safe distance (invites charges, which are easy to jump over)
      if (ad < 240) {
        const awayRight = dx < 0;
        const room = awayRight ? s.arena.right - h.x : h.x - s.arena.left;
        if (room > 90) { if (awayRight) V.right = true; else V.left = true; }
        else if (dir > 0) V.right = true; else V.left = true; // cornered: go past
      }
    },
  };
  /** Freezes the AI in idle (thinks for ever), places both. */
  window.__setup = (hx, bx) => {
    const s = S();
    s.ai.stop('idle');
    s.ai.t = 999;
    s.tweens.killTweensOf(s.boss);
    s.boss.lift = 0;
    s.boss.x = bx;
    s.boss.faceTowards(hx);
    s.boss.play('idle');
    s.harley.teleport(hx, s.arena.groundY - 2);
    s.harley.body.setVelocity(0, 0);
    s.harley.clearBlink();
    if (s.harley.health > 0) s.harley.restoreHealth();
    if (s.phase !== 'fight') throw new Error('setup outside the fight: ' + s.phase);
    s.harley.facing = bx >= hx ? 1 : -1;
    s.harley.setFlipX(s.harley.facing < 0);
    V.left = V.right = V.jump = V.bark = false;
  };
  /** Records state changes of the AI (time + state) */
  window.__states = [];
  G.events.on('prestep', () => {
    const s = S();
    if (!s || !s.ai || !s.sys.isActive()) return;
    const last = window.__states[window.__states.length - 1];
    if (!last || last.st !== s.ai.state) window.__states.push({ st: s.ai.state, t: s.simTime, anim: s.boss.sprite.anims.currentAnim?.key });
  });
}

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.stack || e.message));
  page.on('console', (m) => { if (m.type() === 'error' || (m.type() === 'warning' && /\[(level|assets)/.test(m.text()))) errors.push(m.text()); });
  const E = (fn, arg) => page.evaluate(fn, arg);
  const wait = (ms) => page.waitForTimeout(ms);
  const gwait = async (ms, pg = page) => {
    const t0 = await pg.evaluate(() => window.__game.scene.getScene('Boss').simTime);
    await pg.waitForFunction((t) => window.__game.scene.getScene('Boss').simTime >= t, t0 + ms / 1000, { timeout: ms * 12 + 5000, polling: 16 });
  };
  /** Waits (game time) until fn(scene) is true; returns false on timeout. */
  const until = async (fnSrc, maxMs, pg = page) => {
    const t0 = await pg.evaluate(() => window.__game.scene.getScene('Boss').simTime);
    try {
      await pg.waitForFunction(([src, t0, max]) => { const s = window.__game.scene.getScene('Boss'); return new Function('s', 'return ' + src)(s) || s.simTime - t0 > max; }, [fnSrc, t0, maxMs / 1000], { timeout: maxMs * 12 + 5000, polling: 16 });
    } catch { return false; }
    return pg.evaluate((src) => new Function('s', 'return ' + src)(window.__game.scene.getScene('Boss')), fnSrc);
  };
  const shot = async (name, pg = page) => { if (SHOTS) await pg.screenshot({ path: `${SHOTS}/${name}.png` }); };
  const st = (pg = page) => pg.evaluate(() => {
    const s = window.__game.scene.getScene('Boss');
    return { phase: s.phase, ai: s.ai.state, bx: s.boss.x, hx: s.harley.x, hy: s.harley.y, hp: s.harley.health, bhp: s.boss.health, lift: s.boss.lift,
      anim: s.boss.sprite.anims.currentAnim?.key, rage: s.ai.rage, zone: !!s.ai.dangerZone, vuln: s.ai.vulnerable, ctrl: s.harley.controlsEnabled };
  });
  const hudTexts = (pg = page) => pg.evaluate(() => {
    const flat = (l) => l.flatMap((o) => (o.list ? flat(o.list) : [o]));
    return flat(window.__game.scene.getScene('BossUI').children.list).filter((o) => o.type === 'Text' && o.visible && o.alpha > 0).map((o) => o.text.replace(/‌/g, ''));
  });
  const clickBtn = (label, pg = page) => pg.evaluate((l) => {
    const flat = (a) => a.flatMap((o) => (o.list ? [o, ...flat(o.list)] : [o]));
    const b = flat(window.__game.scene.getScene('BossUI').children.list).find((o) => o.list && o.list.some((t) => t.type === 'Text' && t.text.replace(/‌/g, '').includes(l)));
    if (b) { b.emit('pointerdown'); b.emit('pointerup'); }
    return !!b;
  }, label);
  const bot = (name) => E((n) => { window.__bot = n ? window.__bots[n] : null; if (!n) window.__bots.idle(null, window.__virtualInput); }, name);
  const setup = (hx, bx) => E(([a, b]) => window.__setup(a, b), [hx, bx]);
  const call = (method, ...args) => E(([m, a]) => window.__game.scene.getScene('Boss').ai[m](...a), [method, args]);
  const bossSaying = () => E(() => window.__game.scene.getScene('Boss').boss.saying);

  // ------------------------------------------------------------------ loading
  await page.goto(BASE + '?level=level4');
  await E(() => localStorage.removeItem('gh_progress_v1'));
  await page.goto(BASE + '?level=level4');
  await page.waitForFunction(() => window.__game?.scene.getScene('Boss')?.boss, null, { timeout: 20000 });
  await E(installHelpers);
  await wait(300);
  check('level 4 loads in its own scenes (Boss + BossUI)', await E(() => window.__game.scene.isActive('Boss') && window.__game.scene.isActive('BossUI') && !window.__game.scene.isActive('Game') && !window.__game.scene.isActive('Drive')));
  const tex = await E(() => {
    const t = window.__game.textures;
    const img = (k) => { const i = t.get(k).getSourceImage(); return [i.width, i.height]; };
    const s = window.__game.scene.getScene('Boss');
    const A = window.__game.anims;
    const fr = (k) => A.get(k)?.frames.map((f) => +f.frame.name) ?? [];
    return { frames: t.get('chihuahua').frameTotal - 1, sheet: img('chihuahua'), room: img('living_room'), side: img('living_room_side'), bossKey: s.boss.sprite.texture.key,
      idle: fr('chi:idle'), run: fr('chi:run'), attack: fr('chi:attack'), death: fr('chi:death'), windup: fr('chi:windup'), strike: fr('chi:strike'),
      dispH: s.boss.sprite.displayHeight, harleyH: s.harley.displayHeight, roomKey: s.children.list.some((o) => o.type === 'Image' && o.texture.key === 'living_room') ? 'living_room' : null };
  });
  check('chihuahua spritesheet: 24 frames (4 rows × 6) cut from the provided sheet', tex.frames === 24 && tex.sheet[0] === 1260 && tex.bossKey === 'chihuahua', `${tex.frames} frames, ${tex.sheet}`);
  check('real animations only: idle 0-5, run 6-11, attack 12-17, death 18-23', tex.idle.join() === '0,1,2,3,4,5' && tex.run.join() === '6,7,8,9,10,11' && tex.attack.join() === '12,13,14,15,16,17' && tex.death.join() === '18,19,20,21,22,23',
    `${tex.idle}|${tex.run}|${tex.attack}|${tex.death}`);
  check('attack phases use the attack row (windup 12-13, strike 14-15)', tex.windup.join() === '12,13' && tex.strike.join() === '14,15');
  check('living room background loaded (cleaned room + side strip)', tex.room[0] > 1200 && tex.side[0] === 108 && tex.roomKey === 'living_room', `${tex.room} / ${tex.side}`);
  check('the boss is small but readable next to Harley', tex.dispH > 80 && tex.dispH < tex.harleyH * 1.6, `boss ${tex.dispH.toFixed(0)} px, Harley ${tex.harleyH.toFixed(0)} px`);

  // ------------------------------------------------------------------ intro
  let s = await st();
  check('intro: the chihuahua is up on the couch, Harley has no control', s.phase === 'intro' && s.lift > 20 && s.ai === 'intro', `lift ${s.lift.toFixed(0)}`);
  await gwait(1300);
  await shot('l4-01-intro');
  check('intro: « Personne ne monte sur MON canapé ! »', (await bossSaying())?.startsWith('Personne ne monte'), await bossSaying());
  await until("s.phase === 'fight'", 8000);
  s = await st();
  let texts = await hudTexts();
  check('he jumps down from the couch, fight starts', s.phase === 'fight' && s.lift === 0);
  check('name « POUPY » and full health bar (6)', await E(() => { const u = window.__game.scene.getScene('BossUI'); return u.bar.visible && u.bar.hp === 6; }) && texts.includes('POUPY'));
  check('« COMBAT ! » announced', texts.some((t) => t.includes('COMBAT')), texts.filter((t) => t.length > 3).join(' | '));
  check('Harley sees his 3 hearts', s.hp === 3 && await E(() => window.__game.scene.getScene('BossUI').hearts.commandBuffer.length > 0));
  await gwait(900);
  const help = await E(() => window.__game.scene.getScene('BossUI').helpText);
  check('help card explains the dodge and the attack', /Saute/.test(help || '') && /Aboie/.test(help || ''), help);
  await shot('l4-02-fight');

  // ------------------------------------------------------------------ the AI moves on its own
  await bot('idle');
  await E(() => { window.__states.length = 0; });
  await gwait(6000);
  const seen = await E(() => window.__states.map((x) => x.st));
  check('the AI acts on its own (moves, winds up, attacks)', seen.includes('windup') || seen.includes('biteWindup'), [...new Set(seen)].join(','));
  check('the boss moves around the room', await E(() => window.__states.some((x) => x.anim === 'chi:run' || x.anim === 'chi:dash')));

  // ------------------------------------------------------------------ charge: telegraph, hit
  await setup(330, 820);
  await E(() => { window.__states.length = 0; });
  await call('toWindup');
  await gwait(150);
  s = await st();
  check('charge announced: crouch (windup anim) + « ! » warning + growl', s.ai === 'windup' && s.anim === 'chi:windup' && await E(() => window.__game.scene.getScene('Boss').boss.alert?.visible === true) && await E(() => window.__sfxLog.includes('growl')));
  await until("s.ai.state !== 'windup'", 3000);
  const tele = await E(() => { const a = window.__states.find((x) => x.st === 'windup'); const b = window.__states.find((x) => x.st === 'charge'); return b && a ? b.t - a.t : -1; });
  check('telegraph lasts long enough to react (≥ 0.6 s)', tele >= 0.6, `${tele.toFixed(2)} s`);
  s = await st();
  check('charge: dash animation (run frames, faster)', s.anim === 'chi:dash');
  await until('s.harley.health < 3', 3000);
  s = await st();
  check('the charge hurts a Harley who stays on the ground (−1 heart)', s.hp === 2, `hp ${s.hp}`);
  const hud = await E(() => window.__game.scene.getScene('BossUI').hearts.commandBuffer.length);
  check('hit feedback: « Aïe ! », hurt sound, Harley blinks', await E(() => window.__sfxLog.includes('hurt')) && await E(() => window.__game.scene.getScene('Boss').harley.isInvulnerable) && hud > 0);
  await until("s.ai.state === 'recovery'", 3000);
  s = await st();
  check('after the charge he is out of breath (vulnerable, stars)', s.ai === 'recovery' && s.vuln && await E(() => window.__game.scene.getScene('Boss').boss.sprite.anims.currentAnim.key === 'chi:pant'));
  await shot('l4-03-recovery');

  // dodge by jumping
  await E(() => { const s = window.__game.scene.getScene('Boss'); s.harley.restoreHealth(); });
  await setup(330, 820);
  await bot('jumpCharge');
  await call('toWindup');
  await until("s.ai.state === 'recovery' || s.harley.health < 3", 4000);
  s = await st();
  await bot(null);
  check('jumping over the charge avoids it (no damage, he passes under)', s.hp === 3 && s.bx < s.hx, `hp ${s.hp}, boss x ${s.bx.toFixed(0)} harley x ${s.hx.toFixed(0)}`);

  // wall slam
  await E(() => { const s = window.__game.scene.getScene('Boss'); window.__setup(s.arena.right - 70, 600); s.boss.faceTowards(s.arena.right); s.ai.aimX = s.arena.right - 70; s.ai.toWindup(); });
  await until("s.ai.state === 'recovery'", 4000);
  check('a charge into the wall: « BONK », longer stun', await E(() => { const s = window.__game.scene.getScene('Boss'); return s.ai.state === 'recovery' && s.ai.hitWall === true; }));

  // ------------------------------------------------------------------ bite
  await E(() => window.__game.scene.getScene('Boss').harley.restoreHealth());
  await setup(500, 600);
  await E(() => { window.__states.length = 0; });
  await call('toBiteWindup');
  await gwait(100);
  s = await st();
  check('bite announced (windup anim + yellow « ! »)', s.ai === 'biteWindup' && s.anim === 'chi:windup');
  await until("s.ai.state === 'biteRecover' || s.harley.health < 3", 3000);
  s = await st();
  const biteTele = await E(() => { const a = window.__states.find((x) => x.st === 'biteWindup'); const b = window.__states.find((x) => x.st === 'bite'); return b && a ? b.t - a.t : -1; });
  check('the bite hurts Harley if he stays (strike anim)', s.hp === 2 && await E(() => window.__states.some((x) => x.st === 'bite' && x.anim === 'chi:strike')), `hp ${s.hp}`);
  check('bite wind-up ≥ 0.4 s', biteTele >= 0.4, `${biteTele.toFixed(2)} s`);
  await E(() => window.__game.scene.getScene('Boss').harley.restoreHealth());
  await setup(500, 600);
  await bot('fleeBite');
  await call('toBiteWindup');
  await until("s.ai.state === 'biteRecover' || s.harley.health < 3", 3000);
  s = await st();
  await bot(null);
  check('stepping back avoids the bite', s.hp === 3 && s.ai === 'biteRecover', `hp ${s.hp} ${s.ai}`);

  // ------------------------------------------------------------------ Harley's attack
  await setup(500, 590);
  await E(() => { window.__sfxLog.length = 0; });
  await page.keyboard.press('b');
  await gwait(400);
  s = await st();
  check('bark (B) while he is on guard: no damage, « Même pas mal ! »-type line', s.bhp === 6 && /pas mal|chatouille|tout/.test((await bossSaying()) || ''), `${s.bhp} « ${await bossSaying()} »`);
  check('bark plays the bark sound', await E(() => window.__sfxLog.includes('bark')));
  await setup(500, 590);
  await E(() => { const s = window.__game.scene.getScene('Boss'); s.ai.state = 'recovery'; s.ai.t = 2; s.boss.play('pant'); });
  await page.keyboard.press('b');
  await gwait(300);
  s = await st();
  check('bark while he is out of breath: −1 HP, he is knocked back', s.bhp === 5 && s.ai === 'hurt' && s.bx > 590, `hp ${s.bhp} ${s.ai}`);
  check('hit feedback: hit + yelp sounds, flash', await E(() => window.__sfxLog.includes('hit')) && await gwait(100).then(() => E(() => window.__sfxLog.includes('yelp'))));
  const bar1 = await E(() => { const b = window.__game.scene.getScene('BossUI').bar; return { hp: b.hp, shown: b.shown, trail: b.trail }; });
  check('health bar drops to 5 with a draining trail', bar1.hp === 5 && bar1.trail > 5 - 0.01, JSON.stringify(bar1));
  await gwait(1000);
  const bar2 = await E(() => window.__game.scene.getScene('BossUI').bar.trail);
  check('…the trail catches up progressively', Math.abs(bar2 - 5) < 0.05, `${bar2}`);
  await shot('l4-04-hit');
  // he cannot be hit twice in a row (stun)
  await page.keyboard.press('b');
  await gwait(300);
  check('no double hit during his stun', (await st()).bhp === 5);
  // stomp
  await gwait(800);
  await setup(400, 600);
  await E(() => { const s = window.__game.scene.getScene('Boss'); s.ai.state = 'taunt'; s.ai.t = 3; s.harley.teleport(s.boss.body.centerX, s.arena.groundY - 160); s.harley.body.setVelocity(0, 200); });
  await until('s.boss.health < 5 || s.harley.body.blocked.down', 2000);
  s = await st();
  check('jumping on his head while he taunts: −1 HP, Harley bounces', s.bhp === 4, `hp ${s.bhp}`);

  // taunt = an opening
  await gwait(800);
  await setup(300, 800);
  await call('toTaunt');
  await gwait(200);
  s = await st();
  check('taunt: he shows off with a line and is open to attacks', s.ai === 'taunt' && s.vuln && !!(await bossSaying()), `« ${await bossSaying()} »`);
  await shot('l4-04b-taunt');

  // ------------------------------------------------------------------ rage at 4
  await gwait(800);
  await setup(500, 590);
  await E(() => { const s = window.__game.scene.getScene('Boss'); s.boss.health = 4; s.ai.state = 'recovery'; s.ai.t = 2; });
  await page.keyboard.press('b');
  await gwait(900);
  s = await st();
  texts = await hudTexts();
  check('at 3 HP he gets furious (rage: faster, double charge)', s.bhp === 3 && s.rage && texts.some((t) => t.includes('furieuse')), texts.filter((t) => t.length > 5).join(' | '));
  await setup(330, 900);
  await bot('jumpCharge');
  await E(() => { window.__states.length = 0; });
  await call('toWindup');
  await until("s.ai.state === 'recovery'", 6000);
  await bot(null);
  const charges = await E(() => window.__states.filter((x) => x.st === 'charge').length);
  const windups = await E(() => window.__states.filter((x) => x.st === 'windup').length);
  check('rage: two charges in a row, each announced', charges === 2 && windups === 2, `${windups} windups, ${charges} charges`);

  // ------------------------------------------------------------------ death + victory
  await gwait(400);
  await setup(500, 590);
  await E(() => { const s = window.__game.scene.getScene('Boss'); s.harley.restoreHealth(); s.boss.health = 1; s.ai.state = 'recovery'; s.ai.t = 2; });
  await E(() => { window.__sfxLog.length = 0; });
  await page.keyboard.press('b');
  await gwait(300);
  s = await st();
  check('last hit: death animation, AI disabled, no more damage zone', s.bhp === 0 && s.ai === 'dead' && s.anim === 'chi:death' && !s.zone, `${s.ai} ${s.anim}`);
  await gwait(1500);
  check('the death animation stays on its last frame (KO)', await E(() => +window.__game.scene.getScene('Boss').boss.sprite.frame.name === 23));
  s = await st();
  check('victory phase: Harley no longer controlled, victory music', s.phase === 'victory' && await E(() => window.__sfxLog.includes('victory')));
  texts = await hudTexts();
  check('« Le salon est à nouveau à Harley ! »', texts.some((t) => t.includes('Le salon est à nouveau à Harley')), texts.filter((t) => t.length > 5).join(' | '));
  await shot('l4-05-victory');
  await gwait(3000); await shot('l4-05b-couch');
  const couch = await until("s.harley.y < s.arena.groundY - 20 && s.harley.y > 0", 6000);
  check('Harley climbs back on HIS couch', couch);
  await until("window.__game.scene.getScene('BossUI').overlay", 7000);
  await wait(900);
  texts = await hudTexts();
  await shot('l4-06-panel');
  check('victory: illustrated end screen (picture of Georges and Harley on the couch)', await E(() => window.__game.scene.getScene('BossUI').children.list.some((o) => o.list && o.list.some((i) => i.type === 'Image' && i.texture.key === 'end_level4'))));
  check('end screen: result, time, hearts, Rejouer / Menu principal', texts.some((t) => t.includes('Le salon est à nouveau')) && texts.some((t) => t.includes('Temps :')) && texts.includes('Rejouer') && texts.includes('Menu principal'), texts.filter((t) => t.length > 4).join(' | '));
  check('last level of the game: no « Niveau suivant » button', !texts.some((t) => t.startsWith('Niveau suivant')));
  const save = await E(() => JSON.parse(localStorage.getItem('gh_progress_v1') || '{}'));
  check('level 4 validated in the save', save.best?.level4 && save.unlocked?.includes('level4'), JSON.stringify(save));
  // the end picture must not hide the stats: nothing overlaps the buttons
  const box = await E(() => { const u = window.__game.scene.getScene('BossUI'); const W = window.__game.scale.width, H = window.__game.scale.height; const flat = (a) => a.flatMap((o) => (o.list ? [o, ...flat(o.list)] : [o])); const bs = flat(u.children.list).filter((o) => o.list && o.list.some((t) => t.type === 'Text' && /Rejouer|Menu principal/.test(t.text))); return { W, H, ok: bs.every((b) => b.x > 0 && b.x < W && b.y > 0 && b.y < H), n: bs.length }; });
  check('buttons are on screen', box.ok && box.n === 2, JSON.stringify(box));

  // ------------------------------------------------------------------ replay: everything reset
  await clickBtn('Rejouer');
  await page.waitForFunction(() => window.__game.scene.getScene('Boss').phase === 'intro', null, { timeout: 5000 }).catch(() => {}); // short fade first
  await wait(400);
  s = await st();
  check('Rejouer: full reset (boss 6 HP, Harley 3 hearts, intro, no panel)', s.bhp === 6 && s.hp === 3 && s.phase === 'intro' && !(await E(() => window.__game.scene.getScene('BossUI').overlay)), JSON.stringify(s));
  // skip the intro
  await gwait(1200);
  await page.keyboard.press('Space');
  await gwait(300);
  s = await st();
  check('the intro can be skipped (Espace) after a second', s.phase === 'fight' && s.lift === 0, s.phase);
  check('…boss bar shown after skipping', await E(() => window.__game.scene.getScene('BossUI').bar.visible));

  // ------------------------------------------------------------------ pause
  await page.keyboard.press('p');
  await wait(300);
  texts = await hudTexts();
  check('pause (P): game frozen, menu shown', await E(() => window.__game.scene.isPaused('Boss')) && texts.includes('Reprendre') && texts.includes('Recommencer le combat'));
  await page.keyboard.press('p');
  await wait(300);
  check('…P again resumes', !(await E(() => window.__game.scene.isPaused('Boss'))));

  // ------------------------------------------------------------------ defeat
  await setup(330, 820);
  await E(() => { const s = window.__game.scene.getScene('Boss'); s.harley.health = 1; });
  await call('toWindup');
  await until("s.phase === 'defeat'", 4000);
  s = await st();
  check('last heart lost: defeat, the chihuahua gloats', s.phase === 'defeat' && s.hp === 0 && s.ai === 'gloat', `${s.phase} ${s.ai}`);
  await until("window.__game.scene.getScene('BossUI').overlay", 5000);
  await wait(600);
  texts = await hudTexts();
  await shot('l4-07-defeat');
  check('defeat screen « Harley est K.O. ! » + Réessayer', texts.includes('Harley est K.O. !') && texts.includes('Réessayer'), texts.filter((t) => t.length > 4).join(' | '));
  await clickBtn('Réessayer');
  await page.waitForFunction(() => window.__game.scene.getScene('Boss').phase === 'intro', null, { timeout: 5000 }).catch(() => {}); // short fade first
  await wait(400);
  s = await st();
  check('Réessayer: everything is reset', s.bhp === 6 && s.hp === 3 && s.phase === 'intro' && s.ai === 'intro' && !(await E(() => window.__game.scene.getScene('BossUI').overlay)) && !(await E(() => window.__game.scene.getScene('BossUI').bar.visible)), JSON.stringify(s));

  // ------------------------------------------------------------------ a whole fight played by a bot
  await until("s.phase === 'fight'", 8000);
  await E(() => { window.__states.length = 0; window.__sfxLog.length = 0; });
  await bot('player');
  const won = await until("s.phase !== 'fight'", 150000);
  s = await st();
  await bot(null);
  const fs = await E(() => { const s = window.__game.scene.getScene('Boss'); return { ...s.fight.stats, t: s.simTime }; });
  const kinds = await E(() => [...new Set(window.__states.map((x) => x.st))]);
  check('a full fight played with the real controls can be won', won && s.phase === 'victory', `${s.phase}, landed ${fs.landed}, taken ${fs.taken}, boss ${s.bhp}`);
  check('…during it he attacked on his own (charges; bites and taunts are random, tested above)', kinds.includes('charge') && kinds.includes('recovery'), kinds.join(','));
  check('no errors in the console', errors.length === 0, errors.slice(0, 3).join(' | '));

  // ------------------------------------------------------------------ wide screen: room + side strips
  const wide = await browser.newPage({ viewport: { width: 2400, height: 900 } });
  await wide.goto(BASE + '?level=level4');
  await wide.waitForFunction(() => window.__game?.scene.getScene('Boss')?.boss, null, { timeout: 20000 });
  await wide.waitForTimeout(800);
  const wa = await wide.evaluate(() => {
    const s = window.__game.scene.getScene('Boss');
    const a = s.arena;
    const cam = s.cameras.main;
    const view = cam.worldView;
    const strips = s.children.list.filter((o) => o.type === 'TileSprite');
    const r = s.children.list.find((o) => o.type === 'Image' && o.texture.key === 'living_room').getBounds();
    const covered = Math.min(r.left, ...strips.map((o) => o.getBounds().left)) <= view.left + 1 && Math.max(r.right, ...strips.map((o) => o.getBounds().right)) >= view.right - 1;
    return { strips: strips.length, covered, vw: view.width, rw: r.width, left: a.left, right: a.right };
  });
  check('wide screen: side strips fill the room to the edges', wa.strips === 2 && wa.covered, JSON.stringify(wa));
  if (SHOTS) await wide.screenshot({ path: `${SHOTS}/l4-08-wide.png` });
  await wide.close();

  // ------------------------------------------------------------------ mobile
  const ctx = await browser.newContext({ ...devices['iPhone 13 landscape'] });
  const m = await ctx.newPage();
  const merr = [];
  m.on('pageerror', (e) => merr.push(e.message));
  await m.goto(BASE + '?level=level4');
  await m.waitForFunction(() => window.__game?.scene.getScene('Boss')?.boss, null, { timeout: 20000 });
  await m.waitForFunction(() => window.__game.scene.getScene('Boss').phase === 'fight', null, { timeout: 60000 });
  await m.evaluate(installHelpers);
  const mb = await m.evaluate(() => {
    const u = window.__game.scene.getScene('BossUI');
    const s = window.__game.scene.getScene('Boss');
    const c = window.__game.canvas.getBoundingClientRect();
    const k = c.width / window.__game.scale.width;
    const out = {};
    for (const id of ['left', 'right', 'jump', 'bark', 'pause', 'interact', 'sniff', 'switchCharacter']) {
      const b = u.touch.buttonArea(id);
      out[id] = b && { x: c.left + b.x * k, y: c.top + b.y * k, visible: b.visible, gx: b.x, r: b.r };
    }
    // arena walls in screen (HUD) coordinates
    const cam = s.cameras.main;
    const toHud = (wx) => (wx - cam.worldView.x) * cam.zoom;
    out.walls = { l: toHud(s.arena.left), r: toHud(s.arena.right), W: window.__game.scale.width };
    out.keys = u.keysHelp.visible;
    return out;
  });
  check('mobile: ◀ ▶, jump, ABOYER and pause buttons shown', ['left', 'right', 'jump', 'bark', 'pause'].every((id) => mb[id]?.visible));
  check('mobile: dig / sniff / switch buttons hidden (not used in the fight)', ['interact', 'sniff', 'switchCharacter'].every((id) => !mb[id]?.visible));
  check('mobile: keyboard help hidden', !mb.keys);
  const rightMost = Math.max(mb.left.gx, mb.right.gx) + mb.left.r;
  const leftMost = Math.min(mb.jump.gx, mb.bark.gx) - mb.jump.r;
  check('mobile: the fight area stays clear of the thumb buttons', mb.walls.l >= rightMost - 40 && mb.walls.r <= leftMost + 40, JSON.stringify({ walls: mb.walls, rightMost, leftMost }));
  const cdp = await ctx.newCDPSession(m);
  const touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map((p, i) => ({ x: p.x, y: p.y, id: i })) });
  await m.evaluate(() => window.__setup(300, 760));
  const x0 = await m.evaluate(() => window.__game.scene.getScene('Boss').harley.x);
  await touch('touchStart', [mb.right]);
  await gwait(700, m);
  await touch('touchEnd', []);
  const x1 = await m.evaluate(() => window.__game.scene.getScene('Boss').harley.x);
  check('mobile: holding ▶ moves Harley', x1 > x0 + 80, `${x0.toFixed(0)} → ${x1.toFixed(0)}`);
  await m.evaluate(() => { window.__setup(400, 760); window.__sfxLog.length = 0; });
  await touch('touchStart', [mb.bark]); await m.waitForTimeout(80); await touch('touchEnd', []);
  await gwait(300, m);
  check('mobile: ABOYER button barks', await m.evaluate(() => window.__sfxLog.includes('bark')));
  await gwait(900, m); // the bark briefly locks movement (existing animation rule)
  await m.evaluate(() => { window.__setup(400, 760); const s = window.__game.scene.getScene('Boss'); window.__minY = s.harley.y; window.__game.events.on('poststep', () => { window.__minY = Math.min(window.__minY, s.harley.y); }); });
  await touch('touchStart', [mb.jump]); await m.waitForTimeout(80); await touch('touchEnd', []);
  await gwait(500, m);
  const jumpH = await m.evaluate(() => window.__game.scene.getScene('Boss').arena.groundY - window.__minY);
  check('mobile: jump button jumps', jumpH > 60, `${jumpH.toFixed(0)} px`);
  if (SHOTS) await m.screenshot({ path: `${SHOTS}/l4-09-mobile.png` });
  await m.touchscreen.tap(mb.pause.x, mb.pause.y); await m.waitForTimeout(300);
  check('mobile: pause button', await m.evaluate(() => window.__game.scene.isPaused('Boss')));
  await m.evaluate(() => window.__game.scene.getScene('BossUI').togglePause());
  check('mobile: no errors', merr.length === 0, merr.join(' | '));

  const failed = results.filter((r) => !r.ok);
  console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
  await browser.close();
  process.exit(failed.length ? 1 : 0);
})();
