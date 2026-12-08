# Privacy practices: permission justifications

Paste each justification into Developer Dashboard → **Privacy practices**.

## Single purpose
```
Lucid helps people read web pages: it shows the current article in a clean, distraction-free reader and, at the user's request, simplifies, summarises, or reads that text aloud.
```

## Permission justifications

**activeTab**
```
Lucid reads the current page only after the user clicks the toolbar button, uses the keyboard shortcut, or chooses a Lucid item from the right-click menu. activeTab grants access to that single tab for that action, so Lucid needs no access to all websites.
```

**scripting**
```
Used with activeTab to inject Lucid's reader scripts into the tab the user invoked Lucid on. Lucid does not inject anything into pages the user has not opened it on.
```

**storage**
```
Saves the user's reading settings (theme, typeface, sizes), optional cloud-provider settings, and a bounded local cache of rewritten paragraphs and summaries so previously read pages load instantly.
```

**offscreen**
```
Runs Chrome's built-in on-device language model (Gemini Nano) and the bundled Mermaid diagram renderer in an offscreen document, because these need a DOM and cannot run in the service worker.
```

**contextMenus**
```
Adds two right-click items: "Simplify with Lucid" for selected text, and "Open in Lucid Reader" for the page.
```

**alarms**
```
Schedules a once-a-day check for new versions, used only by copies installed from Lucid's GitHub releases. Copies installed from the Chrome Web Store skip this check.
```

**Optional host permissions** (`https://api.anthropic.com/*`, `https://api.openai.com/*`, `https://generativelanguage.googleapis.com/*`)
```
Requested only if the user turns on optional cloud AI and chooses that provider in Settings. Lucid then sends text the user chose to simplify on sites they listed directly to that provider, with the user's own API key. Without this opt-in, no text leaves the device.
```

## Remote code
**No, I am not using remote code.** All JavaScript, including Readability and Mermaid, is bundled in the package. Cloud AI providers return plain text only, which is displayed as text.
