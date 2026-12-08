// Lucid reader: layout, dock, reading settings, contents, progress, focus
// mode and the per-paragraph "show original" control.
(function lucidReader(root) {
  const L = root.Lucid;
  if (!L || L.readerModule) return;
  L.readerModule = true;
  const { el, button } = L;

  const ICONS = {
    points: 'M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01',
    listen: 'M4 9.5v5h3.5L12 18V6L7.5 9.5H4zM15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11',
    diagram: 'M4 4.5h6.5v5H4zM13.5 14.5H20v5h-6.5zM7.25 9.5v3.5a2 2 0 0 0 2 2h4.25',
    contents: 'M4 6h16M4 12h11M4 18h14',
    close: 'M6.5 6.5l11 11M17.5 6.5l-11 11',
    minus: 'M6 12h12',
    plus: 'M12 6v12M6 12h12',
  };

  function icon(name) {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('class', 'lucid-icon');
    const path = document.createElementNS(ns, 'path');
    path.setAttribute('d', ICONS[name]);
    svg.appendChild(path);
    return svg;
  }
  L.icon = icon;

  function dockButton(name, label, className, onClick) {
    const node = button('', `lucid-dock-button ${className}`, onClick, { 'aria-label': label, title: label });
    node.append(icon(name), el('span', { className: 'lucid-label', text: label }));
    return node;
  }

  L.setButtonLabel = function setButtonLabel(node, text) {
    if (!node) return;
    const label = node.querySelector('.lucid-label');
    if (label) label.textContent = text;
    else node.textContent = text;
  };

  // ---------------------------------------------------------------------
  // Render

  L.renderReaderView = function renderReaderView(article) {
    const shadow = L.createShell();
    const prefs = L.state.prefs;
    const app = el('div', { className: 'lucid-app', dataset: { theme: prefs.theme, font: prefs.font } });
    L.state.app = app;
    L.state.article = article;

    const progress = el('div', { className: 'lucid-progress', attrs: { 'aria-hidden': 'true' } }, [el('span')]);

    // Article
    const container = el('article', { className: 'lucid-reader' });
    const header = el('header', { className: 'lucid-header' });
    const content = el('div', { className: 'lucid-content' });
    content.appendChild(L.sanitizeHtml(article.content));
    const words = L.wordCount(content.textContent);
    const site = article.siteName || location.hostname.replace(/^www\./, '');
    header.append(el('p', { className: 'lucid-meta' }, [
      el('span', { className: 'lucid-site', text: site }),
      el('span', { text: `${L.readingMinutes(words)} min read` }),
    ]));
    const title = el('h1', { className: 'lucid-title', text: article.title || 'Untitled article', attrs: { tabindex: '-1' } });
    header.appendChild(title);
    if (article.byline) header.appendChild(el('p', { className: 'lucid-byline', text: article.byline }));

    const summary = el('section', { className: 'lucid-summary', attrs: { 'aria-label': 'Key points', hidden: true } });
    const footer = el('footer', { className: 'lucid-footer' }, [
      el('p', {}, [
        'You’re reading a cleaned-up copy of ',
        el('a', { text: site, attrs: { href: location.href, target: '_top' } }),
        '. Lucid doesn’t change the original page.',
      ]),
    ]);
    container.append(header, summary, content, footer);

    mergeBylineIntoHeader(header, content, article.byline);
    content.querySelectorAll('p').forEach(element => { element.dataset.lucidOriginal = element.textContent; });
    content.querySelectorAll('a[href]').forEach(link => {
      link.setAttribute('target', '_blank');
      link.setAttribute('rel', 'noopener noreferrer');
    });
    content.addEventListener('click', handleContentClick);

    const toc = buildToc(content);
    const layout = el('div', { className: 'lucid-layout' }, [toc.rail, container]);

    // Dock
    const privacy = el('span', { className: 'lucid-processing-indicator lucid-local', text: 'On-device' });
    const readingLevel = el('select', { className: 'lucid-reading-level', attrs: { 'aria-label': 'Reading level' } });
    [['original', 'Original'], ['simpler', 'Simpler'], ['detailed', 'More detailed']].forEach(([value, label]) => {
      readingLevel.appendChild(el('option', { text: label, attrs: { value } }));
    });
    readingLevel.value = 'original';
    const simplifyButton = button('Simplify', 'lucid-simplify', () => {
      if (readingLevel.value === 'original') readingLevel.value = 'simpler';
      L.simplifyArticle(container, simplifyButton, readingLevel.value);
    });
    readingLevel.addEventListener('change', () => L.changeReadingLevel(container, simplifyButton, readingLevel));

    const summaryButton = dockButton('points', 'Key points', 'lucid-summary-button', () => L.toggleSummary(container, summaryButton));
    const listenButton = dockButton('listen', 'Listen', 'lucid-listen-button', () => L.listen.toggle());
    const diagramButton = dockButton('diagram', 'Diagrams', 'lucid-diagram-button', () => L.renderArticleDiagrams(container, diagramButton));
    diagramButton.setAttribute('aria-label', 'Show diagrams for process, comparison, or timeline sections');
    const tocButton = dockButton('contents', 'Contents', 'lucid-toc-button', () => togglePanel('toc'));
    tocButton.hidden = !toc.count;
    const aaButton = button('Aa', 'lucid-dock-button lucid-aa-button', () => togglePanel('aa'), {
      'aria-label': 'Reading settings', title: 'Reading settings', 'aria-expanded': 'false',
    });
    const exitButton = L.createExitButton();
    exitButton.prepend(icon('close'));

    const dock = el('div', { className: 'lucid-dock', attrs: { role: 'toolbar', 'aria-label': 'Reader controls' } }, [
      el('div', { className: 'lucid-dock-group' }, [privacy, readingLevel, simplifyButton]),
      el('span', { className: 'lucid-dock-divider', attrs: { 'aria-hidden': 'true' } }),
      el('div', { className: 'lucid-dock-group' }, [summaryButton, listenButton, diagramButton, tocButton, aaButton]),
      el('span', { className: 'lucid-dock-divider', attrs: { 'aria-hidden': 'true' } }),
      exitButton,
    ]);

    const aaPanel = buildSettingsPanel();
    const tocPanel = el('div', {
      className: 'lucid-panel lucid-toc-panel',
      attrs: { role: 'dialog', 'aria-label': 'Contents', hidden: true },
    }, [el('h2', { className: 'lucid-panel-title', text: 'Contents' }), toc.list.cloneNode(true)]);
    tocPanel.querySelectorAll('button').forEach(item => item.addEventListener('click', () => {
      scrollToHeading(item.dataset.target);
      closePanels();
    }));
    const listenBar = L.listen.buildBar();
    const toasts = el('div', { className: 'lucid-toasts', attrs: { 'aria-live': 'polite' } });

    app.append(progress, layout, listenBar, aaPanel, tocPanel, dock, toasts);
    shadow.appendChild(app);
    L.applyPrefs(prefs);

    L.state.host.addEventListener('scroll', onScroll, { passive: true });
    // A tucked dock comes back when the pointer nears the bottom edge.
    app.addEventListener('pointermove', event => {
      if (event.clientY > root.innerHeight - 110) dock.classList.remove('is-tucked');
    }, { passive: true });
    title.focus();
    L.updateSimplifyAvailability(container, simplifyButton, privacy);
    if (prefs.defaultLevel !== 'original') {
      readingLevel.value = prefs.defaultLevel;
      L.state.pendingAutoLevel = prefs.defaultLevel;
    }
  };

  // Many sites repeat the byline (often with the date) as the first line of
  // the article. Show it once, in the header, keeping the richer version.
  function mergeBylineIntoHeader(header, content, byline) {
    const normalize = text => String(text || '').replace(/\s+/g, ' ').trim().toLowerCase();
    const name = normalize(byline).replace(/^by\s+/, '');
    if (!name) return;
    const candidates = [...content.querySelectorAll('p, div, span')].slice(0, 6);
    const repeat = candidates.find(node => {
      const text = normalize(node.textContent);
      return text.length < 160 && text.includes(name) && !node.querySelector('p, img');
    });
    if (!repeat) return;
    const headerByline = header.querySelector('.lucid-byline');
    if (headerByline) headerByline.textContent = repeat.textContent.replace(/\s+/g, ' ').trim();
    repeat.remove();
  }

  L.renderNotSimplifiable = function renderNotSimplifiable(message = 'This page isn’t an article') {
    const shadow = L.createShell();
    const app = el('div', { className: 'lucid-app', dataset: { theme: L.state.prefs.theme, font: L.state.prefs.font } });
    L.state.app = app;
    const card = el('div', { className: 'lucid-empty-card' }, [
      el('h1', { text: message }),
      el('p', { text: 'The reader works on articles, blog posts and documentation. Open a page with a few paragraphs of text and try again.' }),
      el('p', { className: 'lucid-empty-hint', text: 'To simplify a short passage anywhere, select it, right-click and choose Simplify with Lucid.' }),
      L.createExitButton('Back to page'),
    ]);
    app.appendChild(el('div', { className: 'lucid-not-simplifiable' }, [card]));
    shadow.appendChild(app);
    L.applyPrefs(L.state.prefs);
    card.querySelector('.lucid-exit').focus();
  };

  // ---------------------------------------------------------------------
  // Preferences

  L.applyPrefs = function applyPrefs(prefs) {
    const app = L.state.app;
    if (!app) return;
    app.dataset.theme = prefs.theme;
    app.dataset.font = prefs.font;
    app.style.setProperty('--reader-size', `${prefs.size}px`);
    app.style.setProperty('--reader-leading', String(prefs.lineHeight));
    app.style.setProperty('--reader-measure', `${prefs.width}px`);
    app.classList.toggle('is-focus-mode', prefs.focusMode);
    app.classList.toggle('hide-toc', !prefs.showToc);
    syncSettingsPanel(prefs);
    if (prefs.focusMode) updateCurrentBlock();
  };

  let saveTimer = null;
  function updatePrefs(patch) {
    const next = root.LucidPrefs.normalize({ ...L.state.prefs, ...patch });
    L.state.prefs = next;
    L.applyPrefs(next);
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => root.LucidPrefs.save(next).catch(() => {}), 250);
  }
  L.updatePrefs = updatePrefs;

  function buildSettingsPanel() {
    const panel = el('div', {
      className: 'lucid-panel lucid-aa-panel',
      attrs: { role: 'dialog', 'aria-label': 'Reading settings', hidden: true },
    });

    const themes = [['auto', 'Auto'], ['light', 'Light'], ['sepia', 'Sepia'], ['dark', 'Dark']];
    const themeRow = el('div', { className: 'lucid-swatches', attrs: { role: 'radiogroup', 'aria-label': 'Theme' } },
      themes.map(([value, label]) => {
        const node = button('', 'lucid-swatch', () => updatePrefs({ theme: value }), { role: 'radio', 'data-value': value, 'aria-label': label });
        node.append(el('span', { className: 'lucid-swatch-chip', dataset: { swatch: value } }), el('span', { text: label }));
        return node;
      }));

    const fonts = [['serif', 'Serif'], ['sans', 'Sans'], ['hyperlegible', 'Hyperlegible'], ['dyslexic', 'Dyslexic']];
    const fontRow = el('div', { className: 'lucid-fonts', attrs: { role: 'radiogroup', 'aria-label': 'Typeface' } },
      fonts.map(([value, label]) => {
        const node = button('', 'lucid-font-option', () => updatePrefs({ font: value }), { role: 'radio', 'data-value': value });
        node.append(el('span', { className: 'lucid-font-sample', text: 'Ag', dataset: { font: value } }), el('span', { text: label }));
        return node;
      }));

    const stepper = (key, label, format) => {
      const value = el('output', { className: 'lucid-stepper-value', dataset: { key } });
      const down = button('', 'lucid-step', () => updatePrefs({ [key]: root.LucidPrefs.step(L.state.prefs, key, -1) }), { 'aria-label': `Decrease ${label.toLowerCase()}` });
      const up = button('', 'lucid-step', () => updatePrefs({ [key]: root.LucidPrefs.step(L.state.prefs, key, 1) }), { 'aria-label': `Increase ${label.toLowerCase()}` });
      down.appendChild(icon('minus'));
      up.appendChild(icon('plus'));
      value.dataset.format = format;
      return el('div', { className: 'lucid-setting' }, [
        el('span', { className: 'lucid-setting-label', text: label }),
        el('div', { className: 'lucid-stepper' }, [down, value, up]),
      ]);
    };

    const toggle = (key, label, description) => {
      const input = el('input', { attrs: { type: 'checkbox', 'data-key': key } });
      input.addEventListener('change', () => updatePrefs({ [key]: input.checked }));
      return el('label', { className: 'lucid-toggle' }, [
        el('span', {}, [el('span', { className: 'lucid-setting-label', text: label }), el('span', { className: 'lucid-setting-hint', text: description })]),
        input,
      ]);
    };

    panel.append(
      el('h2', { className: 'lucid-panel-title', text: 'Reading settings' }),
      themeRow,
      fontRow,
      stepper('size', 'Text size', 'px'),
      stepper('lineHeight', 'Line spacing', ''),
      stepper('width', 'Line length', 'width'),
      toggle('focusMode', 'Focus mode', 'Dims everything except the paragraph you’re reading.'),
      toggle('showToc', 'Contents sidebar', 'Shows section headings beside the article on wide screens.'),
      L.listen.buildSettings(),
      button('Reset to defaults', 'lucid-text-button', async () => {
        const prefs = await root.LucidPrefs.reset();
        L.state.prefs = prefs;
        L.applyPrefs(prefs);
        L.toast('Reading settings reset');
      }),
    );
    return panel;
  }

  function syncSettingsPanel(prefs) {
    const shadow = L.state.shadow;
    if (!shadow) return;
    shadow.querySelectorAll('.lucid-swatch').forEach(node => node.setAttribute('aria-checked', String(node.dataset.value === prefs.theme)));
    shadow.querySelectorAll('.lucid-font-option').forEach(node => node.setAttribute('aria-checked', String(node.dataset.value === prefs.font)));
    shadow.querySelectorAll('.lucid-stepper-value').forEach(node => {
      const value = prefs[node.dataset.key];
      node.textContent = node.dataset.format === 'px' ? `${value}px`
        : node.dataset.format === 'width' ? widthLabel(value) : value.toFixed(1);
    });
    shadow.querySelectorAll('.lucid-toggle input').forEach(input => { input.checked = Boolean(prefs[input.dataset.key]); });
    L.listen?.syncSettings(prefs);
  }

  function widthLabel(width) {
    if (width <= 600) return 'Narrow';
    if (width <= 720) return 'Medium';
    if (width <= 820) return 'Wide';
    return 'Widest';
  }

  // ---------------------------------------------------------------------
  // Panels

  function togglePanel(name) {
    const shadow = L.state.shadow;
    const panel = shadow?.querySelector(name === 'aa' ? '.lucid-aa-panel' : '.lucid-toc-panel');
    if (!panel) return;
    const opening = panel.hidden;
    closePanels();
    if (!opening) return;
    panel.hidden = false;
    const trigger = shadow.querySelector(name === 'aa' ? '.lucid-aa-button' : '.lucid-toc-button');
    trigger?.setAttribute('aria-expanded', 'true');
    panel.querySelector('button, input, select')?.focus();
    L.state.app.classList.add('has-panel');
  }

  function closePanels() {
    const shadow = L.state.shadow;
    if (!shadow) return false;
    let closed = false;
    shadow.querySelectorAll('.lucid-panel').forEach(panel => {
      if (!panel.hidden) {
        panel.hidden = true;
        closed = true;
      }
    });
    shadow.querySelectorAll('[aria-expanded="true"]').forEach(node => node.setAttribute('aria-expanded', 'false'));
    L.state.app?.classList.remove('has-panel');
    return closed;
  }
  L.closePanels = closePanels;

  // ---------------------------------------------------------------------
  // Contents

  function buildToc(content) {
    const headings = [...content.querySelectorAll('h2, h3')].filter(heading => heading.textContent.trim());
    const list = el('ol', { className: 'lucid-toc-list' });
    headings.forEach((heading, index) => {
      heading.id = heading.id || `lucid-section-${index}`;
      const item = button(heading.textContent.trim(), 'lucid-toc-item', () => scrollToHeading(heading.id), { 'data-target': heading.id });
      item.dataset.level = heading.tagName === 'H3' ? '3' : '2';
      list.appendChild(el('li', {}, [item]));
    });
    const rail = el('nav', { className: 'lucid-toc', attrs: { 'aria-label': 'Contents', hidden: headings.length < 2 } }, [
      el('h2', { className: 'lucid-toc-title', text: 'Contents' }),
      list,
    ]);
    return { rail, list, count: headings.length >= 2 ? headings.length : 0 };
  }

  function scrollToHeading(id) {
    const target = L.state.shadow?.getElementById?.(id) || L.state.shadow?.querySelector(`#${CSS.escape(id)}`);
    target?.scrollIntoView({ behavior: L.reducedMotion() ? 'auto' : 'smooth', block: 'start' });
    target?.setAttribute('tabindex', '-1');
    target?.focus({ preventScroll: true });
  }

  // ---------------------------------------------------------------------
  // Scroll: progress, dock tuck, active section, focus paragraph

  let lastScrollTop = 0;
  let scrollFrame = null;
  function onScroll() {
    if (scrollFrame) return;
    scrollFrame = requestAnimationFrame(() => {
      scrollFrame = null;
      const host = L.state.host;
      const shadow = L.state.shadow;
      if (!host || !shadow) return;
      const max = host.scrollHeight - host.clientHeight;
      const ratio = max > 0 ? Math.min(1, host.scrollTop / max) : 0;
      const bar = shadow.querySelector('.lucid-progress span');
      if (bar) bar.style.transform = `scaleX(${ratio})`;

      const dock = shadow.querySelector('.lucid-dock');
      const goingDown = host.scrollTop > lastScrollTop + 4;
      const goingUp = host.scrollTop < lastScrollTop - 4;
      const panelOpen = L.state.app?.classList.contains('has-panel');
      const dockFocused = dock?.contains(shadow.activeElement);
      if (dock && goingDown && host.scrollTop > 240 && !panelOpen && !dockFocused && ratio < 0.98) dock.classList.add('is-tucked');
      if (dock && (goingUp || ratio >= 0.98)) dock.classList.remove('is-tucked');
      lastScrollTop = host.scrollTop;

      updateActiveSection();
      if (L.state.prefs.focusMode) updateCurrentBlock();
    });
  }

  function updateActiveSection() {
    const shadow = L.state.shadow;
    const headings = [...shadow.querySelectorAll('.lucid-content h2, .lucid-content h3')];
    if (!headings.length) return;
    const limit = root.innerHeight * 0.3;
    let active = headings[0];
    for (const heading of headings) {
      if (heading.getBoundingClientRect().top <= limit) active = heading;
      else break;
    }
    shadow.querySelectorAll('.lucid-toc-item').forEach(item => {
      item.toggleAttribute('aria-current', item.dataset.target === active.id);
    });
  }

  function updateCurrentBlock() {
    const shadow = L.state.shadow;
    if (!shadow) return;
    const blocks = [...shadow.querySelectorAll('.lucid-content p, .lucid-content li, .lucid-content blockquote, .lucid-content h2, .lucid-content h3, .lucid-content figure')];
    const anchor = root.innerHeight * 0.4;
    let best = null;
    let bestDistance = Infinity;
    for (const block of blocks) {
      const rect = block.getBoundingClientRect();
      const distance = rect.top <= anchor && rect.bottom >= anchor ? 0 : Math.min(Math.abs(rect.top - anchor), Math.abs(rect.bottom - anchor));
      if (distance < bestDistance) {
        best = block;
        bestDistance = distance;
      }
    }
    shadow.querySelectorAll('.is-current').forEach(node => { if (node !== best) node.classList.remove('is-current'); });
    best?.classList.add('is-current');
  }

  // ---------------------------------------------------------------------
  // Simplified paragraphs: a small note above each, with Show original.

  L.markParagraph = function markParagraph(element, { flagged = false, missing = [] } = {}) {
    L.unmarkParagraph(element);
    const note = el('div', { className: `lucid-note${flagged ? ' is-flagged' : ''}`, dataset: { forIndex: element.dataset.lucidIndex || '' } });
    const text = flagged
      ? `Check this paragraph: ${missing.map(item => item.replace(/^\w+: /, '')).slice(0, 3).join(', ')} may have changed.`
      : 'Simplified';
    const toggle = button('Show original', 'lucid-note-toggle', () => toggleOriginal(element, toggle), { 'aria-pressed': 'false' });
    note.append(el('span', { text }), toggle);
    element.insertAdjacentElement('beforebegin', note);
    element.lucidNote = note;
  };

  L.unmarkParagraph = function unmarkParagraph(element) {
    element.lucidNote?.remove();
    element.lucidNote = null;
    element.classList.remove('is-showing-original');
  };

  function toggleOriginal(element, toggle) {
    const showingOriginal = element.classList.toggle('is-showing-original');
    if (showingOriginal) {
      element.dataset.lucidSimplified = element.textContent;
      element.textContent = element.dataset.lucidOriginal;
    } else {
      element.textContent = element.dataset.lucidSimplified || element.textContent;
    }
    toggle.textContent = showingOriginal ? 'Show simplified' : 'Show original';
    toggle.setAttribute('aria-pressed', String(showingOriginal));
  }

  function handleContentClick(event) {
    const link = event.target.closest?.('a[href]');
    if (link && link.getAttribute('href').startsWith('#')) {
      event.preventDefault();
      const id = decodeURIComponent(link.getAttribute('href').slice(1));
      if (id) scrollToHeading(id);
    }
  }
})(typeof self !== 'undefined' ? self : globalThis);
