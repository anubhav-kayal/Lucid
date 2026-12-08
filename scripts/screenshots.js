// Captures Chrome Web Store / user-guide screenshots (1280x800) of the real
// extension running on the bundled demo article.
//   npm run screenshots                 -> store/screenshots/*.png
//   node scripts/screenshots.js <dir>   -> custom output folder
const fs = require('fs');
const path = require('path');
const { launch } = require('../tests/browser/harness');

const outDir = path.resolve(process.argv[2] || path.join(__dirname, '..', 'store', 'screenshots'));

// Representative output of the Key points feature for the demo article;
// headless Chromium has no on-device model to generate it live.
const SAMPLE_POINTS = [
  'Rivers bend because flowing water and a soft riverbed are naturally unstable, even in a lab.',
  'Fast water on the outside of a bend wears the bank away, and slow water on the inside drops sand, so the bend grows.',
  'When two loops meet, the river cuts through and leaves an oxbow lake behind.',
  'Straightening the Mississippi in 1942 didn’t last: the river started bending again.',
];

async function reader(lucid, prefs, { panel, summary, simplify, focusIndex } = {}) {
  await lucid.setPrefs(prefs);
  const page = await lucid.context.newPage();
  await page.goto(`${lucid.origin}/demo/rivers.html`);
  await lucid.toggleReader(page);
  const host = page.locator('#lucid-reader-host');
  await host.locator('.lucid-title').waitFor();
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate(({ summary, simplify, points }) => {
    const shadow = document.querySelector('#lucid-reader-host').shadowRoot;
    shadow.querySelector('.lucid-status')?.setAttribute('hidden', '');
    if (summary) {
      const section = shadow.querySelector('.lucid-summary');
      section.hidden = false;
      section.innerHTML = '<h2 class="lucid-summary-title">Key points</h2><ul class="lucid-summary-list"></ul><p class="lucid-summary-note">Written by Gemini Nano on this device. Check important details against the text.</p>';
      points.forEach(point => {
        const li = document.createElement('li');
        li.textContent = point;
        section.querySelector('ul').appendChild(li);
      });
      shadow.querySelector('.lucid-summary-button').setAttribute('aria-pressed', 'true');
    }
    if (simplify) {
      const paragraph = shadow.querySelectorAll('.lucid-content p')[1];
      paragraph.textContent = 'Rivers don’t bend because something is in the way. Even in a lab tank full of even sand, a straight channel starts to curve within hours. Bending is simply what moving water does to a soft riverbed.';
      paragraph.classList.add('lucid-simplified');
      const note = document.createElement('div');
      note.className = 'lucid-note';
      note.innerHTML = '<span>Simplified</span><button class="lucid-note-toggle" type="button">Show original</button>';
      paragraph.before(note);
      const select = shadow.querySelector('.lucid-reading-level');
      select.value = 'simpler';
      shadow.querySelector('.lucid-simplify').textContent = 'Simplified';
    }
  }, { summary, simplify, points: SAMPLE_POINTS });
  if (focusIndex !== undefined) {
    await page.evaluate(index => {
      const shadow = document.querySelector('#lucid-reader-host').shadowRoot;
      const blocks = shadow.querySelectorAll('.lucid-content p');
      blocks[index].scrollIntoView({ block: 'center' });
    }, focusIndex);
    await page.waitForTimeout(400);
  }
  await page.evaluate(() => document.querySelector('#lucid-reader-host').shadowRoot.querySelector('.lucid-dock').classList.remove('is-tucked'));
  if (panel) await host.locator(panel === 'aa' ? '.lucid-aa-button' : '.lucid-toc-button').click();
  await page.waitForTimeout(450);
  return page;
}

(async () => {
  fs.mkdirSync(outDir, { recursive: true });
  const lucid = await launch({ headless: !process.env.HEADED });
  try {
    const shots = [
      ['1-reader-light', { theme: 'light', font: 'serif', focusMode: false, showToc: true }, { summary: true }],
      ['2-simplified-sepia', { theme: 'sepia', font: 'serif', focusMode: false }, { simplify: true }],
      ['3-settings-dark', { theme: 'dark', font: 'hyperlegible', focusMode: false }, { panel: 'aa', focusIndex: 3 }],
      ['4-focus-mode', { theme: 'light', font: 'serif', focusMode: true }, { focusIndex: 4 }],
    ];
    for (const [name, prefs, options] of shots) {
      const page = await reader(lucid, prefs, options);
      await page.screenshot({ path: path.join(outDir, `${name}.png`) });
      await page.close();
      console.log(`${name}.png`);
    }
    await lucid.setPrefs({ theme: 'light', font: 'serif', focusMode: false });

    const welcome = await lucid.context.newPage();
    await welcome.goto(`chrome-extension://${lucid.extensionId}/ui/welcome.html`);
    await welcome.evaluate(() => document.fonts.ready);
    await welcome.waitForTimeout(2600);
    await welcome.screenshot({ path: path.join(outDir, '5-welcome.png') });
    console.log('5-welcome.png');

    const options = await lucid.context.newPage();
    await options.goto(`chrome-extension://${lucid.extensionId}/ui/options.html`);
    await options.waitForTimeout(600);
    await options.screenshot({ path: path.join(outDir, '6-settings.png') });
    console.log('6-settings.png');

    const article = await lucid.context.newPage();
    await article.goto(`${lucid.origin}/demo/rivers.html`);
    const tabId = await lucid.worker.evaluate(async url => (await chrome.tabs.query({ url }))[0].id, article.url());
    const popup = await lucid.context.newPage();
    await popup.setViewportSize({ width: 340, height: 560 });
    await popup.goto(`chrome-extension://${lucid.extensionId}/ui/popup.html?tabId=${tabId}`);
    await popup.waitForTimeout(600);
    await popup.screenshot({ path: path.join(outDir, '7-popup.png'), fullPage: true });
    console.log('7-popup.png');
  } finally {
    await lucid.close();
  }
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
