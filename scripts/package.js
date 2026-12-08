// Builds the Chrome Web Store / GitHub release zip from an allowlist of
// runtime files, after validating the manifest. Also used by the browser
// tests to stage an unpacked copy.
//
//   node scripts/package.js            -> dist/lucid-vX.Y.Z.zip
//   node scripts/package.js --stage D  -> copies the runtime files into D

const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const RUNTIME = ['manifest.json', 'background.js', 'offscreen.html', 'offscreen.js', 'content', 'lib', 'ui', 'styles', 'fonts', 'icons'];
const IGNORED = /(^|\/)(\.|_)|\.svg$|\.map$/; // dotfiles, AppleDouble (._*), sources

function walk(relative) {
  const absolute = path.join(ROOT, relative);
  if (!fs.existsSync(absolute)) throw new Error(`Missing runtime path: ${relative}`);
  if (fs.statSync(absolute).isFile()) return [relative];
  return fs.readdirSync(absolute).sort().flatMap(name => {
    const child = path.posix.join(relative, name);
    if (IGNORED.test(name)) return [];
    return walk(child);
  });
}

function collectFiles() {
  return RUNTIME.flatMap(walk).filter(file => !IGNORED.test(path.basename(file)));
}

function changelogSections(markdown) {
  const sections = [];
  const pattern = /^## \[(.+?)\](?: - (\d{4}-\d{2}-\d{2}))?\s*$/gm;
  const matches = [...markdown.matchAll(pattern)];
  matches.forEach((match, index) => {
    const end = index + 1 < matches.length ? matches[index + 1].index : markdown.length;
    const body = markdown.slice(match.index + match[0].length, end).trim();
    sections.push({ version: match[1], date: match[2] || null, body });
  });
  return sections;
}

function writeChangelogJson() {
  const markdown = fs.readFileSync(path.join(ROOT, 'CHANGELOG.md'), 'utf8');
  const sections = changelogSections(markdown).slice(0, 5);
  fs.writeFileSync(path.join(ROOT, 'ui', 'changelog.json'), `${JSON.stringify(sections, null, 2)}\n`);
  // The website's What's new page mirrors CHANGELOG.md.
  const docsPage = path.join(ROOT, 'docs', 'changelog.md');
  if (fs.existsSync(path.dirname(docsPage))) {
    const body = markdown.replace(/^# Changelog\s*/, '');
    fs.writeFileSync(docsPage, `---\nlayout: default\ntitle: What's new\n---\n\n<!-- Generated from CHANGELOG.md by scripts/package.js. Edit CHANGELOG.md instead. -->\n\n# What's new\n\n${body}`);
  }
  return sections;
}

function validate(files) {
  const errors = [];
  const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'manifest.json'), 'utf8'));
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
  const has = file => files.includes(file);

  if (manifest.version !== pkg.version.replace(/-.*$/, '')) {
    errors.push(`manifest version ${manifest.version} does not match package.json ${pkg.version}`);
  }
  if (manifest.host_permissions?.length) errors.push('host_permissions must stay empty; use activeTab or optional_host_permissions');
  if (manifest.description.length > 132) errors.push('description exceeds 132 characters');
  const referenced = [
    manifest.background.service_worker,
    manifest.action.default_popup,
    manifest.options_ui.page,
    ...Object.values(manifest.icons),
    ...Object.values(manifest.action.default_icon || {}),
    ...require('../lib/content-files'),
    'offscreen.html', 'ui/welcome.html', 'ui/changelog.json', 'lib/semver.js', 'lib/content-files.js',
  ];
  referenced.forEach(file => { if (!has(file)) errors.push(`referenced file not packaged: ${file}`); });
  for (const entry of manifest.web_accessible_resources || []) {
    for (const resource of entry.resources) {
      const pattern = new RegExp(`^${resource.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '[^/]*')}$`);
      if (!files.some(file => pattern.test(file))) errors.push(`web_accessible_resources entry matches nothing: ${resource}`);
    }
  }
  if (files.some(file => /(^|\/)\._|\.DS_Store|tests\/|node_modules\//.test(file))) errors.push('non-runtime files slipped into the package');
  if (!has('lib/readability.js') || fs.statSync(path.join(ROOT, 'lib/readability.js')).size < 10000) errors.push('lib/readability.js is missing; run npm run build');
  if (!has('lib/mermaid.min.js') || fs.statSync(path.join(ROOT, 'lib/mermaid.min.js')).size < 100000) errors.push('lib/mermaid.min.js is missing; run npm run build');
  if (errors.length) {
    throw new Error(`Package validation failed:\n  - ${errors.join('\n  - ')}`);
  }
  return manifest;
}

function stage(destination) {
  writeChangelogJson();
  const files = collectFiles();
  validate(files);
  fs.rmSync(destination, { recursive: true, force: true });
  for (const file of files) {
    const target = path.join(destination, file);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.copyFileSync(path.join(ROOT, file), target);
  }
  return files;
}

async function buildZip() {
  const { ZipArchive } = require('archiver');
  writeChangelogJson();
  const files = collectFiles();
  const manifest = validate(files);
  const dist = path.join(ROOT, 'dist');
  fs.mkdirSync(dist, { recursive: true });
  const { version } = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
  const zipPath = path.join(dist, `lucid-v${version}.zip`);
  await new Promise((resolve, reject) => {
    const output = fs.createWriteStream(zipPath);
    const archive = new ZipArchive({ zlib: { level: 9 } });
    output.on('close', resolve);
    archive.on('error', reject);
    archive.pipe(output);
    // Fixed timestamps keep the archive reproducible between builds.
    files.forEach(file => archive.file(path.join(ROOT, file), { name: file, date: new Date('2026-01-01T00:00:00Z') }));
    archive.finalize();
  });
  const size = fs.statSync(zipPath).size;
  console.log(`Packaged ${files.length} files into ${path.relative(ROOT, zipPath)} (${(size / 1024 / 1024).toFixed(2)} MB)`);
  return zipPath;
}

// Release notes for a version: its own changelog section, or the section of
// the release it leads up to (so v1.0.0-rc.1 uses the 1.0.0 notes).
function releaseNotes(version) {
  const sections = changelogSections(fs.readFileSync(path.join(ROOT, 'CHANGELOG.md'), 'utf8'));
  const base = version.replace(/-.*$/, '');
  const section = sections.find(item => item.version === version) || sections.find(item => item.version === base);
  const install = '\n\n---\n**Install or update:** download `lucid-v' + version + '.zip` below, then follow the [user guide](https://anubhav-kayal.github.io/Lucid/guide#installing-lucid).';
  return (section ? section.body : 'See CHANGELOG.md for details.') + install;
}

module.exports = { collectFiles, validate, stage, buildZip, changelogSections, releaseNotes, RUNTIME };

if (require.main === module) {
  const stageIndex = process.argv.indexOf('--stage');
  const notesIndex = process.argv.indexOf('--notes');
  const run = notesIndex > -1
    ? Promise.resolve(process.stdout.write(`${releaseNotes(process.argv[notesIndex + 1] || require('../package.json').version)}\n`))
    : stageIndex > -1
    ? Promise.resolve(stage(path.resolve(process.argv[stageIndex + 1])))
      .then(files => console.log(`Staged ${files.length} files`))
    : buildZip();
  run.catch(error => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
