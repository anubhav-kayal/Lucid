// Renders the Chrome Web Store promo tiles from HTML.
//   node store/render-promo.js  -> store/promo/small-tile.png, marquee.png
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const root = path.join(__dirname, '..');
const out = path.join(__dirname, 'promo');
const font = file => `data:font/woff2;base64,${fs.readFileSync(path.join(root, 'fonts', file)).toString('base64')}`;
const screen = path.join(__dirname, 'screenshots', '1-reader-light.png');
const screenData = fs.existsSync(screen) ? `data:image/png;base64,${fs.readFileSync(screen).toString('base64')}` : '';

const lens = size => `<svg width="${size}" height="${size}" viewBox="0 0 128 128"><rect width="128" height="128" rx="30" fill="#24372f"/><path d="M14 64 C34 30 94 30 114 64 C94 98 34 98 14 64 Z" fill="#a8d8b5"/><rect x="36" y="50" width="56" height="7" rx="3.5" fill="#1b2a26" opacity=".38"/><rect x="30" y="60.5" width="68" height="7" rx="3.5" fill="#1b2a26"/><rect x="40" y="71" width="44" height="7" rx="3.5" fill="#1b2a26" opacity=".38"/></svg>`;

const base = `
  @font-face { font-family: 'Atkinson Hyperlegible'; src: url(${font('atkinson-hyperlegible-latin-700-normal.woff2')}); font-weight: 700; }
  @font-face { font-family: 'Atkinson Hyperlegible'; src: url(${font('atkinson-hyperlegible-latin-400-normal.woff2')}); font-weight: 400; }
  * { box-sizing: border-box; margin: 0; }
  body { background: #1b2a26; color: #e0e8e4; font-family: 'Atkinson Hyperlegible', sans-serif; overflow: hidden; }
  h1 { font-family: Charter, 'Iowan Old Style', Georgia, serif; color: #f7f9f8; letter-spacing: -0.02em; line-height: 1.05; }
  .band { background: linear-gradient(transparent 18%, rgb(168 216 181 / 30%) 18%, rgb(168 216 181 / 30%) 86%, transparent 86%); }
`;

const small = `<!doctype html><html><head><style>${base}
  body { width: 440px; height: 280px; padding: 34px 36px; display: grid; align-content: space-between; }
  .brand { display: flex; align-items: center; gap: 12px; font-size: 26px; font-weight: 700; color: #f7f9f8; }
  h1 { font-size: 40px; }
  p { color: #a8d8b5; font-size: 16px; font-weight: 700; }
</style></head><body>
  <div class="brand">${lens(44)}Lucid</div>
  <h1>Dense pages,<br><span class="band">in plain words.</span></h1>
  <p>Private, on-device AI reader</p>
</body></html>`;

const marquee = `<!doctype html><html><head><style>${base}
  body { width: 1400px; height: 560px; display: grid; grid-template-columns: 520px 1fr; align-items: center; gap: 56px; padding: 0 0 0 80px; }
  .brand { display: flex; align-items: center; gap: 14px; font-size: 30px; font-weight: 700; color: #f7f9f8; margin-bottom: 36px; }
  h1 { font-size: 68px; margin-bottom: 24px; }
  p { color: #aab8b2; font-size: 22px; line-height: 1.5; max-width: 30ch; }
  img { width: 100%; border-radius: 16px 0 0 16px; box-shadow: 0 30px 80px rgb(0 0 0 / 45%); transform: translateY(40px); }
</style></head><body>
  <div><div class="brand">${lens(52)}Lucid</div><h1>Dense pages,<br><span class="band">in plain words.</span></h1><p>A calm reader for Chrome that simplifies, summarises and reads aloud. Privately, on your device.</p></div>
  ${screenData ? `<img src="${screenData}" alt="">` : '<div></div>'}
</body></html>`;

(async () => {
  fs.mkdirSync(out, { recursive: true });
  const browser = await chromium.launch();
  for (const [name, html, width, height] of [['small-tile', small, 440, 280], ['marquee', marquee, 1400, 560]]) {
    const page = await browser.newPage({ viewport: { width, height } });
    await page.setContent(html);
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: path.join(out, `${name}.png`) });
    console.log(`store/promo/${name}.png`);
  }
  await browser.close();
})().catch(error => { console.error(error); process.exitCode = 1; });
