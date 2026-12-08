// Launches Chromium with a test copy of Lucid loaded, and serves local pages.
// The test copy differs from the release in two ways only:
//  - host access to http://127.0.0.1/* (a click on the toolbar button grants
//    this via activeTab in real use; automation can't click the toolbar)
//  - the reader's shadow root is open so tests can inspect it.
const fs = require('fs');
const http = require('http');
const os = require('os');
const path = require('path');
const { chromium } = require('playwright');
const { stage } = require('../../scripts/package');

const ROOT = path.join(__dirname, '..', '..');
// A readable hostname for the local server, so screenshots don't show an IP.
const HOST = 'fieldnotebook.test';

function serve() {
  const roots = { '/fixtures/': path.join(ROOT, 'tests/extraction/fixtures'), '/demo/': path.join(ROOT, 'docs/demo') };
  const server = http.createServer((request, response) => {
    const prefix = Object.keys(roots).find(key => request.url.startsWith(key));
    const file = prefix && path.join(roots[prefix], path.normalize(decodeURIComponent(request.url.slice(prefix.length).split('?')[0])));
    if (!file || !file.startsWith(roots[prefix]) || !fs.existsSync(file)) {
      response.writeHead(404);
      response.end('Not found');
      return;
    }
    response.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
    fs.createReadStream(file).pipe(response);
  });
  return new Promise(resolve => server.listen(0, '127.0.0.1', () => resolve({ server, origin: `http://${HOST}:${server.address().port}` })));
}

async function launch({ headless = true, viewport = { width: 1280, height: 800 }, colorScheme = 'light' } = {}) {
  const extensionDir = fs.mkdtempSync(path.join(os.tmpdir(), 'lucid-ext-'));
  stage(extensionDir);
  const manifestPath = path.join(extensionDir, 'manifest.json');
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  manifest.host_permissions = ['http://127.0.0.1/*', `http://${HOST}/*`];
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2));
  const corePath = path.join(extensionDir, 'content', 'core.js');
  fs.writeFileSync(corePath, fs.readFileSync(corePath, 'utf8').replace("mode: 'closed'", "mode: 'open'"));
  const selectionPath = path.join(extensionDir, 'content', 'selection.js');
  fs.writeFileSync(selectionPath, fs.readFileSync(selectionPath, 'utf8').replace("mode: 'closed'", "mode: 'open'"));

  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'lucid-profile-'));
  const context = await chromium.launchPersistentContext(userDataDir, {
    channel: 'chromium',
    headless,
    viewport,
    colorScheme,
    args: [`--disable-extensions-except=${extensionDir}`, `--load-extension=${extensionDir}`, `--host-resolver-rules=MAP ${HOST} 127.0.0.1`],
  });
  let [worker] = context.serviceWorkers();
  if (!worker) worker = await context.waitForEvent('serviceworker');
  const extensionId = new URL(worker.url()).host;
  const { server, origin } = await serve();

  // The welcome tab opens on install; close it so tests start clean.
  await new Promise(resolve => setTimeout(resolve, 500));
  for (const page of context.pages()) {
    if (page.url().includes('welcome.html')) await page.close();
  }

  async function toggleReader(page) {
    const url = page.url();
    return worker.evaluate(async target => {
      const [tab] = await chrome.tabs.query({ url: target });
      return sendToTab(tab.id, { type: 'TOGGLE_READER_VIEW' });
    }, url);
  }

  async function setPrefs(patch) {
    await worker.evaluate(async value => {
      const current = (await chrome.storage.sync.get('readerPrefs')).readerPrefs || {};
      await chrome.storage.sync.set({ readerPrefs: { ...current, ...value } });
    }, patch);
  }

  async function close() {
    await context.close();
    server.close();
    fs.rmSync(extensionDir, { recursive: true, force: true });
    fs.rmSync(userDataDir, { recursive: true, force: true });
  }

  return { context, worker, extensionId, origin, toggleReader, setPrefs, close };
}

module.exports = { launch };
