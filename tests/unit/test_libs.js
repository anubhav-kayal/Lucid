// Unit tests for shared libraries and the extension manifest.
const assert = require('assert');
const fs = require('fs');
const path = require('path');

const semver = require('../../lib/semver');
const prefs = require('../../lib/preferences');
const { checkGrounding } = require('../../lib/entity-preservation');
const contentFiles = require('../../lib/content-files');

const tests = {
  'semver orders releases and prereleases'() {
    assert.ok(semver.gt('1.0.0', '1.0.0-rc.1'));
    assert.ok(semver.gt('1.0.0-rc.10', '1.0.0-rc.2'));
    assert.ok(semver.gt('v1.10.0', '1.9.9'));
    assert.strictEqual(semver.compare('v2.0.0', '2.0.0'), 0);
    assert.ok(!semver.gt('not-a-version', '0.0.1'));
    assert.ok(semver.isPrerelease('1.0.0-beta.1'));
  },

  'preferences clamp values and reject unknown choices'() {
    const value = prefs.normalize({ size: 99, lineHeight: 0.5, width: 'wide', theme: 'neon', font: 'dyslexic', extra: true });
    assert.strictEqual(value.size, 28);
    assert.strictEqual(value.lineHeight, 1.3);
    assert.strictEqual(value.width, prefs.DEFAULTS.width);
    assert.strictEqual(value.theme, 'auto');
    assert.strictEqual(value.font, 'dyslexic');
    assert.strictEqual('extra' in value, false);
    assert.strictEqual(prefs.step(prefs.normalize(), 'size', 1), prefs.DEFAULTS.size + 1);
    assert.strictEqual(prefs.step(prefs.normalize({ size: 28 }), 'size', 1), 28);
  },

  async 'preferences load defaults without chrome storage'() {
    const loaded = await prefs.load();
    assert.deepStrictEqual(loaded, prefs.normalize());
  },

  'grounding flags numbers and names the source never mentions'() {
    const source = 'On March 3, 2024, Dr. Smith said 2,847 people attended in Boston.';
    assert.strictEqual(checkGrounding(source, '- Dr. Smith said 2,847 people attended.').passed, true);
    const result = checkGrounding(source, '- About 5,000 people attended in New York City.');
    assert.strictEqual(result.passed, false);
    assert.ok(result.unsupported.some(item => item.includes('5000')));
    assert.ok(result.unsupported.some(item => item.includes('new york city')));
  },

  'every injected content file exists'() {
    contentFiles.forEach(file => assert.ok(fs.existsSync(path.join(__dirname, '..', '..', file)), `${file} is missing`));
    assert.strictEqual(contentFiles[contentFiles.length - 1], 'content/main.js', 'main.js must load last');
  },

  'manifest is store-ready'() {
    const root = path.join(__dirname, '..', '..');
    const manifest = JSON.parse(fs.readFileSync(path.join(root, 'manifest.json'), 'utf8'));
    const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
    assert.strictEqual(manifest.version, pkg.version, 'manifest and package.json versions must match');
    assert.ok(!manifest.host_permissions, 'no blanket host permissions');
    assert.ok(!manifest.content_scripts, 'content is injected on demand');
    assert.ok(manifest.description.length <= 132, 'store summary is limited to 132 characters');
    Object.values(manifest.icons).forEach(icon => assert.ok(fs.existsSync(path.join(root, icon)), `${icon} missing`));
    [manifest.background.service_worker, manifest.action.default_popup, manifest.options_ui.page]
      .forEach(file => assert.ok(fs.existsSync(path.join(root, file)), `${file} missing`));
  },
};

(async () => {
  for (const [name, test] of Object.entries(tests)) {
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
