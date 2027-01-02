import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const extPath = path.resolve('.output/chrome-mv3');
const shotDir = path.resolve('docs/screenshots');
fs.mkdirSync(shotDir, { recursive: true });
const userDataDir = path.resolve('.wxt/tmp-live-d2l-profile');
fs.rmSync(userDataDir, { recursive: true, force: true });

const context = await chromium.launchPersistentContext(userDataDir, {
  headless: false,
  viewport: { width: 1360, height: 860 },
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

const pageErrors = [];
const cspErrors = [];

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
      ctx.off('serviceworker', onW);
      resolve(w);
    };
    const onW = async (w) => {
      if (await isOurs(w)) finish(w);
    };
    const timer = setTimeout(() => {
      clearInterval(poll);
      ctx.off('serviceworker', onW);
      reject(new Error('SW timeout'));
    }, timeoutMs);
    ctx.on('serviceworker', onW);
    const poll = setInterval(async () => {
      for (const w of ctx.serviceWorkers()) {
        if (await isOurs(w)) finish(w);
      }
    }, 300);
    for (const w of ctx.serviceWorkers()) {
      void onW(w);
    }
  });
}

try {
  const sw = await findOurServiceWorker(context);
  const extId = sw.url().split('/')[2];
  console.log('✓ Extension loaded on live Chrome, ID:', extId);

  // =========================================================================
  // TEST 1: LIVE https://d2l.ai/chapter_preliminaries/ndarray.html
  // =========================================================================
  const ndarrayPage = await context.newPage();
  ndarrayPage.on('pageerror', (e) => pageErrors.push(`ndarray: ${e.message}`));
  ndarrayPage.on('console', (m) => {
    if (m.type() === 'error' && /Content Security Policy|EvalError/i.test(m.text())) {
      cspErrors.push(`ndarray: ${m.text()}`);
    }
  });

  await ndarrayPage.goto('https://d2l.ai/chapter_preliminaries/ndarray.html', {
    waitUntil: 'networkidle',
    timeout: 45000,
  });
  await ndarrayPage.waitForTimeout(1500);

  const ndMetrics = await ndarrayPage.evaluate(() => {
    const bodyBg = getComputedStyle(document.body).backgroundColor;
    const bodyFg = getComputedStyle(document.body).color;
    const kwEl = document.querySelector('code span.kw, code span.op');
    const kwColor = kwEl ? getComputedStyle(kwEl).color : null;
    const stamped = document.querySelectorAll('[data-d2l-tex]').length;
    const mjxCount = document.querySelectorAll('mjx-container').length;
    const chips = document.querySelectorAll('.d2l-mk-topic-chip').length;
    const shapeInlays = document.querySelectorAll('.d2l-mk-shape-inlay').length;
    const exWorkbenches = document.querySelectorAll('.d2l-mk-ex-workbench').length;
    const skippedNonVisual = Array.from(document.querySelectorAll('section')).filter((sec) => {
      const h = sec.querySelector(':scope > h2, :scope > h3');
      if (!h) return false;
      const t = (h.textContent || '').trim();
      return /\b(Summary|Exercises|References)\b/i.test(t) && !!h.querySelector('.d2l-mk-topic-chip');
    }).length;
    const heapMB = performance.memory
      ? Math.round(performance.memory.usedJSHeapSize / (1024 * 1024))
      : null;
    return {
      theme: document.documentElement.dataset.d2lTheme,
      bodyBg,
      bodyFg,
      kwColor,
      stamped,
      mjxCount,
      chips,
      shapeInlays,
      exWorkbenches,
      skippedNonVisual,
      heapMB,
    };
  });
  console.log('✓ LIVE ndarray.html metrics:', JSON.stringify(ndMetrics));
  assert.equal(ndMetrics.theme, 'monokai-classic');
  assert.equal(ndMetrics.bodyBg, 'rgb(39, 40, 34)');
  assert.ok(ndMetrics.chips >= 5, `Expected >=5 topic chips on live ndarray.html, got ${ndMetrics.chips}`);
  assert.ok(ndMetrics.shapeInlays >= 4, `Expected >=4 inline Tensor Shape inlays on live ndarray.html, got ${ndMetrics.shapeInlays}`);
  assert.ok(ndMetrics.exWorkbenches >= 3, `Expected >=3 Exercise Workbenches on live ndarray.html, got ${ndMetrics.exWorkbenches}`);
  assert.equal(ndMetrics.skippedNonVisual, 0, 'Summary/Exercises sections must NOT get topic chips');
  assert.ok(ndMetrics.stamped >= 5, `Expected >=5 stamped MathJax formulas, got ${ndMetrics.stamped}`);

  // Scroll to Broadcasting section & screenshot live Monokai dark mode
  await ndarrayPage.locator('#sec-broadcasting').scrollIntoViewIfNeeded();
  await ndarrayPage.waitForTimeout(400);
  await ndarrayPage.screenshot({
    path: path.join(shotDir, 'live-ndarray-monokai.png'),
  });

  // Click Topic Chip on Broadcasting -> verify Zero-Fake-Plot Tensor Grid in SidePanel
  await ndarrayPage.locator('#sec-broadcasting .d2l-mk-topic-chip').click();
  await ndarrayPage.waitForTimeout(500);

  const studioBroadcast = await context.newPage();
  await studioBroadcast.setViewportSize({ width: 520, height: 1120 });
  studioBroadcast.on('pageerror', (e) => pageErrors.push(`studioBroadcast: ${e.message}`));
  await studioBroadcast.goto(`chrome-extension://${extId}/sidepanel.html`, {
    waitUntil: 'domcontentloaded',
  });
  await studioBroadcast.waitForTimeout(700);
  const bcMetrics = await studioBroadcast.evaluate(() => {
    const bodyText = document.body.textContent || '';
    const tabTexts = Array.from(document.querySelectorAll('.mk-tab')).map((el) =>
      (el.textContent || '').trim(),
    );
    const hasClarity = !!document.querySelector('.mk-clarity-banner');
    const junkFormulaChips = Array.from(document.querySelectorAll('.mk-formula-chip')).filter(
      (el) => /^[0-9]+$/.test((el.textContent || '').trim()),
    ).length;
    return {
      hasBroadcasting: bodyText.includes('Broadcasting'),
      tabTexts,
      hasClarity,
      junkFormulaChips,
    };
  });
  console.log('✓ LIVE Broadcasting Studio v1.0.2 checks:', JSON.stringify(bcMetrics));
  assert.ok(bcMetrics.hasBroadcasting, 'Expected Broadcasting loaded in Studio');
  assert.ok(bcMetrics.hasClarity, 'Expected ClarityHeader 3-layer banner');
  assert.ok(
    !bcMetrics.tabTexts.some((t) => /Đồ thị|Plots/i.test(t)),
    `Expected Plots tab HIDDEN on structural Broadcasting, got tabs: ${bcMetrics.tabTexts.join(', ')}`,
  );
  assert.equal(bcMetrics.junkFormulaChips, 0, 'Expected zero single-number junk formula chips');
  await studioBroadcast.screenshot({
    path: path.join(shotDir, 'live-studio-tensor-broadcast.png'),
  });
  console.log('✓ LIVE Broadcasting Topic -> Zero-Fake-Plot Tensor Grid Studio verified & captured');

  // =========================================================================
  // TEST 2: LIVE https://d2l.ai/chapter_preliminaries/calculus.html
  // =========================================================================
  const calcPage = await context.newPage();
  calcPage.on('pageerror', (e) => pageErrors.push(`calculus: ${e.message}`));
  await calcPage.goto('https://d2l.ai/chapter_preliminaries/calculus.html', {
    waitUntil: 'networkidle',
    timeout: 45000,
  });
  await calcPage.waitForTimeout(1800);

  const calcMetrics = await calcPage.evaluate(() => {
    const svgImg = document.querySelector('.quarto-figure img[src*=".svg"]');
    const svgFilter = svgImg ? getComputedStyle(svgImg).filter : null;
    const svgToggleCount = document.querySelectorAll('.d2l-mk-svg-toggle').length;
    const stamped = Array.from(document.querySelectorAll('[data-d2l-tex]')).map((el) => ({
      id: el.dataset.d2lEqId,
      tex: (el.dataset.d2lTex || '').slice(0, 50),
      display: el.dataset.d2lDisplay,
    }));
    return {
      svgFilter,
      svgToggleCount,
      stampedCount: stamped.length,
      displaySamples: stamped.filter((s) => s.display === 'true').slice(0, 4),
    };
  });
  console.log('✓ LIVE calculus.html metrics:', JSON.stringify(calcMetrics));
  assert.ok(calcMetrics.svgFilter?.includes('invert'), `Expected smart dark SVG filter, got ${calcMetrics.svgFilter}`);
  assert.ok(calcMetrics.svgToggleCount >= 1, 'Expected SVG light/dark toggle buttons');
  assert.ok(calcMetrics.displaySamples.length >= 2, 'Expected live MathJax display equations stamped');

  // Shift+Click two real equations on live calculus.html to test Formula Group Selection Basket!
  const eq1 = calcPage.locator('#eq-calculus-auto-1 [data-d2l-tex]').first();
  const eq2 = calcPage.locator('#eq-calculus-linear-1d [data-d2l-tex]').first();
  await eq1.scrollIntoViewIfNeeded();
  await calcPage.waitForTimeout(300);
  await eq1.click({ modifiers: ['Shift'], force: true });
  await eq2.scrollIntoViewIfNeeded();
  await eq2.click({ modifiers: ['Shift'], force: true });
  await calcPage.waitForTimeout(400);

  // Verify Shadow DOM Formula Group Basket appeared with 2 formulas!
  const basketCountText = await calcPage.evaluate(() => {
    const host = document.getElementById('d2l-monokai-overlay-host');
    return host?.shadowRoot?.textContent ?? '';
  });
  assert.ok(
    basketCountText.includes('(2)'),
    `Expected Formula Group Basket with (2) equations, got: ${basketCountText}`,
  );
  await calcPage.screenshot({
    path: path.join(shotDir, 'live-calculus-group-selection.png'),
  });
  console.log('✓ LIVE Shift+Click Formula Group Basket (2 formulas) verified & captured');

  // Click single formula L(w) = 3w^2 - 4w + 2 with Alt+Click to visualize in Studio
  await eq1.scrollIntoViewIfNeeded();
  await eq1.click({ modifiers: ['Alt'], force: true });
  await calcPage.waitForTimeout(500);

  // Inspect SidePanel on live L(w) = 3w^2 - 4w + 2 -> PlotView + TableView + Autograd CompGraph
  await studioBroadcast.reload({ waitUntil: 'domcontentloaded' });
  await studioBroadcast.waitForTimeout(700);
  const calcStudioText = await studioBroadcast.textContent('body');
  assert.ok(
    calcStudioText?.includes('L(w)') || calcStudioText?.includes('3w'),
    'Expected L(w) loaded in SidePanel from live calculus.html Alt+Click',
  );
  await studioBroadcast.screenshot({
    path: path.join(shotDir, 'live-studio-plot.png'),
  });

  // Switch to Live TableView & screenshot
  await studioBroadcast.getByRole('button', { name: /Bảng biểu/i }).click();
  await studioBroadcast.waitForTimeout(350);
  await studioBroadcast.screenshot({
    path: path.join(shotDir, 'live-studio-table.png'),
  });

  // Switch to Autograd Computation Graph & screenshot
  await studioBroadcast.getByRole('button', { name: /Hình vẽ/i }).click();
  await studioBroadcast.waitForTimeout(350);
  await studioBroadcast.screenshot({
    path: path.join(shotDir, 'live-studio-compgraph.png'),
  });

  // Test Inline Pinning to live calculus.html via PIN_VISUAL_TO_PAGE
  await calcPage.bringToFront();
  await studioBroadcast.getByRole('button', { name: /Ghim vào bài học/i }).click();
  await calcPage.waitForTimeout(500);
  const pinnedHosts = await calcPage.locator('.d2l-mk-pinned-visual-host').count();
  console.log('✓ Inline pinned visual cards on live calculus.html:', pinnedHosts);

  // =========================================================================
  // TEST 3: LIVE https://d2l.ai/chapter_preliminaries/linear-algebra.html (Norms -> VectorNormCanvas)
  // =========================================================================
  const laPage = await context.newPage();
  laPage.on('pageerror', (e) => pageErrors.push(`linear-algebra: ${e.message}`));
  await laPage.goto('https://d2l.ai/chapter_preliminaries/linear-algebra.html', {
    waitUntil: 'networkidle',
    timeout: 45000,
  });
  await laPage.waitForTimeout(1500);
  const normsChip = laPage
    .locator('section')
    .filter({ has: laPage.locator(':scope > h2, :scope > h3', { hasText: /Norms/i }) })
    .locator('.d2l-mk-topic-chip')
    .first();
  await normsChip.scrollIntoViewIfNeeded();
  await normsChip.click();
  await laPage.waitForTimeout(500);

  await studioBroadcast.reload({ waitUntil: 'domcontentloaded' });
  await studioBroadcast.waitForTimeout(700);
  const hasVectorSvg = (await studioBroadcast.locator('svg[aria-label="Vector & Norm 2D Canvas"]').count()) > 0;
  assert.ok(hasVectorSvg, 'Expected VectorNormCanvas SVG rendered for live Norms section');
  await studioBroadcast.screenshot({
    path: path.join(shotDir, 'live-studio-vector-norm.png'),
  });
  console.log('✓ LIVE linear-algebra.html Norms -> VectorNormCanvas verified & captured');

  // =========================================================================
  // TEST 4: LIVE https://d2l.ai/chapter_linear-classification/softmax-regression.html (Softmax -> ProbabilityBarPlot)
  // =========================================================================
  const smPage = await context.newPage();
  smPage.on('pageerror', (e) => pageErrors.push(`softmax: ${e.message}`));
  await smPage.goto('https://d2l.ai/chapter_linear-classification/softmax-regression.html', {
    waitUntil: 'networkidle',
    timeout: 45000,
  });
  await smPage.waitForTimeout(1500);
  const softmaxChip = smPage
    .locator('section')
    .filter({ has: smPage.locator(':scope > h2, :scope > h3', { hasText: /Softmax/i }) })
    .locator('.d2l-mk-topic-chip')
    .first();
  await softmaxChip.scrollIntoViewIfNeeded();
  await softmaxChip.click();
  await smPage.waitForTimeout(500);

  await studioBroadcast.reload({ waitUntil: 'domcontentloaded' });
  await studioBroadcast.waitForTimeout(700);
  const hasProbSvg = (await studioBroadcast.locator('svg[aria-label="Probability and Distribution Bar Plot"]').count()) > 0;
  assert.ok(hasProbSvg, 'Expected ProbabilityBarPlot SVG rendered for live Softmax section');
  await studioBroadcast.screenshot({
    path: path.join(shotDir, 'live-studio-softmax-bars.png'),
  });
  console.log('✓ LIVE softmax-regression.html Softmax -> ProbabilityBarPlot verified & captured');

  // =========================================================================
  // TEST 5-9: DEEP LEARNING CHAPTERS (Ch 5 Dropout, Ch 7 Conv2D, Ch 8 ResNet, Ch 9 RNN, Ch 11 Attention)
  // Proving 100% rich offline visuals WITHOUT pressing "Phân tích sâu AI"!
  // =========================================================================
  const deepChapters = [
    {
      name: 'Ch 5 Dropout',
      url: 'https://d2l.ai/chapter_multilayer-perceptrons/dropout.html',
      expectSelector: 'svg[aria-label="Probability and Distribution Bar Plot"]',
      expectText: /Dropout|Inverted/i,
      shot: null,
    },
    {
      name: 'Ch 7 Conv2D',
      url: 'https://d2l.ai/chapter_convolutional-neural-networks/conv-layer.html',
      expectSelector: 'svg[aria-label="Probability and Distribution Bar Plot"]',
      expectText: /Conv2D|Tích chập/i,
      shot: 'live-studio-conv2d.png',
    },
    {
      name: 'Ch 7.6 LeNet (nn.Sequential 4D Shapes)',
      url: 'https://d2l.ai/chapter_convolutional-neural-networks/lenet.html',
      expectSelector: 'svg',
      expectText: /Conv2D|LeNet|Tích chập|Minh hoạ/i,
      shot: null,
      checkSequentialShapes: true,
    },
    {
      name: 'Ch 8 ResNet',
      url: 'https://d2l.ai/chapter_convolutional-modern/resnet.html',
      expectSelector: 'svg',
      expectText: /ResNet|Residual|Kết nối Tắt/i,
      shot: null,
    },
    {
      name: 'Ch 9 RNN & BPTT',
      url: 'https://d2l.ai/chapter_recurrent-neural-networks/rnn.html',
      expectSelector: 'svg',
      expectText: /RNN|BPTT|Gradient Clipping/i,
      shot: null,
    },
    {
      name: 'Ch 10 Beam Search',
      url: 'https://d2l.ai/chapter_recurrent-modern/beam-search.html',
      sectionMatch: /Beam Search/i,
      expectSelector: 'svg',
      expectText: /Beam Search|L\^α/i,
      shot: null,
    },
    {
      name: 'Ch 11 Scaled Dot-Product Attention',
      url: 'https://d2l.ai/chapter_attention-mechanisms-and-transformers/attention-scoring-functions.html',
      sectionMatch: /Dot-Product Attention/i,
      expectSelector: 'svg[aria-label="Probability and Distribution Bar Plot"]',
      expectText: /Attention|√d_k/i,
      shot: 'live-studio-attention.png',
    },
  ];

  for (const ch of deepChapters) {
    const p = await context.newPage();
    p.on('pageerror', (e) => pageErrors.push(`${ch.name}: ${e.message}`));
    await p.goto(ch.url, { waitUntil: 'networkidle', timeout: 45000 });
    await p.waitForTimeout(1200);
    if (ch.checkSequentialShapes) {
      const seqInlays = await p.locator('.d2l-mk-shape-inlay').allTextContents();
      assert.ok(
        seqInlays.some((t) => /flatten|\(\d+|B,\s*\d+/i.test(t)),
        `Expected multi-layer nn.Sequential shape inlays on live lenet.html, got: ${seqInlays.slice(0, 6).join(' | ')}`,
      );
      console.log(`✓ LIVE LeNet nn.Sequential 4D CNN shape inlays verified (${seqInlays.length} annotations)`);
    }
    const chip = ch.sectionMatch
      ? p
          .locator('section')
          .filter({ has: p.locator(':scope > h2, :scope > h3', { hasText: ch.sectionMatch }) })
          .locator('.d2l-mk-topic-chip')
          .first()
      : p.locator('.d2l-mk-topic-chip').first();
    await chip.scrollIntoViewIfNeeded();
    await chip.click();
    await p.waitForTimeout(750);

    await studioBroadcast.reload({ waitUntil: 'domcontentloaded' });
    await studioBroadcast.waitForTimeout(800);
    const bodyText = (await studioBroadcast.textContent('body')) || '';
    const svgCnt = await studioBroadcast.locator(ch.expectSelector).count();
    assert.ok(
      ch.expectText.test(bodyText) && svgCnt >= 1,
      `Expected rich offline visual for ${ch.name} without AI click (svgCnt=${svgCnt})`,
    );
    if (ch.shot) {
      await studioBroadcast.screenshot({ path: path.join(shotDir, ch.shot) });
    }

    // Deep v1.1.0 Live Verification on Ch 11 Attention: Hover Reference Peek, Predict-Before-Reveal, Prerequisites & FSRS Recall Deck!
    if (ch.name.includes('Attention')) {
      const eqRefLink = p.locator('a[href*="#eq-"]').first();
      await eqRefLink.scrollIntoViewIfNeeded();
      await eqRefLink.hover();
      await p.waitForTimeout(450);
      const peekVisible = await p.evaluate(() => {
        const host = document.getElementById('d2l-monokai-overlay-host');
        return Boolean(host?.shadowRoot?.querySelector('.mk-peek-card'));
      });
      assert.ok(peekVisible, 'Expected Just-in-Time Hover Reference Peek card on live Equation link');
      console.log('✓ LIVE ScholarPhi Hover Reference Peek verified on attention-scoring-functions.html');

      // Predict-Before-Reveal + Save Note -> FSRS Active Recall Deck
      await studioBroadcast.getByRole('button', { name: /Bão hoà >99%/i }).click();
      await studioBroadcast.waitForTimeout(250);
      const predBody = (await studioBroadcast.textContent('body')) || '';
      assert.ok(predBody.includes('Chính xác'), 'Expected Predict-Before-Reveal confirmation');

      // Verify new Progressive Deep Explain tab ("Giải thích")
      await studioBroadcast.getByRole('button', { name: /^Giải thích$/i }).click();
      await studioBroadcast.waitForTimeout(250);
      const explainBody = (await studioBroadcast.textContent('body')) || '';
      assert.ok(
        explainBody.includes('Trọng tâm riêng của mục này') &&
          explainBody.includes('Nhắc cực gọn từ chương trước'),
        'Expected Progressive Deep Explain tab with focused steps + 1-line prior recall',
      );
      await studioBroadcast.screenshot({ path: path.join(shotDir, 'live-studio-deep-explain.png') });
      await studioBroadcast.getByRole('button', { name: /^Đồ thị$/i }).click();
      await studioBroadcast.waitForTimeout(200);

      await studioBroadcast.getByRole('button', { name: /Lưu sổ tay/i }).click();
      await studioBroadcast.waitForTimeout(350);
      const dueBtn = studioBroadcast.getByRole('button', { name: /Ôn:/i });
      assert.ok((await dueBtn.count()) >= 1, 'Expected FSRS due badge Ôn: N after saving note');
      await dueBtn.click();
      await studioBroadcast.waitForTimeout(350);
      await studioBroadcast.screenshot({ path: path.join(shotDir, 'live-studio-recall.png') });
      console.log('✓ LIVE Predict-Before-Reveal & FSRS Active Recall Deck verified & captured');
    }

    console.log(`✓ LIVE ${ch.name} -> Instant offline interactive visual verified (0 AI clicks)`);
    await p.close();
  }

  // Popup screenshot
  const popup = await context.newPage();
  await popup.setViewportSize({ width: 365, height: 575 });
  await popup.goto(`chrome-extension://${extId}/popup.html`, {
    waitUntil: 'domcontentloaded',
  });
  await popup.waitForTimeout(350);
  await popup.screenshot({
    path: path.join(shotDir, 'live-popup.png'),
  });

  assert.deepEqual(pageErrors, [], `Page errors: ${pageErrors.join('; ')}`);
  assert.deepEqual(cspErrors, [], `CSP errors: ${cspErrors.join('; ')}`);
  console.log('ALL LIVE https://d2l.ai PRODUCTION TESTS PASSED (0 errors)!');
} finally {
  await context.close();
  fs.rmSync(userDataDir, { recursive: true, force: true });
}
