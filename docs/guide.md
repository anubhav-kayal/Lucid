---
layout: default
title: User guide
description: How to install, use and update Lucid, the calm reader for Chrome.
---

# User guide

Everything you need to install Lucid, use each feature, and fix common problems.

<nav class="toc" aria-label="Guide contents" markdown="1">
- [Installing Lucid](#installing-lucid)
- [Updating](#updating)
- [Opening the reader](#opening-the-reader)
- [The dock](#the-dock)
- [Simplify and reading levels](#simplify-and-reading-levels)
- [Key points](#key-points)
- [Listen](#listen)
- [Diagrams](#diagrams)
- [Reading settings](#reading-settings)
- [Simplify any selection](#simplify-any-selection)
- [Keyboard shortcuts](#keyboard-shortcuts)
- [On-device AI](#on-device-ai)
- [Cloud AI with your own key](#cloud-ai-with-your-own-key)
- [Privacy](#privacy)
- [Troubleshooting](#troubleshooting)
- [Uninstalling](#uninstalling)
</nav>

## Installing Lucid

Lucid needs **Google Chrome 138 or later** on a computer (Windows, macOS, Linux or ChromeOS). Check your version at `chrome://settings/help`.

### From the Chrome Web Store (recommended)

1. Open Lucid’s Chrome Web Store page from the link you were given.
2. Click **Add to Chrome**, then **Add extension**.
3. The welcome page opens. Follow its four steps.

Chrome Web Store installs update themselves automatically.

### From a GitHub release (before the store listing, or for testers)

1. Go to [Lucid’s releases](https://github.com/anubhav-kayal/Lucid/releases) and download the latest `lucid-vX.Y.Z.zip` under **Assets**.
2. Unzip it. On a Mac, double-click the zip. On Windows, right-click it and choose **Extract All**. Move the unzipped folder somewhere permanent, such as your Documents folder. Chrome loads Lucid from this folder each time it starts, so don’t delete it.
3. In Chrome, go to `chrome://extensions`.
4. Turn on **Developer mode** (top right).
5. Click **Load unpacked** and choose the unzipped folder (the one that contains `manifest.json`).
6. Lucid appears in the list and its welcome page opens.

<p class="note">Chrome may show a “Disable developer mode extensions” reminder when it starts. That’s normal for extensions installed this way. Choose to keep Lucid. The reminder goes away once you install from the Chrome Web Store.</p>

## Updating

**Chrome Web Store installs** update automatically. Nothing to do.

**GitHub installs** don’t update by themselves, but Lucid tells you when a new version is out: the toolbar icon shows an orange **↑** badge, and the popup shows **Lucid X.Y.Z is ready**. To update:

1. Click **Download update** in the popup, or download the new zip from [releases](https://github.com/anubhav-kayal/Lucid/releases).
2. Unzip it and **replace the contents of your existing Lucid folder** with the new files. Keep the same folder location.
3. Go to `chrome://extensions` and click the circular **Reload** arrow on the Lucid card.

Your settings, keys and saved results are kept, because Chrome stores them separately from the folder. To check by hand, open **Settings → About → Check for updates**.

## Opening the reader

1. **Pin Lucid** so it’s always visible: click the puzzle-piece icon at the top right of Chrome, then the pin next to Lucid.
2. Open any article, blog post or documentation page.
3. Click the Lucid icon and choose **Open reader**, or press <kbd>Alt</kbd>+<kbd>Shift</kbd>+<kbd>R</kbd>, or right-click the page and choose **Open in Lucid Reader**.

The popup tells you whether the page looks like an article and how long it takes to read. If a page isn’t an article (a search page or a shop, for example), Lucid says so instead of showing an empty reader.

To leave, press <kbd>Esc</kbd>, click **Exit** or use the shortcut again. The original page comes back exactly as it was. Lucid never changes the page itself.

<img class="screen" src="{{ '/assets/screens/1-reader-light.png' | relative_url }}" alt="The reader with contents on the left, the article in the middle and the dock at the bottom." />

## The dock

All of Lucid’s controls are in the dock at the bottom of the reader. It slides away while you scroll down, and comes back when you scroll up or move the pointer to the bottom of the window.

| Control | What it does |
|---|---|
| **On-device** / **Cloud** | Shows where rewriting happens on this site. Green means on your device. Orange means your cloud provider. |
| **Original / Simpler / More detailed** | The reading level for rewriting. |
| **Simplify** | Rewrites dense paragraphs at the chosen level. |
| **Key points** | Shows or hides a short summary at the top. |
| **Listen** | Reads the article aloud. |
| **Diagrams** | Draws diagrams for steps, comparisons and timelines. |
| **Contents** | Jumps to a section (on narrow windows; wide windows show contents on the left). |
| **Aa** | Reading settings: theme, typeface, size, spacing and more. |
| **Exit** | Returns to the original page. |

## Simplify and reading levels

Choose **Simpler** for short sentences and everyday words, or **More detailed** for brief explanations of difficult ideas. Then click **Simplify**. Paragraphs update one by one, and the status line shows progress.

- Only dense paragraphs are rewritten. Short or already-plain paragraphs, code and lists stay as they are.
- Every rewritten paragraph has a small **Simplified** note with **Show original**, so you can compare.
- Lucid checks each rewrite for names, numbers and dates that went missing. If one might have changed, the note turns orange and lists it. Check those paragraphs against the original.
- Choose **Original** to switch the whole article back.

To rewrite every article automatically, set **Open articles as** in the popup or Settings.

<img class="screen" src="{{ '/assets/screens/2-simplified-sepia.png' | relative_url }}" alt="A simplified paragraph with a Simplified note and a Show original link, in the sepia theme." />

## Key points

Click **Key points** to get 3–6 short points that sum up the article. Lucid marks any detail in the summary that it can’t find in the article. Very long articles are summarised from their first part, and Lucid tells you when that happens.

## Listen

Click **Listen** to hear the article read aloud, starting from where you are. The paragraph being read is highlighted and stays in view. Use the bar above the dock to pause, skip, change speed or stop. Choose a voice under **Aa → Listen voice**. Voices marked **(online)** are provided by your system or Chrome and may send text to that voice provider. Pick a voice without that label to stay fully offline.

## Diagrams

**Diagrams** looks for paragraphs that describe steps, comparisons or a sequence of dates and draws a diagram under each one. Click again to hide them. Diagrams are drawn on your device.

## Reading settings

Open **Aa** in the dock, or **Settings → Reading**, which has a live preview.

- **Theme:** Auto (follows your computer), Light, Sepia or Dark.
- **Typeface:** Serif, Sans, Atkinson Hyperlegible (designed for low vision) or OpenDyslexic.
- **Text size, line spacing and line length.**
- **Focus mode** dims everything except the paragraph you’re reading.
- **Contents sidebar** shows section headings beside long articles.

Settings sync to other computers where you’re signed in to Chrome.

<img class="screen" src="{{ '/assets/screens/3-settings-dark.png' | relative_url }}" alt="The reading settings panel open over an article in the dark theme." />

## Simplify any selection

You don’t need the reader for a single confusing sentence. Select text on any page, right-click and choose **Simplify with Lucid**. A small card shows the text in plain words, with **Copy** and **Close**. Up to 4,000 characters are simplified at a time.

## Keyboard shortcuts

| Keys | Action |
|---|---|
| <kbd>Alt</kbd>+<kbd>Shift</kbd>+<kbd>R</kbd> | Open or close the reader |
| <kbd>Esc</kbd> | Close an open panel, then close the reader |
| <kbd>Tab</kbd> / <kbd>Shift</kbd>+<kbd>Tab</kbd> | Move between controls |

To change the shortcut, go to `chrome://extensions/shortcuts` (or **Settings → Shortcuts → Change shortcut**). If another extension already uses <kbd>Alt</kbd>+<kbd>Shift</kbd>+<kbd>R</kbd>, Chrome leaves Lucid’s shortcut blank until you set one.

## On-device AI

Simplify, Key points and selection simplifying use **Gemini Nano**, the AI model built into Chrome. It runs on your computer, so the text you read isn’t sent anywhere.

Your computer needs:

- Chrome 138 or later on Windows 10 or 11, macOS 13 (Ventura) or later, Linux, or a Chromebook Plus
- At least **22 GB of free space** on the drive with your Chrome profile
- Either a graphics card with **more than 4 GB** of memory, or **16 GB of RAM and 4 CPU cores**
- An unmetered internet connection for the one-time model download

Chrome downloads the model once (a few gigabytes). To start the download, open **Settings → AI & privacy** and click **Download model**, or click **Download & simplify** in the reader. You can keep browsing while it downloads. To see the model’s status, visit `chrome://on-device-internals`.

If your computer doesn’t meet these requirements, the reader, Listen, diagrams and reading settings still work, and you can use cloud AI instead.

## Cloud AI with your own key

Cloud AI is optional. It’s useful when on-device AI isn’t available or you want faster rewrites. You pay your provider directly for what you use.

1. Get an API key from one of these providers:
   - **Anthropic (Claude):** [console.anthropic.com](https://console.anthropic.com/) → API keys
   - **OpenAI:** [platform.openai.com](https://platform.openai.com/api-keys) → API keys
   - **Google Gemini:** [aistudio.google.com](https://aistudio.google.com/apikey) → Get API key
2. Open **Settings → AI & privacy** and turn on **Use cloud AI on chosen sites**. Chrome asks permission for Lucid to contact that provider. Click **Allow**.
3. Choose the provider and paste your key.
4. Under **Sites that may use cloud AI**, list the sites, one per line, for example `wikipedia.org`. A site also covers its subdomains.
5. Optionally, change **Model**. Leave it blank to use the default shown.

On those sites the dock shows an orange **Cloud** label, and text you simplify, summarise or select is sent to your provider. Everywhere else Lucid stays on-device.

Banking, health, email, finance, medical, `.gov` and `.mil` sites are **blocked from cloud AI** unless you also turn on **Allow sensitive sites** and list them.

## Privacy

- Pages you open, rewrites, key points and your settings **stay on your device**.
- Lucid has **no account, no analytics, no ads and no server**.
- Text leaves your device only if you turn on cloud AI for a site, and then only to the provider you chose.
- GitHub installs check `api.github.com` once a day for new versions. This sends no personal data.

Full details are in the [privacy policy]({{ '/privacy' | relative_url }}).

## Troubleshooting

**The Lucid icon does nothing, or the popup says Lucid can’t open this page.**
Chrome doesn’t allow extensions on its own pages (`chrome://…`), the Chrome Web Store or the new-tab page. Open a normal website.

**The shortcut doesn’t work.**
Another extension may be using <kbd>Alt</kbd>+<kbd>Shift</kbd>+<kbd>R</kbd>. Set a different shortcut at `chrome://extensions/shortcuts`.

**“This page isn’t an article.”**
Lucid looks for a main block of text. Search results, shops, dashboards and very short pages don’t have one. For a short passage, select it and use **Simplify with Lucid** from the right-click menu.

**Simplify says on-device AI isn’t available.**
Check the requirements under [On-device AI](#on-device-ai), make sure Chrome is up to date, and look at `chrome://on-device-internals`. You can use [cloud AI](#cloud-ai-with-your-own-key) instead.

**The model download seems stuck.**
It can take a while on slower connections and pauses on metered networks. Keep Chrome open on Wi-Fi. Progress is shown in **Settings → AI & privacy**.

**A rewrite is flagged “may have changed”.**
The rewrite dropped or changed a name, number or date. Click **Show original** to compare. For important facts, always rely on the original.

**Cloud AI says the key was rejected or the model isn’t recognised.**
Check the key in **Settings → AI & privacy**, make sure your provider account has billing set up, and clear the **Model** field to use the default.

**Something else isn’t right.**
[Report a problem](https://github.com/anubhav-kayal/Lucid/issues/new/choose). Include your Chrome version, Lucid’s version (Settings → About) and the page address, if you’re comfortable sharing it.

## Uninstalling

Right-click the Lucid icon and choose **Remove from Chrome**, or click **Remove** on `chrome://extensions`. This deletes Lucid’s settings, keys and saved results from this computer.
