const fs = require('fs');
const path = require('path');

const src = path.join(__dirname, '..', 'node_modules', '@mozilla', 'readability', 'Readability.js');
const dest = path.join(__dirname, '..', 'lib', 'readability.js');
const mermaidSrc = path.join(__dirname, '..', 'node_modules', 'mermaid', 'dist', 'mermaid.min.js');
const mermaidDest = path.join(__dirname, '..', 'lib', 'mermaid.min.js');

let code = fs.readFileSync(src, 'utf8');

code = code.replace(
  'if (typeof module === "object") {\n  /* eslint-disable-next-line no-redeclare */\n  /* global module */\n  module.exports = Readability;\n}',
  'if (typeof self !== "undefined") {\n  self.Readability = Readability;\n}\n\nif (typeof module === "object") {\n  module.exports = Readability;\n}'
);

fs.writeFileSync(dest, code);
console.log('Built lib/readability.js from @mozilla/readability');
fs.copyFileSync(mermaidSrc, mermaidDest);
console.log('Bundled lib/mermaid.min.js from mermaid');

// Bundled fonts (SIL Open Font License). Chrome Web Store policy forbids
// remotely hosted code and Lucid makes no font requests, so ship the files.
const fontsDir = path.join(__dirname, '..', 'fonts');
fs.mkdirSync(fontsDir, { recursive: true });
const fonts = [
  ['atkinson-hyperlegible', ['latin-400-normal', 'latin-700-normal', 'latin-400-italic', 'latin-700-italic']],
  ['opendyslexic', ['latin-400-normal', 'latin-700-normal']],
];
for (const [family, variants] of fonts) {
  const packageDir = path.join(__dirname, '..', 'node_modules', '@fontsource', family);
  for (const variant of variants) {
    const file = `${family}-${variant}.woff2`;
    fs.copyFileSync(path.join(packageDir, 'files', file), path.join(fontsDir, file));
  }
  const license = ['LICENSE', 'LICENSE.md', 'OFL.txt'].map(name => path.join(packageDir, name)).find(fs.existsSync);
  if (license) fs.copyFileSync(license, path.join(fontsDir, `${family}-LICENSE.txt`));
}
console.log('Bundled fonts into fonts/');
