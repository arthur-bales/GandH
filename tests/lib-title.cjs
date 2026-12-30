/**
 * After loading, Phaser plays its first 120 frames with a fixed 1/60 s step. Headless browsers draw about 20 images
 * per second: until then the game runs in slow motion and « hold the key for 500 ms » moves the characters too little.
 */
const steadyLoop = (page) => page.waitForFunction(() => window.__game?.loop._coolDown === 0, null, { timeout: 30000 });
exports.steadyLoop = steadyLoop;

/** Title screen: gives the first key press the browser needs before any sound (if it is asked for) and waits for the menu. */
exports.openTitleMenu = async function openTitleMenu(page) {
  await page.waitForFunction(() => window.__game?.scene.isActive('Title'), null, { timeout: 20000 });
  if (await page.evaluate(() => window.__game.scene.getScene('Title').waitingForPress)) await page.keyboard.press('Enter');
  await page.waitForFunction(() => window.__game.scene.getScene('Title').children.list.some((o) => o.getData && o.getData('level') && o.alpha > 0.9), null, { timeout: 10000 });
  await steadyLoop(page);
};
