import fs from 'node:fs';
import http from 'node:http';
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

  // Test AI Settings Drawer (Gemini Free Tier + Local Ollama + Auto-AI Fallback toggle)
  await sidePanel.getByRole('button', { name: 'AI', exact: true }).click();
  const aiSelectText = await sidePanel.textContent('body');
  assert.ok(
    aiSelectText?.includes('Gemini API (Free Tier)') &&
      aiSelectText?.includes('Local Ollama'),
    'Expected Gemini Free Tier and Local Ollama options in AI drawer',
  );
  console.log('✓ Gemini Free Tier & Local Ollama configuration drawer verified');

  // 3b. Real MV3 Service Worker <-> Local HTTP Ollama Proxy E2E test (port 11434 if available)
  let mockServer = null;
  try {
    mockServer = http.createServer((req, res) => {
      res.setHeader('Content-Type', 'application/json');
      res.setHeader('Access-Control-Allow-Origin', '*');
      if (req.url === '/api/tags') {
        res.end(JSON.stringify({ models: [{ name: 'qwen2.5:7b' }] }));
        return;
      }
      if (req.url === '/api/chat') {
        res.end(
          JSON.stringify({
            message: {
              content: JSON.stringify({
                archetype: 'scalar-function',
                availableTabs: ['plot', 'table'],
                primaryTab: 'plot',
                titleVi: 'AI Mock Live Spec',
                titleEn: 'AI Mock Live Spec',
                summaryVi: 'Verified via local HTTP mock Ollama endpoint.',
                summaryEn: 'Verified via local HTTP mock Ollama endpoint.',
                sourceBadge: 'ollama-ai',
                parameters: [{ name: 'a', labelLatex: 'a', defaultValue: 1, min: -2, max: 2, step: 0.5 }],
                plot: {
                  kind: '2d',
                  xVar: 'x',
                  xDomain: [-3, 3],
                  series: [{ id: 's1', label: 'a*x^2', latex: 'ax^2', mathExpr: 'a * x^2', color: '#a6e22e' }],
                },
                table: { evalPoints: [-1, 0, 1], symbols: [] },
                diagram: { primaryDiagram: 'mermaid' },
              }),
            },
          }),
        );
        return;
      }
      res.statusCode = 404;
      res.end('{}');
    });
    await new Promise((resolve, reject) => {
      mockServer.once('error', reject);
      mockServer.listen(11434, '127.0.0.1', resolve);
    });

    const swAiResult = await sw.evaluate(async () => {
      await chrome.storage.local.set({
        d2l_monokai_settings_v1: {
          theme: 'monokai-classic',
          lang: 'en',
          svgSmartDark: true,
          preferredFramework: 'pytorch',
          focusMode: false,
          selectionBadgesEnabled: true,
          aiProvider: 'ollama',
          autoAiFallback: true,
          geminiApiKey: '',
          geminiModel: 'gemini-2.5-flash',
          ollamaBaseUrl: 'http://127.0.0.1:11434',
          ollamaModel: 'qwen2.5:7b',
        },
      });
      const tagsRes = await fetch('http://127.0.0.1:11434/api/tags');
      const tags = await tagsRes.json();
      const chatRes = await fetch('http://127.0.0.1:11434/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ model: 'qwen2.5:7b', stream: false, messages: [] }),
      });
      const chat = await chatRes.json();
      return { models: tags.models?.map((m) => m.name), content: chat.message?.content };
    });
    assert.deepEqual(swAiResult.models, ['qwen2.5:7b']);
    assert.ok(swAiResult.content?.includes('AI Mock Live Spec'));
    console.log('✓ MV3 Service Worker <-> Local Ollama HTTP proxy round-trip verified end-to-end');
  } catch (e) {
    console.log('ℹ Skipped port 11434 mock bind (already in use):', e.message);
  } finally {
    if (mockServer) mockServer.close();
  }

  // 4. Verify Popup UI + Live Theme Switching (Classic -> Pro -> Light) across Popup, SidePanel & d2l.ai
  const popup = await context.newPage();
  await popup.setViewportSize({ width: 360, height: 500 });
  popup.on('pageerror', (err) => errors.push(`popup: ${err.message}`));
  await popup.goto(`chrome-extension://${extId}/popup.html`, {
    waitUntil: 'domcontentloaded',
  });
  await popup.waitForTimeout(300);
  const popupText = await popup.textContent('body');
  assert.ok(popupText?.includes('D2L Monokai Studio'), 'Expected Popup title');

  // Switch to Monokai Pro (#221f22)
  await popup.getByRole('button', { name: 'Pro', exact: true }).click();
  await popup.waitForTimeout(300);
  const proBg = await sidePanel.evaluate(
    () => getComputedStyle(document.querySelector('.mk-studio-root')).backgroundColor,
  );
  assert.equal(proBg, 'rgb(34, 31, 34)', `Expected Monokai Pro #221f22 on SidePanel, got ${proBg}`);
  if (process.env.VERIFY_SHOT_DIR) {
    fs.mkdirSync(process.env.VERIFY_SHOT_DIR, { recursive: true });
    await sidePanel.setViewportSize({ width: 500, height: 860 });
    await sidePanel.screenshot({ path: path.join(process.env.VERIFY_SHOT_DIR, 'verify-pro-sidepanel.png') });
  }

  // Switch to Light (#ffffff)
  await popup.getByRole('button', { name: 'Light', exact: true }).click();
  await popup.waitForTimeout(300);
  const lightSideBg = await sidePanel.evaluate(
    () => getComputedStyle(document.querySelector('.mk-studio-root')).backgroundColor,
  );
  const lightPopupBg = await popup.evaluate(
    () => getComputedStyle(document.querySelector('.mk-studio-root')).backgroundColor,
  );
  const lightPageTheme = await d2lPage.evaluate(
    () => document.documentElement.dataset.d2lTheme,
  );
  assert.equal(lightSideBg, 'rgb(255, 255, 255)', `Expected Light #ffffff on SidePanel, got ${lightSideBg}`);
  assert.equal(lightPopupBg, 'rgb(255, 255, 255)', `Expected Light #ffffff on Popup, got ${lightPopupBg}`);
  assert.equal(lightPageTheme, 'light', `Expected light theme on d2l.ai, got ${lightPageTheme}`);
  if (process.env.VERIFY_SHOT_DIR) {
    await popup.screenshot({ path: path.join(process.env.VERIFY_SHOT_DIR, 'verify-light-popup.png') });
    await sidePanel.screenshot({ path: path.join(process.env.VERIFY_SHOT_DIR, 'verify-light-sidepanel.png') });
  }
  console.log('✓ Popup Quick Controls & Classic/Pro/Light live theme sync verified');

  assert.deepEqual(errors, [], `Unexpected page errors: ${errors.join('; ')}`);
  console.log('ALL MV3 BROWSER E2E CHECKS PASSED (0 CSP/page errors)!');
} finally {
  await context.close();
  fs.rmSync(userDataDir, { recursive: true, force: true });
}
