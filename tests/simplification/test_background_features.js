// Service-worker tests for summaries, selection simplification, cloud
// permission gating, and the sideload update checker.

const assert = require('assert');
const fs = require('fs');
const vm = require('vm');

function loadBackground({ manifest = { version: '1.0.0' }, storage = {}, fetchImpl, permissionGranted = true } = {}) {
  const listeners = [];
  const runtimeMessages = [];
  const badges = [];
  const chrome = {
    offscreen: { hasDocument: async () => true, createDocument: async () => {}, Reason: { DOM_SCRAPING: 'DOM_SCRAPING' } },
    runtime: {
      onMessage: { addListener: listener => listeners.push(listener) },
      onInstalled: { addListener: () => {} },
      onStartup: { addListener: () => {} },
      getManifest: () => manifest,
      sendMessage: async message => {
        runtimeMessages.push(message);
        if (message.type === 'SUMMARIZE_OFFSCREEN') return { success: true, summary: '- Point one\n- Point two' };
        if (message.type === 'INIT_AI_SESSION') return { success: true };
        if (message.type === 'SIMPLIFY_CHUNK') return { success: true, result: `plain:${message.text}` };
        return { success: true };
      },
    },
    tabs: { sendMessage: async () => {} },
    action: {
      setBadgeText: async value => badges.push(value),
      setBadgeBackgroundColor: async () => {},
    },
    permissions: { contains: async () => permissionGranted },
    storage: {
      local: {
        get: async keys => {
          const list = Array.isArray(keys) ? keys : [keys];
          return Object.fromEntries(list.map(key => [key, storage[key]]));
        },
        set: async value => Object.assign(storage, value),
        remove: async keys => [].concat(keys).forEach(key => delete storage[key]),
      },
    },
  };
  const context = vm.createContext({
    chrome, console, Map, Object, JSON, Date, Promise, setTimeout, URL, AbortController,
    fetch: fetchImpl || (async () => { throw new Error('network disabled in tests'); }),
  });
  context.self = context;
  context.importScripts = (...files) => files.forEach(file => vm.runInContext(fs.readFileSync(file, 'utf8'), context));
  vm.runInContext(fs.readFileSync('background.js', 'utf8'), context);

  function send(message, sender = { tab: { id: 7, url: 'https://news.example.com/story' } }) {
    return new Promise(resolve => {
      const keepAlive = listeners[0](message, sender, resolve);
      if (!keepAlive) resolve(undefined);
    });
  }
  return { send, storage, runtimeMessages, badges };
}

async function testSummaryUsesOffscreenAndCaches() {
  const bg = loadBackground();
  const first = await bg.send({ type: 'SUMMARIZE_ARTICLE', requestId: 's1', cacheKey: 'k', title: 'T', text: 'Some article text.' });
  assert.strictEqual(first.success, true);
  assert.match(first.summary, /Point one/);
  assert.strictEqual(first.source, 'on-device');
  const second = await bg.send({ type: 'SUMMARIZE_ARTICLE', requestId: 's2', cacheKey: 'k', title: 'T', text: 'Some article text.' });
  assert.strictEqual(second.cached, true);
  assert.strictEqual(bg.runtimeMessages.filter(message => message.type === 'SUMMARIZE_OFFSCREEN').length, 1);
}

async function testSelectionSimplifiesLocallyAndCleansUp() {
  const bg = loadBackground();
  const response = await bg.send({ type: 'SIMPLIFY_TEXT', text: 'A rather convoluted sentence.' });
  assert.strictEqual(response.success, true);
  assert.strictEqual(response.mode, 'local');
  assert.strictEqual(response.result, 'plain:A rather convoluted sentence.');
  assert.ok(bg.runtimeMessages.some(message => message.type === 'DESTROY_AI_SESSION'));
}

async function testCloudNeedsHostPermission() {
  const bg = loadBackground({
    permissionGranted: false,
    storage: { aiMode: 'cloud', apiProvider: 'anthropic', apiKey: 'k', domainAllowlist: ['example.com'] },
  });
  const config = await bg.send({ type: 'GET_PROCESSING_CONFIG' });
  assert.strictEqual(config.mode, 'blocked');
  assert.match(config.reason, /permission/i);
  assert.strictEqual('apiKey' in config, false);
}

async function testPopupConfigUsesExplicitUrl() {
  const bg = loadBackground({
    storage: { aiMode: 'cloud', apiProvider: 'anthropic', apiKey: 'k', domainAllowlist: ['example.com'] },
  });
  const config = await bg.send({ type: 'GET_PROCESSING_CONFIG', url: 'https://blog.example.com/post' }, {});
  assert.strictEqual(config.mode, 'cloud');
  assert.strictEqual(config.model, 'claude-haiku-5-5');
}

async function testUpdateCheckerFindsNewerRelease() {
  const releases = [
    { tag_name: 'v1.2.0-rc.1', prerelease: true, draft: false, html_url: 'rc', assets: [] },
    { tag_name: 'v1.1.0', prerelease: false, draft: false, html_url: 'https://github.com/x/releases/v1.1.0', body: 'Notes', assets: [{ name: 'lucid-v1.1.0.zip', browser_download_url: 'zip-url' }] },
    { tag_name: 'v1.0.0', prerelease: false, draft: false, html_url: 'old', assets: [] },
  ];
  const bg = loadBackground({ fetchImpl: async () => ({ ok: true, json: async () => releases }) });
  const info = await bg.send({ type: 'CHECK_FOR_UPDATES' }, {});
  assert.strictEqual(info.available, true);
  assert.strictEqual(info.latest, '1.1.0', 'stable installs ignore prereleases');
  assert.strictEqual(info.zipUrl, 'zip-url');
  assert.ok(bg.badges.some(badge => badge.text === '↑'));
}

async function testUpdateCheckerSkipsStoreInstalls() {
  let fetched = false;
  const bg = loadBackground({
    manifest: { version: '1.0.0', update_url: 'https://clients2.google.com/service/update2/crx' },
    fetchImpl: async () => { fetched = true; return { ok: true, json: async () => [] }; },
  });
  const info = await bg.send({ type: 'CHECK_FOR_UPDATES' }, {});
  assert.strictEqual(info.storeManaged, true);
  assert.strictEqual(fetched, false);
}

const tests = [
  ['summary uses the offscreen model and caches the result', testSummaryUsesOffscreenAndCaches],
  ['selection simplification runs locally and releases the session', testSelectionSimplifiesLocallyAndCleansUp],
  ['cloud mode is blocked until the provider permission is granted', testCloudNeedsHostPermission],
  ['popup can ask for the processing config of a specific URL', testPopupConfigUsesExplicitUrl],
  ['update checker finds the newest stable release', testUpdateCheckerFindsNewerRelease],
  ['update checker never runs for Chrome Web Store installs', testUpdateCheckerSkipsStoreInstalls],
];

(async () => {
  for (const [name, test] of tests) {
    try {
      await test();
      console.log(`PASS: ${name}`);
    } catch (error) {
      console.error(`FAIL: ${name}`);
      console.error(error);
      process.exitCode = 1;
    }
  }
})();
