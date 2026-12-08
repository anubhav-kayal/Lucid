# Lucid: handoff

Current state of the project, for whoever picks it up next.

## Status (December 2026)

Lucid 1.0.0 is feature-complete on `feat/v1.0` and ready for a release candidate.

| Area | State |
|---|---|
| Reader, reading settings, contents, focus mode, progress | Done, with unit and browser tests |
| Simplify (on-device and cloud), Show original, entity checks | Done |
| Key points (Summarizer), Listen, diagrams, right-click selection | Done |
| Popup, settings, welcome page, icons, fonts, themes | Done, reviewed in screenshots |
| Packaging, CI, release workflow, update notifier | Done. The release workflow hasn't run on GitHub yet |
| User guide and privacy policy (`docs/`) | Written. GitHub Pages isn't turned on yet |
| Store listing, justifications, graphics (`store/`) | Ready to paste |
| Manual checklist on 30 real pages and real Gemini Nano | **Not done.** Needs a machine that meets the on-device AI requirements |

## Next steps

1. Merge `feat/v1.0` into `main`, then turn on GitHub Pages (`main` / `docs`).
2. Tag a release candidate with `npm version 1.0.0-rc.1 && git push --follow-tags`, then share the release zip and the guide with testers.
3. Work through [RELEASE_CHECKLIST.md](RELEASE_CHECKLIST.md), fix what comes up, then release with `npm version 1.0.0 && git push --follow-tags`.
4. Submit to the Chrome Web Store as Unlisted, following [RELEASING.md](RELEASING.md).

## Known limits

- On-device AI is English-only (requests declare `en`) and needs supported hardware. See the guide.
- Very long articles are summarised from their first 12,000 characters.
- Listen depends on the voices installed on the system. Voices marked "(online)" may send text to their provider.
- Dynamic pages are read once, when the reader opens. Later page changes aren't picked up.

## Where things are

See the layout table in [README.md](README.md) and the design notes in [ARCHITECTURE.md](ARCHITECTURE.md).
