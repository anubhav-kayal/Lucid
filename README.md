# Lucid

**A calm reader for Chrome that rewrites dense pages in plain words, privately.**

Lucid turns cluttered web pages into a clean reader. It can simplify hard paragraphs, sum up the key points and read articles aloud, using Gemini Nano, the AI model built into Chrome, so text stays on your device.

![Lucid reader with key points](docs/assets/screens/1-reader-light.png)

- **For readers:** see the [user guide](https://anubhav-kayal.github.io/Lucid/guide) and [privacy policy](https://anubhav-kayal.github.io/Lucid/privacy).
- **Download:** [latest release](https://github.com/anubhav-kayal/Lucid/releases/latest). See [installing](https://anubhav-kayal.github.io/Lucid/guide#installing-lucid).

## Features

- Reader view with contents, progress, reading time and focus mode
- Simplify or explain dense paragraphs, with Show original and checks for changed names and numbers
- Key points summary, Listen (text to speech), diagrams
- Light, sepia and dark themes; Atkinson Hyperlegible and OpenDyslexic typefaces
- Right-click **Simplify with Lucid** on any selection; <kbd>Alt</kbd>+<kbd>Shift</kbd>+<kbd>R</kbd> shortcut
- Optional bring-your-own-key cloud AI (Anthropic, OpenAI, Google) on sites you choose

## Development

Requires Node 20+ and Chrome 138+.

```bash
npm install          # also builds lib/readability.js and lib/mermaid.min.js
npm run build        # rebuild bundles, fonts and icons
```

Load it: `chrome://extensions` → **Developer mode** → **Load unpacked** → select this folder. After changing code, click the reload arrow on Lucid's card and refresh the page you're testing.

| Command | What it does |
|---|---|
| `npm test` | Unit, orchestration, extraction and reader integration tests |
| `npm run test:browser` | Loads the extension in real Chromium (Playwright) and drives the reader. `HEADED=1` to watch |
| `npm run package` | Validates the manifest and builds `dist/lucid-vX.Y.Z.zip` |
| `npm run release:check` | Tests + package |
| `npm run screenshots` | Regenerates store and guide screenshots in `store/screenshots/` |

Releasing and publishing to the Chrome Web Store are covered in [RELEASING.md](RELEASING.md).

## Project layout

| Path | Contents |
|---|---|
| `manifest.json` | MV3 manifest. No host permissions; scripts are injected on demand via `activeTab` |
| `background.js` | Service worker: injection, jobs, cache, cloud providers, menus, shortcut, update checker |
| `offscreen.js` | On-device AI (Prompt, Summarizer, Rewriter APIs) and Mermaid rendering |
| `content/` | Reader modules sharing the `self.Lucid` namespace; order in `lib/content-files.js` |
| `lib/` | Preferences, semver, entity checks, diagram detection, bundled Readability and Mermaid |
| `ui/` | Popup, settings, welcome page |
| `styles/` | Design tokens and reader styles |
| `docs/` | GitHub Pages site: landing page, user guide, privacy policy |
| `store/` | Chrome Web Store listing text, permission justifications, graphics |
| `tests/` | Node + jsdom suites and the Playwright browser smoke test |

Design notes are in [ARCHITECTURE.md](ARCHITECTURE.md).

## Privacy

On-device by default. No account, analytics or server. Text goes to a cloud provider only if you turn cloud AI on, add your own key and list the site. Sensitive sites are blocked unless you explicitly allow them. Details: [privacy policy](https://anubhav-kayal.github.io/Lucid/privacy).

## License

[MIT](LICENSE). Bundled fonts are under the SIL Open Font License.
