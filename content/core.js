// Lucid content core: shared namespace, overlay shell, exit, focus handling,
// status/toast messaging. Each content file extends self.Lucid; files are
// injected in the order listed in lib/content-files.js.
(function lucidCore(root) {
  if (root.Lucid?.core) return;
  const L = root.Lucid = root.Lucid || {};
  L.core = true;

  L.state = {
    active: false,
    shadow: null,
    host: null,
    app: null,
    article: null,
    prefs: root.LucidPrefs ? root.LucidPrefs.normalize() : {},
    originalBodyDisplay: null,
    originalOverflow: null,
    previouslyFocused: null,
    processingConfig: { mode: 'local', cacheScope: 'local' },
    lastExtraction: null,
  };

  // Load preferences once; rendering uses the cached copy synchronously.
  if (root.LucidPrefs) {
    root.LucidPrefs.load().then(prefs => {
      L.state.prefs = prefs;
      L.applyPrefs?.(prefs);
    });
    root.LucidPrefs.onChange(prefs => {
      L.state.prefs = prefs;
      L.applyPrefs?.(prefs);
    });
  }

  L.el = function el(tag, options = {}, children = []) {
    const node = document.createElement(tag);
    const { className, text, attrs, on, dataset } = options;
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    if (attrs) Object.entries(attrs).forEach(([key, value]) => {
      if (value === false || value === null || value === undefined) return;
      node.setAttribute(key, value === true ? '' : String(value));
    });
    if (dataset) Object.assign(node.dataset, dataset);
    if (on) Object.entries(on).forEach(([event, handler]) => node.addEventListener(event, handler));
    [].concat(children).filter(Boolean).forEach(child => {
      node.append(typeof child === 'string' ? document.createTextNode(child) : child);
    });
    return node;
  };

  L.button = function button(label, className, onClick, attrs = {}) {
    return L.el('button', { className, text: label, attrs: { type: 'button', ...attrs }, on: { click: onClick } });
  };

  L.extractArticle = function extractArticle() {
    const documentClone = document.cloneNode(true);
    const article = new root.Readability(documentClone).parse();
    L.state.lastExtraction = { url: location.href, article };
    return article;
  };

  // Parse article HTML in an inert document and drop anything active before
  // it touches the live page: scripts, embeds, forms, inline handlers and
  // javascript: URLs.
  const BLOCKED_TAGS = 'script, style, iframe, frame, object, embed, form, input, button, textarea, select, link, meta, base, noscript';
  L.sanitizeHtml = function sanitizeHtml(html) {
    const doc = new DOMParser().parseFromString(String(html || ''), 'text/html');
    doc.querySelectorAll(BLOCKED_TAGS).forEach(node => node.remove());
    doc.body.querySelectorAll('*').forEach(node => {
      [...node.attributes].forEach(attr => {
        const name = attr.name.toLowerCase();
        const value = attr.value.trim().toLowerCase();
        if (name.startsWith('on') || name === 'style' || name === 'srcdoc'
          || (['href', 'src', 'xlink:href', 'action', 'formaction', 'srcset'].includes(name) && /^(javascript|vbscript|data:text\/html)/.test(value))) {
          node.removeAttribute(attr.name);
        }
      });
    });
    const fragment = document.createDocumentFragment();
    [...doc.body.childNodes].forEach(node => fragment.appendChild(document.importNode(node, true)));
    return fragment;
  };

  L.isReadable = article => Boolean(article && article.content && article.length >= 200);

  L.wordCount = text => (String(text || '').match(/\S+/g) || []).length;
  L.readingMinutes = words => Math.max(1, Math.round(words / 230));

  L.hashText = async function hashText(text) {
    const bytes = new TextEncoder().encode(text);
    const digest = await crypto.subtle.digest('SHA-256', bytes);
    return [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, '0')).join('');
  };

  L.newRequestId = () => root.crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}`;

  L.reducedMotion = () => Boolean(root.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

  // Fonts declared inside a shadow root are ignored, so register them on the
  // page once. Family names are prefixed to avoid clashing with site fonts.
  L.ensureFonts = function ensureFonts() {
    if (document.getElementById('lucid-font-faces') || !root.chrome?.runtime?.getURL) return;
    const url = file => root.chrome.runtime.getURL(`fonts/${file}`);
    const faces = [
      ['Atkinson Hyperlegible', 'atkinson-hyperlegible-latin-400-normal.woff2', 400, 'normal'],
      ['Atkinson Hyperlegible', 'atkinson-hyperlegible-latin-700-normal.woff2', 700, 'normal'],
      ['Atkinson Hyperlegible', 'atkinson-hyperlegible-latin-400-italic.woff2', 400, 'italic'],
      ['Atkinson Hyperlegible', 'atkinson-hyperlegible-latin-700-italic.woff2', 700, 'italic'],
      ['OpenDyslexic', 'opendyslexic-latin-400-normal.woff2', 400, 'normal'],
      ['OpenDyslexic', 'opendyslexic-latin-700-normal.woff2', 700, 'normal'],
    ];
    const style = document.createElement('style');
    style.id = 'lucid-font-faces';
    style.textContent = faces.map(([family, file, weight, fontStyle]) => (
      `@font-face{font-family:'${family}';src:url('${url(file)}') format('woff2');font-weight:${weight};font-style:${fontStyle};font-display:swap;}`
    )).join('\n');
    (document.head || document.documentElement).appendChild(style);
  };

  L.createShell = function createShell() {
    if (L.state.host) L.state.host.remove();

    const host = document.createElement('div');
    host.id = 'lucid-reader-host';
    host.style.cssText = 'position:fixed;inset:0;z-index:2147483647;overflow-y:auto;overscroll-behavior:contain;';
    host.setAttribute('role', 'dialog');
    host.setAttribute('aria-modal', 'true');
    host.setAttribute('aria-label', 'Lucid reader');
    L.state.previouslyFocused = document.activeElement;
    const shadow = host.attachShadow({ mode: 'closed' });
    L.state.shadow = shadow;
    L.state.host = host;

    if (L.state.originalBodyDisplay === null && document.body) {
      L.state.originalBodyDisplay = document.body.style.display;
    }
    if (L.state.originalOverflow === null) {
      L.state.originalOverflow = document.documentElement.style.overflow;
    }
    if (document.body) document.body.style.display = 'none';
    document.documentElement.style.overflow = 'hidden';
    document.documentElement.appendChild(host);
    document.addEventListener('keydown', handleKeydown, true);
    L.ensureFonts();

    const styleLink = document.createElement('link');
    styleLink.rel = 'stylesheet';
    styleLink.href = root.chrome.runtime.getURL('styles/reader-view.css');
    shadow.appendChild(styleLink);
    return shadow;
  };

  L.exitReader = function exitReader(sendResponse) {
    L.cancelSimplification?.();
    L.listen?.stop();
    L.closePanels?.();
    if (L.state.host) L.state.host.remove();
    L.state.host = null;
    L.state.shadow = null;
    L.state.app = null;
    L.state.active = false;
    document.removeEventListener('keydown', handleKeydown, true);
    if (document.body && L.state.originalBodyDisplay !== null) {
      document.body.style.display = L.state.originalBodyDisplay;
    }
    if (L.state.originalOverflow !== null) {
      document.documentElement.style.overflow = L.state.originalOverflow;
    }
    L.state.originalBodyDisplay = null;
    L.state.originalOverflow = null;
    L.state.previouslyFocused?.focus?.();
    L.state.previouslyFocused = null;
    L.notifyReaderState(false);
    if (sendResponse) sendResponse({ active: false });
  };

  L.notifyReaderState = function notifyReaderState(active) {
    try {
      root.chrome.runtime.sendMessage({ type: 'READER_STATE', active })?.catch?.(() => {});
    } catch {
      // Extension context may be gone after an update; nothing to notify.
    }
  };

  L.createExitButton = function createExitButton(label = 'Exit') {
    const button = L.button(label, 'lucid-exit', () => L.exitReader(), { 'aria-label': 'Exit Lucid reader' });
    return button;
  };

  function handleKeydown(event) {
    if (event.key === 'Escape') {
      event.preventDefault();
      if (L.closePanels?.()) return;
      L.exitReader();
      return;
    }
    const shadow = L.state.shadow;
    if (event.key === 'Tab' && shadow) {
      const focusable = [...shadow.querySelectorAll('button, select, input, a[href], [tabindex]:not([tabindex="-1"])')]
        .filter(element => !element.disabled && !element.closest('[hidden]'));
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = shadow.activeElement;
      if (event.shiftKey && (active === first || !active)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      }
    }
  }

  // Persistent status line under the article header (progress, errors).
  L.showStatus = function showStatus(container, message, tone = 'info', action = null) {
    const header = container?.querySelector('.lucid-header');
    if (!header) return;
    let status = container.querySelector('.lucid-status');
    if (!status) {
      status = L.el('p', { className: 'lucid-status', attrs: { role: 'status', 'aria-live': 'polite' } });
      header.appendChild(status);
    }
    status.dataset.tone = tone;
    status.hidden = !message;
    status.textContent = message || '';
    if (message && action) {
      status.append(' ', L.button(action.label, 'lucid-status-action', action.onClick));
    }
  };

  L.openSettings = function openSettings(section = '') {
    root.chrome.runtime.sendMessage({ type: 'OPEN_OPTIONS', section })?.catch?.(() => {});
  };

  L.clearStatus = container => L.showStatus(container, '');

  // Short confirmations that do not need to stay on screen.
  L.toast = function toast(message, tone = 'info') {
    const region = L.state.shadow?.querySelector('.lucid-toasts');
    if (!region) return;
    const item = L.el('div', { className: 'lucid-toast', text: message, dataset: { tone } });
    region.appendChild(item);
    setTimeout(() => item.remove(), 3200);
  };
})(typeof self !== 'undefined' ? self : globalThis);
