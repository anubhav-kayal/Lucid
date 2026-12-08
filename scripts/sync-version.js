// Copies package.json's version into manifest.json. Runs automatically
// during `npm version <patch|minor|major|prerelease>`.
// Chrome only accepts numeric versions, so 1.2.0-rc.1 becomes
// version "1.2.0" with version_name "1.2.0-rc.1".
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const manifestPath = path.join(root, 'manifest.json');
const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));

const numeric = pkg.version.replace(/-.*$/, '');
manifest.version = numeric;
if (numeric !== pkg.version) manifest.version_name = pkg.version;
else delete manifest.version_name;

fs.writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
console.log(`manifest.json → ${pkg.version}`);
