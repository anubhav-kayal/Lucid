// Real-browser smoke test: loads the packaged extension in Chromium and
// drives the reader on a local article.
//   npm run test:browser          (headless)
//   HEADED=1 npm run test:browser (watch it)
const assert = require('assert');
const { launch } = require('./harness');

(async () => {
  const lucid = await launch({ headless: !process.env.HEADED });
  const errors = [];
  try {
    const page = await lucid.context.newPage();
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(`${lucid.origin}/demo/rivers.html`);

    const opened = await lucid.toggleReader(page);
    assert.strictEqual(opened.active, true);
    assert.ok(!opened.notSimplifiable, 'demo article should be readable');

    const host = page.locator('#lucid-reader-host');
    await host.locator('.lucid-title').waitFor();
    assert.match(await host.locator('.lucid-title').textContent(), /refuse to run straight/);
    assert.strictEqual(await host.locator('nav.lucid-toc .lucid-toc-item').count(), 3);
    assert.match(await host.locator('.lucid-meta').textContent(), /min read/);
    assert.strictEqual(await page.locator('body').isVisible(), false, 'original page is hidden');
    assert.ok(await host.locator('.lucid-dock').isVisible(), 'dock is visible');

    // Stylesheet and tokens load inside the shadow root
    const paper = await host.locator('.lucid-app').evaluate(node => getComputedStyle(node).backgroundColor);
    assert.strictEqual(paper, 'rgb(247, 249, 248)');

    // Theme switch through preferences applies live
    await lucid.setPrefs({ theme: 'dark' });
    await page.waitForFunction(() => document.querySelector('#lucid-reader-host').shadowRoot.querySelector('.lucid-app').dataset.theme === 'dark');
    const dark = await host.locator('.lucid-app').evaluate(node => getComputedStyle(node).backgroundColor);
    assert.strictEqual(dark, 'rgb(18, 26, 24)');

    // Settings panel opens, Escape closes it, second Escape exits
    await host.locator('.lucid-aa-button').click();
    assert.ok(await host.locator('.lucid-aa-panel').isVisible());
    await page.keyboard.press('Escape');
    assert.ok(!(await host.locator('.lucid-aa-panel').isVisible()));
    await page.keyboard.press('Escape');
    await page.locator('#lucid-reader-host').waitFor({ state: 'detached' });
    assert.ok(await page.locator('body').isVisible(), 'original page is restored');

    // Re-open works after exit (no double-injection errors)
    const again = await lucid.toggleReader(page);
    assert.strictEqual(again.active, true);

    // A non-article page shows the friendly empty state
    const search = await lucid.context.newPage();
    search.on('pageerror', error => errors.push(error.message));
    await search.goto(`${lucid.origin}/fixtures/not-article.html`);
    const result = await lucid.toggleReader(search);
    assert.strictEqual(result.notSimplifiable, true);
    await search.locator('#lucid-reader-host .lucid-empty-card').waitFor();

    assert.deepStrictEqual(errors, [], `page errors: ${errors.join('; ')}`);
    console.log('PASS: real-browser reader smoke test');
  } finally {
    await lucid.close();
  }
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
