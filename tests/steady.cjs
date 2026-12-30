/**
 * Preload for the playtests on a slow machine (no GPU):
 *   node -r ./tests/steady.cjs tests/level4.cjs
 * The game logic runs at a steady 60 steps per real second and only one step in
 * eight is drawn. Without it the software renderer slows the game down, and checks
 * that wait a given number of milliseconds fail for no good reason.
 */
const { chromium } = require('playwright');

const inject = () => {
  const wait = setInterval(() => {
    const g = window.__game;
    if (!g || !g.isRunning || !g.loop.running) return;
    clearInterval(wait);
    const STEP = 1000 / 60;
    g.loop.sleep();
    g.loop.wake = () => {};
    g.loop._coolDown = 0; // the start-up phase of Phaser's own loop is over
    let t = g.loop.time || performance.now();
    let last = performance.now();
    let n = 0;
    setInterval(() => {
      const now = performance.now();
      let steps = Math.min(6, Math.floor((now - last) / STEP));
      last = now - last > 200 ? now : last + steps * STEP;
      while (steps-- > 0) {
        t += STEP;
        Object.assign(g.loop, { time: t, now: t, delta: STEP, frame: g.loop.frame + 1 });
        if (++n % 8 === 0) g.step(t, STEP);
        else g.headlessStep(t, STEP);
      }
    }, 4);
  }, 10);
};

const launch = chromium.launch.bind(chromium);
chromium.launch = async (...args) => {
  const browser = await launch(...args);
  for (const make of ['newPage', 'newContext']) {
    const create = browser[make].bind(browser);
    browser[make] = async (options) => {
      const target = await create(options);
      await target.addInitScript(inject);
      return target;
    };
  }
  return browser;
};
