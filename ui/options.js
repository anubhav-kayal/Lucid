// Lucid settings page. Everything saves as soon as it changes.
document.addEventListener('DOMContentLoaded', async () => {
  const { LucidPage: page, LucidPrefs: prefsApi } = self;
  const $ = id => document.getElementById(id);
  const PROVIDERS = {
    anthropic: { model: 'claude-haiku-5-5', origin: 'https://api.anthropic.com/*', keyHint: 'sk-ant-…' },
    openai: { model: 'gpt-4.1-mini', origin: 'https://api.openai.com/*', keyHint: 'sk-…' },
    gemini: { model: 'gemini-2.5-flash', origin: 'https://generativelanguage.googleapis.com/*', keyHint: 'AIza…' },
  };
  const FONT_STACKS = {
    serif: "Charter, 'Iowan Old Style', Cambria, Georgia, serif",
    sans: "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif",
    hyperlegible: "'Atkinson Hyperlegible', system-ui, sans-serif",
    dyslexic: "'OpenDyslexic', sans-serif",
  };

  page.renderMarks();
  let prefs = await page.initTheme();

  // ------------------------------------------------------------- reading
  const syncTheme = page.bindRadioGroup($('theme'), prefs.theme, value => savePrefs({ theme: value }));
  const syncFont = page.bindRadioGroup($('font'), prefs.font, value => savePrefs({ font: value }));
  const syncLevel = page.bindRadioGroup($('defaultLevel'), prefs.defaultLevel, value => savePrefs({ defaultLevel: value }));
  ['size', 'lineHeight', 'width'].forEach(key => {
    $(key).addEventListener('input', () => savePrefs({ [key]: Number($(key).value) }, false));
    $(key).addEventListener('change', () => page.toast('Saved'));
  });
  ['focusMode', 'showToc'].forEach(key => $(key).addEventListener('change', () => savePrefs({ [key]: $(key).checked })));
  $('reset-reading').addEventListener('click', async () => {
    prefs = await prefsApi.reset();
    renderPrefs();
    page.toast('Reading settings reset');
  });
  prefsApi.onChange(next => { prefs = next; renderPrefs(); });
  renderPrefs();

  let saveTimer = null;
  function savePrefs(patch, announce = true) {
    prefs = prefsApi.normalize({ ...prefs, ...patch });
    renderPrefs();
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => prefsApi.save(prefs).then(() => announce && page.toast('Saved')), 150);
  }

  function renderPrefs() {
    document.documentElement.dataset.theme = prefs.theme;
    syncTheme(prefs.theme);
    syncFont(prefs.font);
    syncLevel(prefs.defaultLevel);
    $('size').value = prefs.size;
    $('lineHeight').value = prefs.lineHeight;
    $('width').value = prefs.width;
    $('size-value').textContent = `${prefs.size}px`;
    $('lineHeight-value').textContent = prefs.lineHeight.toFixed(1);
    $('width-value').textContent = prefs.width <= 600 ? 'Narrow' : prefs.width <= 720 ? 'Medium' : prefs.width <= 820 ? 'Wide' : 'Widest';
    $('focusMode').checked = prefs.focusMode;
    $('showToc').checked = prefs.showToc;
    const preview = $('preview');
    preview.style.setProperty('--preview-font', FONT_STACKS[prefs.font]);
    preview.style.setProperty('--preview-size', `${Math.min(prefs.size, 22)}px`);
    preview.style.setProperty('--preview-leading', String(prefs.lineHeight + (prefs.font === 'dyslexic' ? 0.15 : 0)));
  }

  // --------------------------------------------------------- on-device AI
  checkAI();

  async function checkAI() {
    const status = $('ai-status');
    const help = $('ai-help');
    const download = $('download-model');
    try {
      const { state, availability } = await page.aiState();
      download.hidden = state !== 'downloadable';
      help.hidden = state !== 'unavailable';
      if (state === 'available') {
        status.textContent = `Ready. Simplify, Key points and right-click simplify run on this device${availability.summarizerState === 'available' ? '' : ' (Key points will finish setting up the first time you use them)'}.`;
      } else if (state === 'downloadable') {
        status.textContent = 'Supported on this device. Chrome needs to download the model once (a few GB, over Wi-Fi).';
      } else if (state === 'downloading') {
        status.textContent = 'Chrome is downloading the model. You can keep browsing.';
      } else {
        status.textContent = 'Not available in this browser or on this device.';
        help.textContent = page.AI_REQUIREMENTS;
      }
    } catch {
      status.textContent = 'Lucid couldn’t check on-device AI. Restart Chrome and try again.';
    }
  }

  $('download-model').addEventListener('click', async () => {
    const button = $('download-model');
    const progress = $('download-progress');
    button.disabled = true;
    button.textContent = 'Downloading…';
    progress.hidden = false;
    try {
      await page.prepareModel(loaded => {
        progress.value = loaded;
        $('ai-status').textContent = `Downloading the on-device model: ${Math.round(loaded * 100)}%. You can close this tab; Chrome will finish in the background.`;
      });
      progress.hidden = true;
      page.toast('On-device AI is ready');
      checkAI();
    } catch (error) {
      $('ai-status').textContent = `The download didn’t start: ${error.message}`;
      button.disabled = false;
      button.textContent = 'Try again';
    }
  });

  // ------------------------------------------------------------- cloud AI
  const settings = await chrome.storage.local.get(['aiMode', 'apiProvider', 'apiKey', 'apiModel', 'domainAllowlist', 'sensitiveDomainOverrides']);
  $('cloud-enabled').checked = settings.aiMode === 'cloud';
  $('api-provider').value = settings.apiProvider || 'anthropic';
  $('api-key').value = settings.apiKey || '';
  $('api-model').value = settings.apiModel || '';
  $('domain-allowlist').value = (settings.domainAllowlist || []).join('\n');
  $('sensitive-domain-confirmed').checked = Boolean(settings.sensitiveDomainOverrides?.length);
  renderCloud();

  $('cloud-enabled').addEventListener('change', async () => {
    if ($('cloud-enabled').checked && !(await requestProviderPermission())) {
      $('cloud-enabled').checked = false;
      setCloudStatus('Cloud AI stays off because Chrome didn’t grant permission to contact the provider.');
    }
    renderCloud();
    saveCloud();
  });
  $('api-provider').addEventListener('change', async () => {
    if ($('cloud-enabled').checked) await requestProviderPermission();
    renderCloud();
    saveCloud();
  });
  $('sensitive-domain-confirmed').addEventListener('change', saveCloud);
  let cloudTimer = null;
  ['api-key', 'api-model', 'domain-allowlist'].forEach(id => $(id).addEventListener('input', () => {
    clearTimeout(cloudTimer);
    cloudTimer = setTimeout(saveCloud, 500);
  }));
  $('toggle-key').addEventListener('click', () => {
    const showing = $('api-key').type === 'text';
    $('api-key').type = showing ? 'password' : 'text';
    $('toggle-key').textContent = showing ? 'Show' : 'Hide';
    $('toggle-key').setAttribute('aria-pressed', String(!showing));
  });

  async function requestProviderPermission() {
    const origin = PROVIDERS[$('api-provider').value].origin;
    try {
      return await chrome.permissions.request({ origins: [origin] });
    } catch {
      return false;
    }
  }

  function renderCloud() {
    const provider = PROVIDERS[$('api-provider').value];
    $('cloud-fields').hidden = !$('cloud-enabled').checked;
    $('api-model').placeholder = provider.model;
    $('api-key').placeholder = `Paste your key (${provider.keyHint})`;
  }

  function isSensitiveDomain(domain) {
    const host = domain.toLowerCase().replace(/^\*\./, '');
    return host.endsWith('.gov') || host.endsWith('.mil')
      || ['bank', 'health', 'mail', 'finance', 'medical'].some(part => host.includes(part));
  }

  async function saveCloud() {
    const allowlist = $('domain-allowlist').value.split('\n').map(line => line.trim()).filter(Boolean);
    const sensitive = allowlist.filter(isSensitiveDomain);
    const confirmed = $('sensitive-domain-confirmed').checked;
    await chrome.storage.local.set({
      aiMode: $('cloud-enabled').checked ? 'cloud' : 'local',
      apiProvider: $('api-provider').value,
      apiKey: $('api-key').value.trim(),
      apiModel: $('api-model').value.trim(),
      domainAllowlist: allowlist,
      sensitiveDomainOverrides: confirmed ? sensitive : [],
    });
    if (!$('cloud-enabled').checked) setCloudStatus('');
    else if (!$('api-key').value.trim()) setCloudStatus('Add an API key to start using cloud AI.');
    else if (!allowlist.length) setCloudStatus('Add at least one site. Until then Lucid stays on-device everywhere.');
    else if (sensitive.length && !confirmed) setCloudStatus(`Saved. ${sensitive.join(', ')} will stay blocked until you allow sensitive sites.`);
    else setCloudStatus(`Saved. Cloud AI is on for ${allowlist.length} site${allowlist.length === 1 ? '' : 's'}.`);
  }

  function setCloudStatus(text) {
    $('cloud-status').textContent = text;
  }

  // ------------------------------------------------------------ shortcuts
  const shortcut = await page.shortcut();
  $('shortcut-text').replaceChildren();
  if (shortcut) {
    const kbd = document.createElement('kbd');
    kbd.textContent = shortcut;
    $('shortcut-text').append(kbd);
  } else {
    $('shortcut-text').textContent = 'No shortcut set. Another extension may be using Alt+Shift+R.';
  }
  $('change-shortcut').addEventListener('click', () => page.openTab('chrome://extensions/shortcuts'));

  // ----------------------------------------------------------------- data
  async function refreshCacheStats() {
    try {
      const stats = await chrome.runtime.sendMessage({ type: 'GET_STORAGE_STATS' });
      const size = (stats.bytes || 0) < 1024 * 1024
        ? `${Math.max(1, Math.round((stats.bytes || 0) / 1024))} KB`
        : `${((stats.bytes || 0) / 1024 / 1024).toFixed(1)} MB`;
      $('cache-status').textContent = stats.entries
        ? `${stats.entries} saved item${stats.entries === 1 ? '' : 's'}, ${size} of 10 MB.`
        : 'Nothing saved yet.';
    } catch {
      $('cache-status').textContent = 'Saved results are unavailable.';
    }
  }
  $('clear-cache').addEventListener('click', async () => {
    const response = await chrome.runtime.sendMessage({ type: 'CLEAR_SIMPLIFICATION_CACHE' });
    page.toast(response?.success ? 'Saved results cleared' : `Couldn’t clear: ${response?.error || 'unknown error'}`);
    refreshCacheStats();
  });
  refreshCacheStats();

  // ---------------------------------------------------------------- about
  $('version').textContent = page.version();
  $('open-guide').addEventListener('click', () => page.openTab(page.GUIDE_URL));
  $('open-privacy').addEventListener('click', () => page.openTab(page.PRIVACY_URL));
  $('report-problem').addEventListener('click', () => page.openTab(page.ISSUES_URL));

  if (page.isStoreInstall()) {
    $('update-status').textContent = 'Installed from the Chrome Web Store, which keeps Lucid up to date.';
    $('check-updates').hidden = true;
  } else {
    const { updateInfo } = await chrome.storage.local.get('updateInfo');
    renderUpdate(updateInfo);
    $('check-updates').addEventListener('click', async () => {
      $('check-updates').disabled = true;
      $('update-status').textContent = 'Checking…';
      const info = await chrome.runtime.sendMessage({ type: 'CHECK_FOR_UPDATES' });
      $('check-updates').disabled = false;
      if (info?.success === false) {
        $('update-status').textContent = `Couldn’t check for updates: ${info.error}`;
        return;
      }
      renderUpdate(info);
    });
  }

  function renderUpdate(info) {
    if (!info?.checkedAt) {
      $('update-status').textContent = 'Installed from a GitHub release. Lucid checks for new versions once a day.';
      return;
    }
    const when = new Date(info.checkedAt).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
    if (info.available) {
      $('update-status').textContent = `Last checked ${when}.`;
      $('update-banner').hidden = false;
      $('update-text').textContent = `Lucid ${info.latest} is available. You have ${page.version()}.`;
      $('update-download').onclick = () => page.openTab(info.zipUrl || info.url);
      $('update-howto').onclick = () => page.openTab(`${page.GUIDE_URL}#updating`);
    } else {
      $('update-banner').hidden = true;
      $('update-status').textContent = `You have the latest version. Last checked ${when}.`;
    }
  }

  const notes = await fetch(chrome.runtime.getURL('ui/changelog.json')).then(response => response.json()).catch(() => []);
  $('changelog').replaceChildren(...notes.map(renderRelease));
  if ((await chrome.storage.local.get('whatsNew')).whatsNew) {
    await chrome.storage.local.remove('whatsNew');
    chrome.runtime.sendMessage({ type: 'REFRESH_BADGE' });
  }

  function renderRelease(entry) {
    const wrapper = document.createElement('article');
    const heading = document.createElement('h3');
    heading.textContent = `Lucid ${entry.version} `;
    if (entry.date) {
      const date = document.createElement('span');
      date.textContent = new Date(`${entry.date}T12:00:00`).toLocaleDateString(undefined, { dateStyle: 'long' });
      heading.append(date);
    }
    wrapper.append(heading);
    let list = null;
    entry.body.split('\n').forEach(line => {
      const text = line.trim();
      if (!text) return;
      if (text.startsWith('### ')) {
        const sub = document.createElement('h4');
        sub.textContent = text.slice(4);
        wrapper.append(sub);
        list = null;
      } else if (text.startsWith('- ')) {
        if (!list) { list = document.createElement('ul'); wrapper.append(list); }
        const item = document.createElement('li');
        item.textContent = text.slice(2).replace(/\*\*/g, '');
        list.append(item);
      } else {
        const paragraph = document.createElement('p');
        paragraph.textContent = text.replace(/\*\*/g, '');
        wrapper.append(paragraph);
        list = null;
      }
    });
    return wrapper;
  }

  // ------------------------------------------------------- nav highlight
  const links = [...document.querySelectorAll('.nav-link')];
  const observer = new IntersectionObserver(entries => {
    entries.filter(entry => entry.isIntersecting).forEach(entry => {
      links.forEach(link => link.setAttribute('aria-current', String(link.getAttribute('href') === `#${entry.target.id}`)));
    });
  }, { rootMargin: '-20% 0px -70% 0px' });
  document.querySelectorAll('.section').forEach(section => observer.observe(section));
});
