# Chrome Web Store listing

Copy these into the Chrome Web Store Developer Dashboard → your item → **Store listing**.

## Name
Lucid — Calm Reader & Simplifier
_(From manifest.json. The dashboard shows it automatically.)_

## Summary (≤ 132 characters, from manifest `description`)
Turn cluttered pages into a calm reader. Simplify dense text, get key points and listen aloud, with private on-device AI.

## Category
Productivity → **Tools** (alternative: **Accessibility** if offered for your account)

## Language
English

## Description
```
Lucid turns cluttered web pages into a calm, readable space, then helps you understand them.

CLEAN READER
• Removes ads, menus, pop-ups and sidebars, leaving just the article
• Contents list, reading progress and reading-time estimate
• Light, sepia and dark themes
• Four typefaces, including Atkinson Hyperlegible and OpenDyslexic
• Adjustable text size, line spacing and line length
• Focus mode dims everything except the paragraph you're reading

UNDERSTAND MORE, FASTER
• Simplify: rewrites dense paragraphs in plain language, or adds explanation
• Show original on every rewritten paragraph
• Lucid checks every rewrite for names, numbers and dates that changed, and tells you
• Key points: a short summary at the top of the article
• Listen: reads the article aloud and highlights the current paragraph
• Diagrams for steps, comparisons and timelines
• Right-click any selected text → "Simplify with Lucid"

PRIVATE BY DESIGN
• Uses Gemini Nano, the AI built into Chrome, so text stays on your device
• No account, no analytics, no ads, no Lucid servers
• Runs only on pages where you open it
• Optional: use your own Anthropic, OpenAI or Google Gemini key on sites you choose. Sensitive sites (banking, health, email, government) are blocked by default.

GET STARTED
Pin Lucid, open any article and press Alt+Shift+R.

On-device AI needs Chrome 138+ on Windows, macOS, Linux or Chromebook Plus with enough memory and disk space. The reader, Listen, diagrams and settings work on any computer.

User guide: https://anubhav-kayal.github.io/Lucid/guide
Privacy policy: https://anubhav-kayal.github.io/Lucid/privacy
Source code: https://github.com/anubhav-kayal/Lucid
```

## Graphics
| Asset | Size | File |
|---|---|---|
| Store icon | 128×128 | `icons/icon-128.png` |
| Screenshots (up to 5) | 1280×800 | `store/screenshots/1-reader-light.png` … `5-welcome.png` |
| Small promo tile | 440×280 | `store/promo/small-tile.png` |
| Marquee promo tile (optional) | 1400×560 | `store/promo/marquee.png` |

Regenerate screenshots with `npm run screenshots`, and the promo tiles with `node store/render-promo.js`.

## Additional fields
- **Official URL:** none (or your verified site)
- **Homepage URL:** https://anubhav-kayal.github.io/Lucid/
- **Support URL:** https://github.com/anubhav-kayal/Lucid/issues
- **Mature content:** No
