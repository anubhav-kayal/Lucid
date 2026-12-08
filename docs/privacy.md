---
layout: default
title: Privacy policy
description: What Lucid does with your data. In short, it stays on your device.
---

# Privacy policy

_Last updated: December 8, 2026. Applies to Lucid 1.0 and later._

Lucid is a Chrome extension that shows web articles in a clean reader and can rewrite, summarise and read them aloud. This policy explains what data Lucid handles, where it goes, and the choices you have.

**In short:** Lucid works on your device. It has no account, no analytics, no advertising and no server of its own. Text leaves your device only if you switch on cloud AI for a site, and then only to the AI provider you chose, using your own key.

## What Lucid reads

Lucid reads the content of a web page **only when you ask it to**: when you open the reader, press the keyboard shortcut, use the right-click menu, or open Lucid’s popup on that page. It doesn’t run on pages you haven’t opened it on, and it doesn’t read your browsing history.

## What stays on your device

| Data | Where it’s kept | Why |
|---|---|---|
| Article text you open in the reader | Only in the open tab, while the reader is open | To display it |
| Rewritten paragraphs, key points and diagrams | Chrome’s local extension storage (up to 10 MB) | So pages you’ve read open instantly |
| Reading settings (theme, typeface, sizes, voice) | Chrome sync storage | So your settings follow you to other computers signed in to the same Chrome profile |
| Cloud provider, API key, model and allowed sites | Chrome’s local extension storage on this device only | To call the provider you chose |

On-device rewriting and summaries use Gemini Nano, the model built into Chrome. That processing happens on your computer. You can clear saved results at any time in **Settings → Data**. Removing Lucid deletes everything it stored.

## What can leave your device

**Cloud AI (off by default).** If you turn on cloud AI and list a site, the text you choose to simplify or summarise on that site (or text you select and simplify there) is sent directly from your browser to the provider you picked: Anthropic, OpenAI or Google. It is sent with your API key. Lucid doesn’t see, store or relay this traffic. The provider’s own privacy policy and terms apply:
[Anthropic](https://www.anthropic.com/legal/privacy),
[OpenAI](https://openai.com/policies/privacy-policy),
[Google](https://policies.google.com/privacy).
Banking, health, email, finance, medical, government and military sites are blocked from cloud AI unless you explicitly allow them.

**Voices for Listen.** Listen uses the speech voices provided by your operating system and Chrome. Voices labelled **(online)** in Lucid’s voice list are network voices run by that voice provider and may send the text being read to it. Voices without that label work offline.

**Update checks (GitHub installs only).** Copies of Lucid installed from a GitHub release zip check `api.github.com` about once a day for a newer version. The request contains no personal data or page content. GitHub receives your IP address as part of any web request. Copies installed from the Chrome Web Store don’t make this request; Chrome updates them.

Lucid makes no other network requests. Fonts, the reader and the diagram engine are all bundled with the extension.

## What Lucid doesn’t do

- No analytics, telemetry, crash reporting or tracking.
- No sale, sharing or transfer of your data to anyone.
- No advertising or ad targeting.
- No use of your data for anything other than the reading features you use.
- No remote code: all of Lucid’s code ships inside the extension package.

Lucid’s use of information follows the [Chrome Web Store User Data Policy](https://developer.chrome.com/docs/webstore/program-policies/user-data-faq), including the Limited Use requirements.

## Permissions

| Permission | Why Lucid needs it |
|---|---|
| `activeTab`, `scripting` | To open the reader on the page you’re on, only when you ask. |
| `storage` | To save your settings and saved results. |
| `offscreen` | To run on-device AI and draw diagrams in a hidden extension page. |
| `contextMenus` | For the right-click **Simplify with Lucid** and **Open in Lucid Reader** items. |
| `alarms` | For the once-a-day update check on GitHub installs. |
| Optional access to the AI provider’s domain | Requested only when you turn on cloud AI, so Lucid can contact that provider. |

## Children

Lucid isn’t directed at children under 13 and doesn’t knowingly collect information from anyone.

## Changes

If this policy changes, the new version will be posted on this page with a new date, and significant changes will be noted in the release notes.

## Contact

Questions or concerns: [open an issue on GitHub](https://github.com/anubhav-kayal/Lucid/issues/new/choose).
