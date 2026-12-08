// Renders the extension icon PNGs from the SVG sources.
// Small sizes use a simplified mark so the lens stays legible at 16px.
const fs = require('fs');
const path = require('path');
const { Resvg } = require('@resvg/resvg-js');

const root = path.join(__dirname, '..');
const outputs = [
  ['icons/lucid-small.svg', 16],
  ['icons/lucid-small.svg', 32],
  ['icons/lucid.svg', 48],
  ['icons/lucid.svg', 128],
];

for (const [source, size] of outputs) {
  const svg = fs.readFileSync(path.join(root, source), 'utf8');
  const png = new Resvg(svg, { fitTo: { mode: 'width', value: size } }).render().asPng();
  fs.writeFileSync(path.join(root, 'icons', `icon-${size}.png`), png);
  console.log(`icons/icon-${size}.png`);
}
