/**
 * Full screen on a notched iPhone, held sideways: the picture covers the whole screen, the HUD and
 * the buttons stay clear of the notch. Chromium simulates the notch (safe area) of an iPhone Pro Max.
 *   npm run dev   (in another terminal)
 *   node tests/fullscreen.cjs [url] [folder for screenshots]
 */
const { chromium } = require('playwright');
const BASE = process.argv[2] || 'http://localhost:5173/';
const SHOTS = process.argv[3];
const NOTCH = 59;
const UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.0 Mobile/15E148 Safari/604.1';

let failed = 0;
function check(name, ok, info = '') {
  if (!ok) failed++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${info ? '  — ' + info : ''}`);
}

async function open(browser, path, { landscape = true, notch = NOTCH, installed = false } = {}) {
  const viewport = landscape ? { width: 932, height: 430 } : { width: 430, height: 932 };
  const ctx = await browser.newContext({ viewport, userAgent: UA, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => check('no page error', false, e.message));
  if (installed) await page.addInitScript(() => Object.defineProperty(navigator, 'standalone', { value: true }));
  const cdp = await ctx.newCDPSession(page);
  await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: { left: notch, right: notch } });
  await page.goto(BASE + path);
  return page;
}

/** Left and right ends (CSS px) of the HUD pieces against the sides: buttons and top-left panel. */
const hudEnds = (page, key) =>
  page.evaluate((key) => {
    const scene = window.__game.scene.getScene(key);
    const canvas = window.__game.canvas.getBoundingClientRect();
    const k = canvas.width / scene.scale.width;
    const xs = [];
    for (const b of scene.touch?.buttons ?? scene.pedals.pedals) if (b.gfx.visible) xs.push([b.x - (b.w ? b.w / 2 : b.r), b.x + (b.w ? b.w / 2 : b.r)]);
    if (scene.pauseBtn) xs.push([scene.pauseBtn.x - scene.pauseBtn.width / 2, scene.pauseBtn.x + scene.pauseBtn.width / 2]);
    const panel = scene.children.list.find((o) => o.type === 'Container' && o.y === 0 && o.list.length >= 3 && o.list[0].type === 'Graphics');
    xs.push([panel.x + 16, panel.x + 206]);
    return {
      left: canvas.left + Math.min(...xs.map((x) => x[0])) * k,
      right: canvas.left + Math.max(...xs.map((x) => x[1])) * k,
      canvas: [canvas.left, canvas.top, canvas.width, canvas.height].map(Math.round),
    };
  }, key);

(async () => {
  const browser = await chromium.launch();
  const level = async (id, ui, notch) => {
    const page = await open(browser, `?level=${id}`, { notch });
    await page.waitForFunction((ui) => window.__game?.scene.isActive(ui) && (window.__game.scene.getScene(ui).touch || window.__game.scene.getScene(ui).pedals), ui, { timeout: 40000 });
    await page.waitForTimeout(500);
    const h = await hudEnds(page, ui);
    const tag = `${id}, ${notch ? 'notch' : 'no notch'}`;
    check(`${tag}: the picture covers the screen`, Math.abs(h.canvas[0]) <= 1 && Math.abs(h.canvas[1]) <= 1 && h.canvas[2] >= 930 && h.canvas[3] >= 429, h.canvas.join());
    check(`${tag}: HUD clear of the sides`, h.left >= notch && h.right <= 932 - notch, `${h.left.toFixed()} → ${h.right.toFixed()}`);
    if (!notch) check(`${tag}: HUD against the edges as before`, h.left < 12 && h.right > 920);
    if (ui === 'BossUI') {
      // the invisible walls keep the fighters between the buttons
      const a = await page.evaluate(() => {
        const b = window.__game.scene.getScene('Boss').arena;
        const zoom = window.__game.scale.width / b.width;
        const t = window.__game.scene.getScene('BossUI').touch;
        const [r, j] = [t.buttonArea('right'), t.buttonArea('jump')];
        return { left: b.left * zoom, right: b.right * zoom, from: r.x + r.r, to: j.x - j.r };
      });
      check(`${tag}: the arena stops before the buttons`, a.left >= a.from && a.right <= a.to, `${a.left | 0} → ${a.right | 0}, buttons ${a.from | 0} / ${a.to | 0}`);
    }
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/${id}-${notch}.png` });
    await page.context().close();
  };
  await Promise.all([level('forest1', 'UI', NOTCH), level('road3', 'DriveUI', NOTCH)]);
  await Promise.all([level('level4', 'BossUI', NOTCH), level('forest2', 'UI', 0)]);

  // the « turn your phone » screen explains the home screen icon, only when it is useful
  for (const installed of [false, true]) {
    const page = await open(browser, '', { landscape: false, installed });
    await page.waitForFunction(() => window.__game, null, { timeout: 20000 });
    check(`install hint ${installed ? 'hidden when run from the icon' : 'shown in the browser'}`, (await page.locator('#install-hint').isVisible()) === !installed);
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/portrait-${installed}.png` });
    if (installed) {
      const files = await page.evaluate(async () => {
        const url = document.querySelector('link[rel=manifest]').href;
        const m = await (await fetch(url)).json();
        const icons = [document.querySelector('link[rel=apple-touch-icon]').href, ...m.icons.map((i) => new URL(i.src, url).href)];
        const sizes = await Promise.all(icons.map((src) => new Promise((r) => { const i = new Image(); i.onload = () => r(i.width); i.onerror = () => r(0); i.src = src; })));
        return { display: m.display, sizes };
      });
      check('manifest and icons load', files.display === 'fullscreen' && files.sizes.join() === '180,192,512', JSON.stringify(files));
    }
    await page.context().close();
  }
  await browser.close();
  console.log(failed ? `${failed} check(s) failed` : 'all good');
  process.exit(failed ? 1 : 0);
})();
