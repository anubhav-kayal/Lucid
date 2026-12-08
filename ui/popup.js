// Lucid popup: page status, open/close the reader, quick preferences,
// update and what's-new notices.
document.addEventListener('DOMContentLoaded', async () => {
  const { LucidPage: page, LucidPrefs: prefsApi } = self;
  const $ = id => document.getElementById(id);
  const toggleButton = $('toggle-reader');
  const toggleLabel = $('toggle-label');

  page.renderMarks();
  const prefs = await page.initTheme();
  let tab = null;

  page.bindRadioGroup($('level'), prefs.defaultLevel, value => prefsApi.save({ defaultLevel: value }));
  page.bindRadioGroup($('theme'), prefs.theme, value => prefsApi.save({ theme: value }));

  const shortcut = await page.shortcut();
  if (shortcut) {
    $('shortcut').textContent = shortcut;
    $('shortcut').hidden = false;
  }

  $('open-options').addEventListener('click', () => chrome.runtime.openOptionsPage());
  $('open-guide').addEventListener('click', () => page.openTab(page.GUIDE_URL));

  // ?tabId= lets the screenshot script render the popup for a specific tab.
  const requestedTab = Number(new URLSearchParams(location.search).get('tabId'));
  tab = requestedTab ? await chrome.tabs.get(requestedTab).catch(() => null)
    : (await chrome.tabs.query({ active: true, currentWindow: true }))[0];
  await Promise.all([showPrivacy(), showPageInfo(), showNotices()]);

  toggleButton.addEventListener('click', async () => {
    if (!tab) return;
    toggleButton.disabled = true;
    const response = await chrome.runtime.sendMessage({ type: 'TOGGLE_READER_IN_TAB', tabId: tab.id });
    if (response?.success === false) {
      setPageState(response.error, 'is-muted');
      toggleButton.disabled = false;
      return;
    }
    window.close();
  });

  async function showPrivacy() {
    const chip = $('privacy');
    try {
      const config = await chrome.runtime.sendMessage({ type: 'GET_PROCESSING_CONFIG', url: tab?.url });
      if (config?.mode === 'cloud') {
        chip.className = 'privacy is-cloud';
        chip.textContent = `Cloud: ${config.providerLabel || config.provider}`;
        chip.title = 'Text you simplify on this site is sent to your cloud provider.';
      } else if (config?.mode === 'blocked') {
        chip.className = 'privacy is-blocked';
        chip.textContent = 'Cloud blocked';
        chip.title = config.reason;
      } else {
        chip.title = 'Text stays on this device.';
      }
    } catch {
      // Keep the on-device default.
    }
  }

  async function showPageInfo() {
    const url = safeUrl(tab?.url);
    $('page-site').textContent = url?.hostname.replace(/^www\./, '') || 'This page';
    if (!tab || !url || !/^https?:$/.test(url.protocol)) {
      $('page-title').textContent = tab?.title || 'Browser page';
      setPageState('Lucid works on web pages. Open an article to read it here.', 'is-muted');
      return;
    }
    $('page-title').textContent = tab.title || url.hostname;
    const info = await chrome.runtime.sendMessage({ type: 'GET_PAGE_INFO', tabId: tab.id }).catch(() => null);
    if (!info || info.success === false) {
      setPageState(info?.error || 'Lucid can’t open this page.', 'is-muted');
      return;
    }
    if (info.title) $('page-title').textContent = info.title;
    toggleButton.disabled = false;
    if (info.active) {
      toggleLabel.textContent = 'Close reader';
      setPageState('The reader is open on this page.', 'is-ready');
    } else if (info.readable) {
      setPageState(`Ready to read: about ${info.minutes} minute${info.minutes === 1 ? '' : 's'}.`, 'is-ready');
    } else {
      setPageState('This page doesn’t look like an article. You can still try the reader.', 'is-muted');
    }
  }

  async function showNotices() {
    const stored = await chrome.storage.local.get(['updateInfo', 'whatsNew']);
    const update = stored.updateInfo;
    if (update?.available && !page.isStoreInstall()) {
      $('update-banner').hidden = false;
      $('update-title').textContent = `Lucid ${update.latest} is ready.`;
      $('update-text').textContent = `You have ${page.version()}.`;
      $('update-download').addEventListener('click', () => page.openTab(update.zipUrl || update.url));
      $('update-howto').addEventListener('click', () => page.openTab(`${page.GUIDE_URL}#updating`));
    }
    if (stored.whatsNew) {
      const notes = await fetch(chrome.runtime.getURL('ui/changelog.json')).then(response => response.json()).catch(() => []);
      const section = notes.find(entry => entry.version === stored.whatsNew) || notes[0];
      if (!section) return;
      $('whats-new').hidden = false;
      $('whats-new-title').textContent = `What’s new in ${section.version}`;
      const items = section.body.split('\n').filter(line => /^- /.test(line)).slice(0, 3)
        .map(line => line.replace(/^- /, '').replace(/\*\*/g, ''));
      $('whats-new-list').replaceChildren(...items.map(text => {
        const li = document.createElement('li');
        li.textContent = text.length > 110 ? `${text.slice(0, 107)}…` : text;
        return li;
      }));
      const dismiss = async () => {
        await chrome.storage.local.remove('whatsNew');
        chrome.runtime.sendMessage({ type: 'REFRESH_BADGE' });
        $('whats-new').hidden = true;
      };
      $('whats-new-dismiss').addEventListener('click', dismiss);
      $('whats-new-more').addEventListener('click', () => { dismiss(); chrome.runtime.openOptionsPage(); });
    }
  }

  function setPageState(text, tone = '') {
    const node = $('page-state');
    node.textContent = text;
    node.className = `page-state ${tone}`;
  }

  function safeUrl(value) {
    try { return new URL(value); } catch { return null; }
  }
});
