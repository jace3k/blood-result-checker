/**
 * Runs the built app in Chromium with a simulated camera.
 *
 *   npm run build && npm run test:browser -- [--screenshots folder]
 *   npm run test:browser -- --url http://localhost:8080/   a running copy
 *
 * Uses a synthetic report only. Needs a Chromium from `npx playwright install
 * chromium`, or its path in CHROMIUM_PATH.
 */
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { mkdtemp, open, readdir, readFile, rm } from 'node:fs/promises';
import { homedir, tmpdir } from 'node:os';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { chromium, type Page } from 'playwright-core';
import sharp from 'sharp';
import { preview } from 'vite';

const { values: args } = parseArgs({ options: { screenshots: { type: 'string' }, url: { type: 'string' } } });
const root = path.join(import.meta.dirname, '..');
const photo = path.join(root, 'test-synthetic/r02-perspective.jpg');
const { ranges: printedRanges, ...expected } = JSON.parse(
  await readFile(path.join(root, 'test-synthetic/expected.json'), 'utf8'))['r02-perspective.jpg'];

async function findChromium(): Promise<string> {
  if (process.env.CHROMIUM_PATH) return process.env.CHROMIUM_PATH;
  const cache = path.join(homedir(), '.cache/ms-playwright');
  const builds = existsSync(cache) ? (await readdir(cache)).filter((d) => /^chromium-\d+$/.test(d)).sort() : [];
  for (const build of builds.reverse()) {
    const file = path.join(cache, build, 'chrome-linux64/chrome');
    if (existsSync(file)) return file;
  }
  throw new Error('Chromium not found. Set CHROMIUM_PATH.');
}

/** A clip in which the report jumps around first and then stays still. */
async function writeCameraClip(file: string): Promise<void> {
  const [width, height, fps] = [1500, 2000, 5];
  const { data } = await sharp(photo).resize(width, height, { fit: 'fill' }).greyscale().raw().toBuffer({ resolveWithObject: true });
  const chroma = Buffer.alloc((width * height) / 2, 128);
  const out = await open(file, 'w');
  await out.write(`YUV4MPEG2 W${width} H${height} F${fps}:1 Ip A1:1 C420mpeg2\n`);
  for (let i = 0; i < 75; i++) {
    // Six seconds of movement: 90 px to and fro, more than the tolerance.
    const shift = i < 30 ? (Math.floor(i / 3) % 2) * 90 : 0;
    await out.write('FRAME\n');
    await out.write(shift ? Buffer.concat([data.subarray(shift * width), data.subarray(0, shift * width)]) : data);
    await out.write(chroma);
  }
  await out.close();
}

async function readCells(page: Page): Promise<Record<string, string>> {
  return Object.fromEntries(await page.locator('#cells li').evaluateAll((items) =>
    items.map((li) => [li.querySelector('.name')!.textContent!, li.querySelector('input')!.value])));
}

/** Types the printed ranges in, like a user who compares them with the report. */
async function correctRanges(page: Page): Promise<number> {
  let corrected = 0;
  for (const item of await page.locator('#cells li').all()) {
    const limits = (printedRanges[(await item.locator('.name').textContent())!] as string).split('-');
    for (const [i, limit] of limits.entries()) {
      const field = item.locator('.range input').nth(i);
      if (await field.inputValue() === limit) continue;
      await field.fill(limit);
      corrected++;
    }
  }
  return corrected;
}

/** Exactly one screen may be visible at a time. */
async function onlyView(page: Page, name: string): Promise<void> {
  assert.deepEqual(await page.locator('main > section:visible').evaluateAll((all) => all.map((s) => s.id)), [`view-${name}`]);
}

const shot = async (page: Page, name: string) => {
  if (args.screenshots) await page.screenshot({ path: path.join(args.screenshots, `${name}.png`), fullPage: name !== 'scan' });
};

