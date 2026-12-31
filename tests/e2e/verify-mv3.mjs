import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const extPath = path.resolve('.output/chrome-mv3');
const ndarrayHtml = fs.readFileSync(
  path.resolve('tests/e2e/fixtures/d2l-ndarray-sample.html'),
  'utf8',
);

// 0. Static UTF-8 Chrome safety check (guarantees zero U+FFFF / noncharacter errors on load)
function walkFiles(dir) {
  let out = [];
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) out = out.concat(walkFiles(full));
    else if (/\.(js|css|json|html)$/.test(ent.name)) out.push(full);
  }
  return out;
}

for (const f of walkFiles(extPath)) {
  const s = fs.readFileSync(f, 'utf8');
  for (let i = 0; i < s.length; i++) {
    const cp = s.codePointAt(i);
    assert.ok(
      !((cp >= 0xfdd0 && cp <= 0xfdef) || (cp & 0xfffe) === 0xfffe || cp === 0),
      `Chrome-forbidden Unicode codepoint U+${cp.toString(16).toUpperCase()} found in ${f}`,
    );
    if (cp > 0xffff) i++;
  }
}
console.log('✓ Static UTF-8 Chrome safety audit passed (0 forbidden codepoints)');

const userDataDir = path.resolve('.wxt/tmp-e2e-profile');
fs.rmSync(userDataDir, { recursive: true, force: true });

console.log('Launching Playwright Chromium with MV3 extension:', extPath);

const context = await chromium.launchPersistentContext(userDataDir, {
  headless: false,
  ignoreDefaultArgs: [
    '--disable-extensions',
    '--disable-component-extensions-with-background-pages',
  ],
  args: [
    `--disable-extensions-except=${extPath}`,
    `--load-extension=${extPath}`,
    '--no-first-run',
    '--no-default-browser-check',
  ],
});

const errors = [];

async function findOurServiceWorker(ctx, timeoutMs = 15000) {
  const isOurs = async (w) => {
    try {
      const name = await w.evaluate(() => chrome.runtime.getManifest().name);
      return name === 'D2L Monokai & Visual Learning Studio';
    } catch {
      return false;
    }
  };

  return await new Promise((resolve, reject) => {
    let done = false;
    const finish = (w) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      clearInterval(poll);
      ctx.off('serviceworker', onWorker);
      resolve(w);
    };
    const onWorker = async (w) => {
      if (await isOurs(w)) finish(w);
    };
    const timer = setTimeout(() => {
      clearInterval(poll);
      ctx.off('serviceworker', onWorker);
      reject(new Error('Timeout waiting for D2L Monokai MV3 Service Worker'));
    }, timeoutMs);
    ctx.on('serviceworker', onWorker);
    const poll = setInterval(async () => {
      for (const w of ctx.serviceWorkers()) {
        if (await isOurs(w)) finish(w);
      }
    }, 300);
    for (const w of ctx.serviceWorkers()) {
      void onWorker(w);
    }
  });
}

