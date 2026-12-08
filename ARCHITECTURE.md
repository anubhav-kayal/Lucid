# Lucid Architecture

## Purpose

Lucid has two independent processing paths that converge in the reader view:

1. **Structural simplification** extracts the main article locally with Mozilla Readability and presents it in a clean single-column layout.
2. **Content simplification** optionally rewrites eligible paragraphs with Chrome's built-in on-device model or an explicitly configured cloud provider.

The structural path never depends on a language model.

## Runtime flow

```
Toolbar popup · Alt+Shift+R · right-click menu       (each grants activeTab)
   │
   ▼
background.js  ── ensureInjected(tab) ──►  content/* (classic scripts, self.Lucid)
   │                                        core → reader → simplify → diagrams
   │                                        → listen → selection → main
   │                                          │
   │                                          ├─ clone DOM + Readability.parse()
   │                                          │     └─ length ≥ 200 → reader, else empty state
   │                                          └─ Simplify / Key points / selection
   │                                                │
   ◄────────────────────────────────────────────────┘ messages
   ├─ resolve on-device or cloud for this hostname (cloud also needs the
   │  optional host permission, a key, and an allowlisted, non-sensitive site)
   ├─ read the URL + content-hash cache
   ├─ offscreen.js (LanguageModel / Summarizer / Rewriter, Mermaid)  or  fetch() to the provider
   ├─ stream one paragraph at a time back to the tab, writing each to cache
   └─ menus, shortcut, badges, daily update check (GitHub installs only)
```

There are no static content scripts and no host permissions. Scripts are injected only into the tab the user invokes Lucid on. `lib/content-files.js` is the single source of truth for the injection order. `ensureInjected` first probes `self.Lucid.ready`, so a second invocation doesn't inject twice.

The offscreen document owns the heavyweight model session because Manifest V3 service workers can be suspended. The service worker owns job state, cache policy, cancellation (`AbortController` per job, including cloud `fetch`), and tab routing.

## Reader view

- The page is cloned before parsing, so the source page is never modified.
- The reader is a closed Shadow DOM over the page. The body is hidden and restored exactly on exit.
- Article HTML from Readability is sanitized again (`L.sanitizeHtml`): script-capable tags, `on*` handlers, `style`, `srcdoc` and `javascript:` URLs are removed.
- Shadow roots ignore `@font-face`, so the bundled font faces are added once to the page `<head>` (`#lucid-font-faces`) using `chrome.runtime.getURL`.
- Reading preferences live in `chrome.storage.sync` (`readerPrefs`, normalized by `lib/preferences.js`) and apply live through CSS custom properties and `data-theme` / `data-font`.
- Escape closes an open panel first, then exits. Tab focus is contained within the reader.
- Short or simple paragraphs are left unchanged. Longer, linguistically complex paragraphs are sent to the model.

## Summaries, Listen and selection

- **Key points** use the Summarizer API (`key-points`, markdown, medium) in the offscreen document, falling back to a Prompt API prompt or the cloud provider. Results are cached per URL and content hash, then checked with `checkGrounding` for names and numbers not found in the source.
- **Listen** uses `speechSynthesis` in the page, split into ≤ 240-character sentence chunks, with a token that ignores callbacks from cancelled utterances.
- **Simplify with Lucid** (context menu) opens a small closed-shadow popover near the selection. Input is capped at 4,000 characters.

## Updates

Store installs have `update_url` in the manifest, and Chrome updates them. GitHub installs check the releases API once a day (`chrome.alarms`). They offer pre-releases only to installs that are themselves pre-releases, and compare versions using `version_name`. A newer release sets an amber `↑` badge and a popup banner. After an update, `whatsNew` triggers a `NEW` badge and release notes from `ui/changelog.json`.

## AI adapter

`offscreen.js` feature-detects both current and transitional Chrome surfaces:

- `LanguageModel` / `self.ai.languageModel`
- `Rewriter` / `self.ai.rewriter`

Sessions are created with `initialPrompts: [{ role: 'system', … }]`, with `systemPrompt` as a fallback for older builds. It calls `availability()` and exposes `available`, `downloadable`, `downloading`, and `unavailable` states. Session creation passes a download monitor so progress can be routed back to the reader view.

The Prompt API path uses reading-level instructions and a two-paragraph context window. The Rewriter path maps simpler/detailed levels to its available tone controls. Original never calls a model: the reader restores the retained source paragraph.

The current implementation targets English text because the availability request declares English input/output.

## Streaming and cancellation

Simplification is paragraph-granular rather than token-granular:

1. The reader marks eligible paragraphs as loading.
2. The service worker processes one paragraph.
3. It writes the result to cache.
4. It immediately sends that result to the tab.
5. The reader verifies and renders it.
6. The process repeats until complete.

Each job has a cancellation flag. Exiting the reader sends a cancellation message, stops future work, and destroys the offscreen session.

## Entity preservation

Every model result is checked in the content script against its original paragraph.

The guardrail normalizes number formatting and checks:

- Numbers.
- Calendar dates.
- Strong proper-noun signals such as multi-word names, institutions, and honorific names.

Every rewritten paragraph gets a **Simplified** note with **Show original**. If a check fails, the note turns orange and lists what may have changed. Lucid never silently treats an unverified rewrite as trustworthy.

## Storage

The background service worker stores:

```
simplificationCache[URL + "|" + SHA-256(text) + "|" + processing mode + "|" + reading level] = {
  chunks: { paragraphIndex: simplifiedText },
  updatedAt: timestamp
}
```

The cache is bounded to 100 entries and approximately 5 MB. Entries are sorted by recency and older/larger entries are dropped when limits are exceeded.

API keys and user settings use `chrome.storage.local`; keys are never returned to the content script or logged.

## Privacy and security

- Structural extraction is local.
- On-device rewriting is local to Chrome's model runtime.
- Cloud calls require all of: cloud mode, the provider's optional host permission, a configured key, and an allowlisted hostname.
- The dock and popup show an orange **Cloud** indicator whenever content can leave the device.
- Hosts containing bank, health, mail, finance, or medical, plus `.gov` and `.mil`, are blocked unless listed in a separately confirmed sensitive-domain override.
- Model output is inserted as text, not executable HTML.
- Extracted article HTML is sanitized again before display, and Mermaid SVG is parsed and stripped of scripts and `foreignObject`.
- The entity guardrail visibly flags possible information loss.

## Testing boundaries

Automated tests cover the core runtime contracts with mocked Chrome APIs and jsdom. `tests/browser/smoke.js` loads the real extension into Chromium with Playwright: a staged copy gets test-only host access to the local fixture server, because automation can't click the toolbar to grant `activeTab`. Live Gemini Nano behavior still depends on the installed Chrome version, model rollout, OS, hardware, storage, and user activation. Manual testing in Chrome remains required before treating the feature as production-ready.
