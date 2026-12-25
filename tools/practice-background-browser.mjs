import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const listen = server => new Promise(resolve => server.listen(0, '127.0.0.1', () => resolve(server.address().port)));
const picker = http.createServer();
process.env.CHROME_PORT = await listen(picker);
await new Promise(resolve => picker.close(resolve));
const { launch, open, sleep } = await import('./browser.js');
const server = http.createServer(async (req, res) => {
  try {
    const rel = new URL(req.url, 'http://127.0.0.1').pathname.slice(1) || 'index.html';
    const file = path.resolve(root, rel);
    if (path.relative(root, file).startsWith('..')) return res.writeHead(403).end();
    const mime = { '.js': 'application/javascript', '.css': 'text/css', '.html': 'text/html', '.png': 'image/png' };
    if (mime[path.extname(file)]) res.setHeader('Content-Type', mime[path.extname(file)]);
    res.end(await fs.readFile(file));
  } catch { res.writeHead(404).end(); }
});
let browser, page, other;
try {
  const port = await listen(server);
  browser = await launch({ width: 1024, height: 670 });
  page = await open('about:blank', { width: 1024, height: 670 });
  await page.send('Page.enable');
  await page.send('Network.enable');
  await page.send('Network.setBlockedURLs', { urls: ['https://*'] });
  await page.send('Page.navigate', { url: 'http://127.0.0.1:' + port + '/?gpu=off&drift-test=1' });
  const wait = async expr => {
    for (let i = 0; i < 120; i++) {
      if (await page.evaluate(expr)) return;
      await sleep(40);
    }
    assert.fail('Browser state did not reach ' + expr);
  };
  await wait('!!globalThis.__polydrift');
  const read = () => page.evaluate(`(() => {
    const {game,player} = __polydrift, s = game.state, p = player(s);
    return {visibility:document.visibilityState, paused:game.paused, tick:s.tick,
      clock:s.clock, distance:p.s, speed:p.speed, jet:p.ice?.boost ?? 0,
      pauseVisible:!document.querySelector('#pause').classList.contains('hidden'),
      classicBrake:s.drift?.holdHandbrake ?? null, rc:s.rc ?? null};
  })()`);
  const choose = async mode => {
    await page.evaluate(`document.querySelector('[data-route="monza"]').click();
      document.querySelector('[data-mode="${mode}"]').click();
      document.querySelector('#driftVenue').value='classic';
      document.querySelector('#start').click();`);
  };
  const background = async () => {
    if (!other) other = await open('about:blank');
    await other.send('Page.bringToFront');
    await wait("document.visibilityState==='hidden'");
  };
  const foreground = async () => {
    await page.send('Page.bringToFront');
    await wait("document.visibilityState==='visible'");
  };
  const quit = () => page.evaluate("document.querySelector('#quit').click()");
  for (const mode of ['rc', 'drift']) {
    await choose(mode);
    await page.key('keyDown', 'KeyW', 87, 'w');
    await page.key('keyDown', 'ShiftRight', 161, 'Shift');
    await wait('__polydrift.game.state.cars[0].speed>5 && __polydrift.game.state.cars[0].ice.boost>0');
    await background();
    const hidden = await read();
    assert.ok(hidden.paused && hidden.pauseVisible, mode + ' advanced instead of opening pause on tab switch');
    await sleep(350);
    assert.deepEqual(await read(), hidden);
    await foreground();
    await sleep(220);
    assert.deepEqual(await read(), { ...hidden, visibility: 'visible' }, mode + ' must await explicit Resume');
    await page.evaluate("document.querySelector('#resume').click()");
    await wait('__polydrift.game.state.tick > ' + (hidden.tick + 5));
    const resumed = await read();
    assert.ok(!resumed.paused && !resumed.pauseVisible);
    assert.equal(resumed.jet, 0, mode + ' must not resume held jet');
    assert.ok(resumed.speed < hidden.speed, mode + ' must not resume held throttle');
    await page.key('keyUp', 'ShiftRight', 161, 'Shift');
    await page.key('keyUp', 'KeyW', 87, 'w');
    assert.equal(resumed.classicBrake, true);
    assert.deepEqual(resumed.rc, hidden.rc);
    await quit();
    console.log(mode + ': real tab switch, frozen tick ' + hidden.tick + ', explicit Resume and jet release passed.');
  }
  await choose('gp');
  await background();
  assert.ok(!(await read()).paused, 'Ranked Grand Prix must not be automatically paused');
  await foreground();
  assert.ok(!(await read()).paused);
  assert.deepEqual(page.logs.filter(log => log.level === 'error' && !/Failed to load resource/.test(log.text)), []);
  console.log('Ranked Grand Prix visibility handling is unchanged.');
} finally {
  await other?.close().catch(() => {});
  await page?.close().catch(() => {});
  browser?.kill();
  server.close();
}