const temp = await mkdtemp(path.join(tmpdir(), 'blood-camera-'));
const server = args.url ? null : await preview({ root, preview: { port: 0, host: '127.0.0.1' }, logLevel: 'warn' });
const address = server?.httpServer.address();
const url = args.url ?? `http://127.0.0.1:${typeof address === 'object' && address?.port}/`;
try {
  const clip = path.join(temp, 'camera.y4m');
  await writeCameraClip(clip);
  const browser = await chromium.launch({
    executablePath: await findChromium(),
    args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', `--use-file-for-fake-video-capture=${clip}`],
  });
  const open = async (locale: string) => {
    const context = await browser.newContext({ locale, viewport: { width: 390, height: 844 }, permissions: ['camera'] });
    const page = await context.newPage();
    const problems: string[] = [];
    page.on('pageerror', (e) => problems.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error') problems.push(m.text()); });
    context.on('request', (r) => { if (/^https?:/.test(r.url()) && !r.url().startsWith(url)) problems.push(`external request: ${r.url()}`); });
    context.on('request', (r) => { if (r.method() !== 'GET') problems.push(`${r.method()} request: ${r.url()}`); });
    await page.goto(url);
    return { context, page, problems };
  };

  // Language: the browser's by default, then the user's choice.
  const pl = await open('pl-PL');
  assert.equal(await pl.page.title(), 'Skaner morfologii krwi');
  await onlyView(pl.page, 'home');
  await pl.page.selectOption('#language', 'en');
  await pl.page.reload();
  assert.equal(await pl.page.title(), 'Blood count scanner');
  const other = await open('de-DE');
  assert.equal(await other.page.locator('html').getAttribute('lang'), 'en');
  await other.context.close();
  await pl.page.selectOption('#language', 'pl');
  console.log('ok  language: follows the browser, can be changed, is remembered');

  // Uploaded photo.
  let started = performance.now();
  await pl.page.locator('.photo-input').last().setInputFiles(photo);
  await pl.page.locator('#photo-stage .still').waitFor({ state: 'attached' });
  await onlyView(pl.page, 'reading');
  if (args.screenshots) await pl.page.waitForTimeout(700).then(() => pl.page.screenshot({ path: path.join(args.screenshots!, 'photo-locating.png') }));
  // Two entries per row, value and range.
  await pl.page.waitForFunction(() => document.querySelectorAll('#photo-stage polygon').length >= 16, null, { timeout: 60_000 });
  assert.match(await pl.page.locator('#reading-status .status-card:not(.leaving) .status-hint').textContent() ?? '', /^Wiersz \d+ z 17$/);
  if (args.screenshots) await pl.page.waitForTimeout(400).then(() => pl.page.screenshot({ path: path.join(args.screenshots!, 'photo-reading.png') }));
  await pl.page.locator('#view-result').waitFor({ timeout: 60_000 });
  assert.equal(await pl.page.locator('.still').count(), 0, 'the picture is dropped after reading');
  assert.deepEqual(await readCells(pl.page), expected);
  console.log(`ok  uploaded photo: all values correct, ${((performance.now() - started) / 1000).toFixed(1)} s including start-up`);
  await shot(pl.page, 'result');
  await pl.page.locator('#discard').click();
  await pl.page.locator('.photo-input').last().setInputFiles({ name: 'x.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('no picture') });
  await pl.page.locator('#message').waitFor();
  console.log('ok  broken file: reported, app still usable');

  // Live camera, while measuring how long the main thread is ever blocked.
  await pl.page.evaluate(() => {
    const w = window as unknown as { gaps: number[] };
    w.gaps = [];
    let last = performance.now();
    const tick = (now: number) => { w.gaps.push(now - last); last = now; requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
    const target = document.querySelector('#scan-status [role=status]')!;
    const seen: string[] = [];
    (window as unknown as { seen: string[] }).seen = seen;
    new MutationObserver(() => seen.push(`${(performance.now() / 1000).toFixed(1)} ${target.textContent}`)).observe(target, { childList: true });
  });
  started = performance.now();
  await pl.page.locator('#start').click();
  await pl.page.locator('#marks circle').first().waitFor({ state: 'attached', timeout: 30_000 });
  assert.deepEqual(await pl.page.locator('#stage').evaluate((e) => {
    const { width, height } = e.getBoundingClientRect();
    return [Math.round(width), Math.round(height)];
  }), [358, 358], 'camera box: a square as wide as the page');
  await onlyView(pl.page, 'scan');
  await pl.page.waitForTimeout(700);
  await shot(pl.page, 'scan');
  await pl.page.locator('#scan-status .status-card[data-status=reading]:not(.leaving)').waitFor({ timeout: 60_000 });
  await pl.page.waitForTimeout(700);
  assert.equal(await pl.page.locator('#scan-status .status-card').count(), 1);
  if (args.screenshots) await pl.page.screenshot({ path: path.join(args.screenshots, 'scan-reading.png') });
  await pl.page.locator('#view-result').waitFor({ timeout: 90_000 });
  const live = await readCells(pl.page);
  const wrong = Object.keys(expected).filter((p) => live[p] !== expected[p]);
  console.log(`${wrong.length === 0 ? 'ok ' : 'BAD'} live camera: captured after ${((performance.now() - started) / 1000).toFixed(1)} s, wrong: ${wrong.map((p) => `${p} ${expected[p]}>${live[p]}`).join(' ') || 'none'}`);
  const { gaps, seen } = await pl.page.evaluate(() => ({
      gaps: (window as unknown as { gaps: number[] }).gaps, seen: (window as unknown as { seen: string[] }).seen,
  }));
  gaps.sort((a, b) => a - b);
  console.log(`    screen updates: median ${gaps[gaps.length >> 1]!.toFixed(0)} ms, 99% under ${gaps[Math.floor(gaps.length * 0.99)]!.toFixed(0)} ms, longest ${gaps.at(-1)!.toFixed(0)} ms`);
  console.log(`    status: ${seen.join(' | ')}`);
  assert.equal(await pl.page.evaluate(() => (document.getElementById('video') as HTMLVideoElement).srcObject), null);
  assert.deepEqual(wrong, []);

  // Confirmation: mistakes are pointed out, corrections are saved.
  const page = pl.page;
  const stored = () => page.evaluate(() => new Promise<Record<string, unknown>[]>((resolve, reject) => {
    const request = indexedDB.open('blood-results');
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const all = request.result.transaction('results').objectStore('results').getAll();
      all.onsuccess = () => { request.result.close(); resolve(all.result); };
    };
  }));
  assert.deepEqual(await stored(), []);
  const field = (param: string) => page.locator(`[id="value-${param}"]`);
  await field('HGB').fill('abc');
  await page.locator('#save').click();
  assert.equal(await field('HGB').getAttribute('aria-invalid'), 'true');
  assert.equal(await field('HGB').evaluate((el) => el === document.activeElement), true);
  await field('HGB').fill('31.1');
  assert.match(await page.locator('#value-HGB-why').textContent() ?? '', /MCHC/);
  await page.selectOption('#language', 'en');
  assert.equal(await field('HGB').inputValue(), '31.1');
  await shot(page, 'review');
  // On phones the buttons are stacked, the main one first.
  const [save, discard] = await Promise.all(['#save', '#discard'].map((id) => page.locator(id).boundingBox()));
  assert.ok(discard!.y >= save!.y + save!.height && discard!.width === save!.width && discard!.x === save!.x);
  // The narrowest phones: nothing may stick out sideways, in either language.
  await page.setViewportSize({ width: 320, height: 700 });
  for (const language of ['en', 'pl']) {
    await page.selectOption('#language', language);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 320, `${language}: page is too wide`);
    const narrowest = await page.locator('.range canvas').evaluateAll((all) => Math.min(...all.map((c) => c.getBoundingClientRect().width)));
    assert.ok(narrowest > 40, `${language}: printed ranges are too small to compare (${narrowest} px)`);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.selectOption('#language', 'pl');
  // A range needs both limits.
  const low = page.locator('#cells li', { hasText: 'WBC' }).locator('.range input').first();
  await low.fill('');
  await page.locator('#save').click();
  assert.equal(await low.getAttribute('aria-invalid'), 'true');
  console.log(`ok  ranges: ${await correctRanges(page)} of 34 limits had to be corrected`);
  await field('HGB').fill('13.2');
  await field('PCT').fill('');
  await page.locator('#test-date').fill('2026-01-05');
  assert.deepEqual(await stored(), []);
  await page.locator('#save').click();
  await page.locator('#view-saved').waitFor();
  await onlyView(page, 'saved');
  assert.equal(await page.locator('#summary-title').evaluate((el) => el === document.activeElement), true);
  assert.equal(await page.locator('#summary .vessel .cell').count(), 16);
  assert.equal(await page.locator('#summary .reading').count(), 16);
  await page.waitForTimeout(1500);
  await shot(page, 'summary');
  const saved = await stored();
  const { PCT: _, ...rest } = expected;
  const { PCT: _range, ...ranges } = printedRanges;
  assert.deepEqual(saved.map(({ id: _id, savedAt: _at, ...r }) => r), [{ date: '2026-01-05', values: { ...rest, HGB: '13,2' },
    ranges: Object.fromEntries(Object.entries(ranges as Record<string, string>).map(([p, r]) => [p, r.split('-')])) }]);
  assert.deepEqual(Object.keys(saved[0]!).sort(), ['date', 'id', 'ranges', 'savedAt', 'values']);
  console.log('ok  confirmation: mistakes shown, nothing saved before, only values, ranges and dates after; summary opens');

  // Offline: restart without a network and read a photo again.
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined));
  await pl.context.setOffline(true);
  await page.reload();
  await page.locator('#saved button').waitFor();
  await page.locator('.photo-input').last().setInputFiles(photo);
  await page.locator('#view-result').waitFor({ timeout: 60_000 });
  assert.deepEqual(await readCells(page), expected);
  await page.locator('#discard').click();
  const cached = await page.evaluate(async () => {
    const urls: string[] = [];
    for (const name of await caches.keys()) urls.push(...(await (await caches.open(name)).keys()).map((r) => new URL(r.url).pathname));
    return urls.filter((u) => u.includes('/tesseract/')).map((u) => u.split('/').pop()).sort();
  });
  assert.equal(cached.length, 5);
  console.log(`ok  offline: app starts and reads a photo; stored ${cached.join(', ')}`);
  await shot(page, 'home');
  await pl.context.setOffline(false);

  // Saved results can be opened and deleted, after a question.
  await page.locator('#saved button').click();
  await page.locator('#summary .hero').waitFor();
  assert.equal(await page.locator('#saved-message').isVisible(), false);
  assert.equal(await page.locator('#summary .reading').count(), 16);
  await page.locator('#delete').click();
  await page.locator('#delete-dialog button[value=cancel]').click();
  assert.equal((await stored()).length, 1);
  await page.locator('#delete').click();
  await page.locator('#delete-dialog button[value=delete]').click();
  await page.locator('#no-results').waitFor();
  assert.deepEqual(await stored(), []);
  console.log('ok  saved results: opened, deleted only after confirming');

  // Summaries of other results: written straight to storage, then opened.
  const add = (result: object) => page.evaluate((r) => new Promise<void>((resolve, reject) => {
    const request = indexedDB.open('blood-results');
    request.onsuccess = () => {
      const tx = request.result.transaction('results', 'readwrite');
      tx.objectStore('results').add(r);
      tx.oncomplete = () => { request.result.close(); resolve(); };
      tx.onerror = () => reject(tx.error);
    };
  }), { date: '2026-02-01', savedAt: '2026-02-01T10:00:00.000Z', ...result });
  const healthy = { WBC: '6,20', RBC: '4,90', HGB: '14,8', HCT: '44,0', MCV: '89,8', MCH: '30,2', MCHC: '33,6', 'RDW-CV': '13,0',
    'RDW-SD': '42,0', 'NRBC#': '0,00', 'NRBC%': '0,0', PLT: '250', PCT: '0,25', MPV: '10,2', PDW: '12,0', 'P-LCC': '60', 'P-LCR': '25,0' };
  const limits = Object.fromEntries(Object.entries(printedRanges as Record<string, string>).map(([p, r]) => [p, r.split('-')]));
  const cases: [name: string, verdict: string, result: object][] = [
    ['ok', 'ok', { values: healthy, ranges: limits }],
    ['near', 'ok', { values: { ...healthy, HGB: '11,5', WBC: '10,00', PLT: '150' }, ranges: limits }],
    ['minor', 'minor', { values: { ...healthy, MPV: '13,4' }, ranges: limits }],
    ['doctor', 'doctor', { values: { ...healthy, HGB: '10,9', HCT: '34,1', MCV: '72,0', MCH: '23,0', PLT: '431' }, ranges: limits }],
    ['urgent', 'urgent', { values: { ...healthy, PLT: '38', WBC: '3,1' }, ranges: limits }],
    ['old', 'unknown', { values: healthy }],
  ];
  // The list shows each verdict; the header stays and leads back.
  for (const [i, [, , result]] of cases.entries()) await add({ ...result, date: `2026-02-0${i + 1}` });
  await page.reload();
  await page.locator('#saved button').nth(5).waitFor();
  assert.deepEqual((await page.locator('#saved .verdict-icon').evaluateAll((all) => all.map((e) => e.classList[1]))).sort(),
    ['doctor', 'minor', 'ok', 'ok', 'unknown', 'urgent']);
  assert.equal(await page.locator('#back').isVisible(), false);
  await shot(page, 'home-list');
  await page.setViewportSize({ width: 320, height: 700 });
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 320, 'list: page is too wide');
  await page.setViewportSize({ width: 390, height: 844 });
  for (let left = cases.length; left > 0; left--) {
    await page.locator('#saved button').first().click();
    await page.evaluate(() => scrollTo(0, 500));
    assert.equal(await page.locator('header').evaluate((e) => e.getBoundingClientRect().top), 0);
    if (left === 3 && args.screenshots) await page.screenshot({ path: path.join(args.screenshots, 'scrolled.png') });
    await page.locator('#back').click();
    await page.locator('#view-home').waitFor();
    await page.locator('#saved button').first().click();
    await page.locator('#delete').click();
    await page.locator('#delete-dialog button[value=delete]').click();
    await page.locator('#view-home').waitFor();
    await page.waitForFunction((n) => document.querySelectorAll('#saved button').length === n, left - 1);
  }
  console.log('ok  list: an icon for each verdict; header stays while scrolling, back button works');

  for (const [name, verdict, result] of cases) {
    await add(result);
    await page.reload();
    await page.locator('#saved button').click();
    await page.locator(`#summary .hero.${verdict}`).waitFor();
    await page.waitForTimeout(1500);
    for (const language of ['en', 'pl']) {
      await page.selectOption('#language', language);
      await page.setViewportSize({ width: 320, height: 700 });
      await page.locator('#summary details').evaluateAll((all) => all.forEach((d) => { (d as HTMLDetailsElement).open = true; }));
      await page.locator('#summary .explain').evaluateAll((all) => all.forEach((b) => (b as HTMLElement).click()));
      assert.equal(await page.locator('#summary .explanation:visible').count(), 17);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 320, `${name}, ${language}: page is too wide`);
      await page.locator('#summary details').evaluateAll((all) => all.forEach((d) => { (d as HTMLDetailsElement).open = false; }));
      await page.locator('#summary .explain').evaluateAll((all) => all.forEach((b) => (b as HTMLElement).click()));
      if (name === 'near') {
        assert.equal(await page.locator('#summary .near-text:visible').count(), 3);
        await page.locator('#summary .near .explain').first().click();
        assert.equal(await page.locator('#summary .explanation:visible').count(), 1);
      }
      await page.setViewportSize({ width: 390, height: 844 });
      await shot(page, `summary-${name}-${language}`);
    }
    await page.locator('#delete').click();
    await page.locator('#delete-dialog button[value=delete]').click();
    await page.locator('#no-results').waitFor();
  }
  console.log('ok  summary: right verdict for six kinds of results, close values and help shown, fits 320 px, old results still open');

  // Several low counts, none of them urgent: the extra advice appears.
  await add({ values: { ...healthy, HGB: '11,0', PLT: '140' }, ranges: limits });
  await page.reload();
  await page.locator('#saved button').click();
  await page.locator('#summary > .message').waitFor();
  await page.locator('#delete').click();
  await page.locator('#delete-dialog button[value=delete]').click();
  await page.locator('#no-results').waitFor();

  // Cancelling releases the camera.
  await page.locator('#start').click();
  await page.locator('#stop').click();
  await page.locator('#view-home').waitFor();
  console.log('ok  cancel: back to the start');

  assert.deepEqual(pl.problems, []);
  console.log('ok  no errors, no uploads, no requests to other servers');
  await browser.close();
} finally {
  await server?.close();
  await rm(temp, { recursive: true, force: true });
}