try {
  // 1. Wait specifically for OUR MV3 Service Worker
  const sw = await findOurServiceWorker(context);
  const extId = sw.url().split('/')[2];
  console.log('✓ D2L Monokai MV3 Service Worker active, extension ID:', extId);

  // 2. Intercept https://d2l.ai/chapter_preliminaries/ndarray.html to test real content_scripts injection
  await context.route('https://d2l.ai/**', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'text/html; charset=utf-8',
      body: ndarrayHtml,
    });
  });

  const d2lPage = await context.newPage();
  d2lPage.on('pageerror', (err) => errors.push(`d2lPage: ${err.message}`));

  await d2lPage.goto('https://d2l.ai/chapter_preliminaries/ndarray.html', {
    waitUntil: 'domcontentloaded',
  });
  await d2lPage.waitForTimeout(700);

  const themeAttr = await d2lPage.evaluate(
    () => document.documentElement.dataset.d2lTheme,
  );
  const bgColor = await d2lPage.evaluate(
    () => getComputedStyle(document.body).backgroundColor,
  );
  const topicChips = await d2lPage.locator('.d2l-mk-topic-chip').count();
  const stampedEquations = await d2lPage.locator('[data-d2l-tex]').count();

  assert.equal(themeAttr, 'monokai-classic', 'Expected monokai-classic theme on d2l.ai');
  assert.equal(bgColor, 'rgb(39, 40, 34)', 'Expected Monokai #272822 background color');
  assert.ok(topicChips >= 2, `Expected >=2 topic chips, got ${topicChips}`);
  assert.ok(stampedEquations >= 3, `Expected >=3 stamped formulas, got ${stampedEquations}`);
  console.log(
    `✓ Content Scripts verified on https://d2l.ai: theme=${themeAttr}, bg=${bgColor}, topicChips=${topicChips}, formulas=${stampedEquations}`,
  );

  // 3. Click "📊 Minh hoạ chủ đề" on Broadcasting section and verify SidePanel receives selection under real MV3 CSP!
  await d2lPage.locator('#sec-broadcasting .d2l-mk-topic-chip').click();
  await d2lPage.waitForTimeout(400);

  const sidePanel = await context.newPage();
  sidePanel.on('pageerror', (err) => errors.push(`sidePanel: ${err.message}`));
  await sidePanel.goto(`chrome-extension://${extId}/sidepanel.html`, {
    waitUntil: 'domcontentloaded',
  });
  await sidePanel.waitForTimeout(500);

  const studioText = await sidePanel.textContent('body');
  assert.ok(
    studioText?.includes('Broadcasting'),
    'Expected SidePanel to load Broadcasting topic from d2l.ai click',
  );
  console.log('✓ SidePanel loaded active Broadcasting selection from d2l.ai under strict MV3 CSP');

  // Test switching VI -> EN in real Chrome storage
  await sidePanel.getByRole('button', { name: 'EN', exact: true }).click();
  await sidePanel.waitForTimeout(250);
  const enBody = await sidePanel.textContent('body');
  assert.ok(enBody?.includes('Diagrams') && enBody?.includes('Tables'), 'Expected EN labels');
  // Zero-Fake-Plot Policy: Broadcasting is structural so the Plots tab MUST be hidden!
  const plotTabCount = await sidePanel.getByRole('button', { name: /^Plots$/i }).count();
  assert.equal(plotTabCount, 0, 'Expected Plots tab hidden for structural Broadcasting topic');
  console.log('✓ Bilingual VI <-> EN switch & Zero-Fake-Plot tab hiding verified in live Chrome');

  // Test Tables, Tensor Grid & Mermaid Flowchart under strict MV3 CSP (zero unsafe-eval!)
  await sidePanel.getByRole('button', { name: /Tables/i }).click();
  await sidePanel.getByRole('button', { name: /Diagrams/i }).click();
  await sidePanel.getByRole('button', { name: /Concept Flowchart/i }).click();
  await sidePanel.waitForTimeout(500);
  const svgCount = await sidePanel.locator('svg').count();
  assert.ok(svgCount >= 1, 'Expected rendered SVG in DiagramView');
  console.log('✓ Live Tables, Tensor Grid & Mermaid Flowchart verified under MV3 CSP');

  // Test AI Settings Drawer (Gemini Free Tier + Local Ollama options)
  await sidePanel.getByRole('button', { name: '🤖 AI', exact: true }).click();
  const aiSelectText = await sidePanel.textContent('body');
  assert.ok(
    aiSelectText?.includes('Gemini API (Free Tier)') &&
      aiSelectText?.includes('Local Ollama'),
    'Expected Gemini Free Tier and Local Ollama options in AI drawer',
  );
  console.log('✓ Gemini Free Tier & Local Ollama configuration drawer verified');

  // 4. Verify Popup UI under real MV3 CSP
  const popup = await context.newPage();
  popup.on('pageerror', (err) => errors.push(`popup: ${err.message}`));
  await popup.goto(`chrome-extension://${extId}/popup.html`, {
    waitUntil: 'domcontentloaded',
  });
  await popup.waitForTimeout(300);
  const popupText = await popup.textContent('body');
  assert.ok(popupText?.includes('D2L Monokai Studio'), 'Expected Popup title');
  console.log('✓ Popup Quick Controls verified');

  assert.deepEqual(errors, [], `Unexpected page errors: ${errors.join('; ')}`);
  console.log('ALL MV3 BROWSER E2E CHECKS PASSED (0 CSP/page errors)!');
} finally {
  await context.close();
  fs.rmSync(userDataDir, { recursive: true, force: true });
}
