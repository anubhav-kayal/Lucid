// Helpers shared by Lucid's extension pages.
(function lucidPages(root) {
  const MARK = '<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M2.5 16 C8 6.5 24 6.5 29.5 16 C24 25.5 8 25.5 2.5 16 Z" fill="#a8d8b5"/><rect x="8" y="14" width="16" height="4" rx="2" fill="#1b2a26"/></svg>';
  const GUIDE_URL = 'https://anubhav-kayal.github.io/Lucid/guide';
  const PRIVACY_URL = 'https://anubhav-kayal.github.io/Lucid/privacy';
  const ISSUES_URL = 'https://github.com/anubhav-kayal/Lucid/issues/new/choose';

  function applyTheme(prefs) {
    document.documentElement.dataset.theme = prefs.theme;
  }

  async function initTheme() {
    const prefs = await root.LucidPrefs.load();
    applyTheme(prefs);
    root.LucidPrefs.onChange(applyTheme);
    return prefs;
  }

  function renderMarks() {
    document.querySelectorAll('[data-mark]').forEach(node => { node.innerHTML = MARK; });
  }

  let toastTimer = null;
  function toast(message) {
    document.querySelector('.toast')?.remove();
    const node = document.createElement('div');
    node.className = 'toast';
    node.setAttribute('role', 'status');
    node.textContent = message;
    document.body.appendChild(node);
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => node.remove(), 2400);
  }

  async function shortcut() {
    try {
      const commands = await chrome.commands.getAll();
      return commands.find(command => command.name === 'toggle-reader')?.shortcut || '';
    } catch {
      return '';
    }
  }

  function version() {
    const manifest = chrome.runtime.getManifest();
    return manifest.version_name || manifest.version;
  }

  function isStoreInstall() {
    return Boolean(chrome.runtime.getManifest().update_url);
  }

  function openTab(url) {
    chrome.tabs.create({ url });
  }

  function bindRadioGroup(container, value, onSelect) {
    const buttons = [...container.querySelectorAll('[data-value]')];
    const sync = current => buttons.forEach(button => button.setAttribute('aria-checked', String(button.dataset.value === current)));
    buttons.forEach(button => {
      button.setAttribute('role', 'radio');
      button.addEventListener('click', () => { sync(button.dataset.value); onSelect(button.dataset.value); });
    });
    container.addEventListener('keydown', event => {
      if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) return;
      event.preventDefault();
      const index = buttons.indexOf(document.activeElement);
      const step = ['ArrowLeft', 'ArrowUp'].includes(event.key) ? -1 : 1;
      const next = buttons[(index + step + buttons.length) % buttons.length];
      next.focus();
      next.click();
    });
    sync(value);
    return sync;
  }

  // On-device AI: overall state across the Prompt and Rewriter APIs.
  async function aiState() {
    const { availability = {} } = await chrome.runtime.sendMessage({ type: 'CHECK_AI_AVAILABILITY' });
    const states = [availability.languageModelState, availability.rewriterState].filter(Boolean);
    const state = states.find(value => value === 'available') || states.find(value => value !== 'unavailable') || 'unavailable';
    return { state, availability };
  }

  const AI_REQUIREMENTS = 'On-device AI needs Chrome 138 or later on Windows 10/11, macOS 13+, Linux or a Chromebook Plus, with 22 GB of free disk space and either a GPU with more than 4 GB of memory or 16 GB of RAM. The reader, Listen and diagrams still work without it, and you can use cloud AI instead.';

  // Must run from a click: Chrome only starts the model download after a
  // user gesture on an extension page.
  async function prepareModel(onProgress) {
    const LanguageModel = self.LanguageModel || self.ai?.languageModel;
    if (!LanguageModel) throw new Error('This version of Chrome doesn’t include on-device AI.');
    const session = await LanguageModel.create({
      expectedInputs: [{ type: 'text', languages: ['en'] }],
      expectedOutputs: [{ type: 'text', languages: ['en'] }],
      monitor(monitor) {
        monitor.addEventListener('downloadprogress', event => onProgress?.(event.loaded));
      },
    });
    session.destroy?.();
  }

  root.LucidPage = { GUIDE_URL, PRIVACY_URL, ISSUES_URL, AI_REQUIREMENTS, initTheme, renderMarks, toast, shortcut, version, isStoreInstall, openTab, bindRadioGroup, aiState, prepareModel };
})(self);
