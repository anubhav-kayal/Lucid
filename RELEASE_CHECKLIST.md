# Lucid release checklist

Run this before tagging a stable version. Record failures as issues.

## Automated (CI runs these on every push)

- [ ] `npm test` passes
- [ ] `npm run test:browser` passes
- [ ] `npm run package` succeeds and `unzip -l dist/lucid-v*.zip` lists only runtime files
- [ ] `CHANGELOG.md` has a section for this version

## Install

- [ ] Unzip the release zip into a new folder and load it with **Load unpacked**: no errors on `chrome://extensions`
- [ ] The install prompt lists no "read and change all your data on all websites"
- [ ] The welcome page opens on first install
- [ ] Updating over an older version keeps settings and shows the **NEW** badge and What's new

## Reader (on at least 30 pages: news, blogs, Wikipedia, docs, long-form, plus 5 non-articles)

- [ ] Opens from the popup, <kbd>Alt</kbd>+<kbd>Shift</kbd>+<kbd>R</kbd> and the right-click menu
- [ ] Title, byline, reading time and contents are right; images and code blocks render
- [ ] Non-article pages show "This page isn't an article"
- [ ] Exit, <kbd>Esc</kbd> and the shortcut restore the original page exactly
- [ ] Themes, typefaces, size, spacing, line length, focus mode and contents toggle apply live and persist
- [ ] Toolbar badge shows **ON** while the reader is open

## AI

- [ ] On-device unavailable: the dock explains it and links to settings; reader, Listen and diagrams still work
- [ ] Downloadable: the download shows progress, then simplifies
- [ ] Available: Simpler, More detailed and Original; Show original; flagged paragraphs show a note
- [ ] Key points appear and toggle; long articles say they were summarised from the first part
- [ ] Right-click **Simplify with Lucid** on a selection: card, Copy, Close, <kbd>Esc</kbd>
- [ ] Cloud: turning it on asks for permission; only allowlisted sites use it; the dock and popup show **Cloud**
- [ ] Banking, health, mail, finance, medical, `.gov` and `.mil` stay blocked without the override
- [ ] A wrong cloud key gives a clear error

## Listen and diagrams

- [ ] Listen plays, pauses, skips, changes speed, follows the paragraph, stops on exit
- [ ] Diagrams appear for a process, a comparison and a timeline, and hide again

## Accessibility

- [ ] Keyboard only: every control is reachable, focus is visible, focus stays inside the reader
- [ ] VoiceOver or NVDA reads the dock buttons, panels and status updates
- [ ] Reduced motion setting removes animations
- [ ] Text at 200% zoom still fits

## Updates (GitHub installs)

- [ ] With the manifest temporarily set to an older version, the **↑** badge and popup banner appear
- [ ] **Check for updates** in Settings → About reports correctly

## Publish

- [ ] Guide and privacy pages are live on GitHub Pages
- [ ] Store listing, screenshots and privacy answers match this version (`store/`)
