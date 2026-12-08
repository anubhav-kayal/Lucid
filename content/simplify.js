// Lucid simplification: paragraph rewriting, streaming progress, reading
// levels, model download progress and the Key points summary.
(function lucidSimplify(root) {
  const L = root.Lucid;
  if (!L || L.simplifyModule) return;
  L.simplifyModule = true;
  const { el } = L;

  const SUMMARY_INPUT_LIMIT = 12000;
  let simplificationState = 'original';
  let simplificationRequestId = null;

  L.getSimplificationState = () => simplificationState;

  function contentParagraphs(container) {
    return [...container.querySelectorAll('.lucid-content p')]
      .map((element, index) => ({ index, text: (element.dataset.lucidOriginal || element.textContent).trim(), element }))
      .filter(item => item.text.length > 0);
  }

  function explainUnavailable(container) {
    L.showStatus(container,
      'On-device AI isn’t available on this device, so Lucid can’t rewrite text here. You can still read, listen and see diagrams, or use your own cloud AI key.',
      'warn', { label: 'Open AI settings', onClick: () => L.openSettings('ai') });
  }

  L.simplifyArticle = async function simplifyArticle(container, button, readingLevel = 'simpler') {
    if (simplificationState === 'loading') return;
    if (L.state.aiUnavailable && L.state.processingConfig.mode !== 'cloud') {
      explainUnavailable(container);
      const select = L.state.shadow?.querySelector('.lucid-reading-level');
      if (select) select.value = 'original';
      return;
    }
    const paragraphs = contentParagraphs(container);
    if (!paragraphs.length) return;
    paragraphs.forEach(({ index, element }) => {
      element.dataset.lucidIndex = String(index);
      element.dataset.lucidOriginal = element.dataset.lucidOriginal || element.textContent;
      if (element.classList.contains('is-showing-original') || element.lucidNote) {
        element.textContent = element.dataset.lucidOriginal;
        L.unmarkParagraph(element);
      }
      element.classList.remove('lucid-simplified', 'lucid-simplified-flagged');
    });
    const chunks = paragraphs.filter(({ text }) => shouldSimplifyParagraph(text));

    simplificationState = 'loading';
    simplificationRequestId = L.newRequestId();
    button.disabled = true;
    L.setButtonLabel(button, 'Preparing…');
    chunks.forEach(({ element }) => element.classList.add('lucid-simplifying'));

    if (!chunks.length) {
      simplificationState = 'simplified';
      button.disabled = false;
      L.setButtonLabel(button, 'Simplify');
      L.showStatus(container, 'These paragraphs are already short and plain, so there was nothing to simplify.');
      return;
    }

    try {
      const contentText = paragraphs.map(item => item.text).join('\n\n');
      const contentHash = await L.hashText(contentText);
      const config = L.state.processingConfig;
      const response = await root.chrome.runtime.sendMessage({
        type: 'SIMPLIFY_ARTICLE',
        requestId: simplificationRequestId,
        cacheKey: `${location.href}|${contentHash}|${config.cacheScope || config.mode}|${readingLevel}`,
        chunks: chunks.map(({ index, text }) => ({ index, text })),
        totalChunks: chunks.length,
        readingLevel,
      });
      if (!response?.success) throw new Error(response?.error || 'Simplification is unavailable.');
      L.setButtonLabel(button, 'Simplifying…');
    } catch (error) {
      simplificationState = 'original';
      button.disabled = false;
      L.setButtonLabel(button, 'Simplify');
      chunks.forEach(({ element }) => element.classList.remove('lucid-simplifying'));
      L.showStatus(container, error.message, 'error');
    }
  };

  L.updateSimplifyAvailability = async function updateSimplifyAvailability(container, button, privacy) {
    try {
      L.state.processingConfig = await root.chrome.runtime.sendMessage({ type: 'GET_PROCESSING_CONFIG' }) || { mode: 'local', cacheScope: 'local' };
      updateProcessingIndicator(container, privacy);
      const config = L.state.processingConfig;
      if (config.mode === 'blocked') {
        button.disabled = true;
        L.setButtonLabel(button, 'Cloud blocked');
        button.title = config.reason;
        L.showStatus(container, config.reason, 'error');
        return;
      }
      if (config.mode !== 'cloud') {
        const response = await root.chrome.runtime.sendMessage({ type: 'CHECK_AI_AVAILABILITY' });
        const availability = response?.availability || {};
        L.state.availability = availability;
        const states = [availability.languageModelState, availability.rewriterState].filter(Boolean);
        const state = states.find(value => value === 'available')
          || states.find(value => value !== 'unavailable') || 'unavailable';
        L.state.aiUnavailable = state === 'unavailable';
        if (state === 'unavailable') {
          button.title = 'On-device AI isn’t available on this device.';
          return;
        }
        if (state === 'downloadable') {
          L.setButtonLabel(button, 'Download & simplify');
          button.title = 'Chrome downloads the on-device model once, then everything runs locally.';
        } else if (state === 'downloading') {
          L.showStatus(container, 'Chrome is downloading the on-device model. Simplify will start once it’s ready.');
        }
      }
      if (L.state.pendingAutoLevel) {
        const level = L.state.pendingAutoLevel;
        L.state.pendingAutoLevel = null;
        L.simplifyArticle(container, button, level);
      }
    } catch {
      L.state.aiUnavailable = true;
    }
  };

  function updateProcessingIndicator(container, privacy) {
    const config = L.state.processingConfig;
    if (config.mode === 'cloud') {
      privacy.className = 'lucid-processing-indicator lucid-cloud';
      privacy.textContent = `Cloud: ${config.providerLabel || config.provider}`;
      privacy.title = `Text you simplify on this site is sent to ${config.providerLabel || config.provider}.`;
      L.showStatus(container, `Cloud mode is on for this site. Text you simplify is sent to ${config.providerLabel || config.provider}.`, 'cloud');
    } else {
      privacy.className = 'lucid-processing-indicator lucid-local';
      privacy.textContent = 'On-device';
      privacy.title = 'Text stays on this device.';
      if (config.reason) L.showStatus(container, config.reason);
    }
  }

  L.changeReadingLevel = function changeReadingLevel(container, button, select) {
    if (simplificationState === 'loading') {
      L.cancelSimplification();
    }
    if (select.value === 'original') {
      container.querySelectorAll('.lucid-content p').forEach(element => {
        if (element.dataset.lucidOriginal) element.textContent = element.dataset.lucidOriginal;
        element.classList.remove('lucid-simplified', 'lucid-simplified-flagged', 'lucid-simplifying');
        L.unmarkParagraph(element);
      });
      simplificationState = 'original';
      button.disabled = false;
      L.setButtonLabel(button, 'Simplify');
      L.showStatus(container, 'Showing the original text.');
      return;
    }
    L.simplifyArticle(container, button, select.value);
  };

  function shouldSimplifyParagraph(text) {
    const words = text.split(/\s+/).filter(Boolean);
    if (text.length < 80 || words.length < 12) return false;
    if (/^```|^\$\s|^\d+[.)]\s/.test(text)) return false;
    return words.some(word => word.replace(/[^A-Za-z]/g, '').length >= 10);
  }
  L.shouldSimplifyParagraph = shouldSimplifyParagraph;

  L.cancelSimplification = function cancelSimplification() {
    if (simplificationState !== 'loading' || !simplificationRequestId) return;
    root.chrome.runtime.sendMessage({ type: 'CANCEL_SIMPLIFICATION', requestId: simplificationRequestId })?.catch?.(() => {});
    L.state.shadow?.querySelectorAll('.lucid-simplifying').forEach(element => element.classList.remove('lucid-simplifying'));
    simplificationState = 'original';
    simplificationRequestId = null;
  };

  function readerContainer() {
    return L.state.shadow?.querySelector('.lucid-reader');
  }

  L.handleProgress = function handleProgress(message) {
    const shadow = L.state.shadow;
    if (!shadow || message.requestId !== simplificationRequestId) return;
    const container = readerContainer();
    const button = shadow.querySelector('.lucid-simplify');

    if (message.error) {
      if (container) L.showStatus(container, message.error, 'error');
      simplificationState = 'original';
      simplificationRequestId = null;
      if (button) { button.disabled = false; L.setButtonLabel(button, 'Try again'); }
      shadow.querySelectorAll('.lucid-simplifying').forEach(element => element.classList.remove('lucid-simplifying'));
      shadow.querySelector('.lucid-download-progress')?.remove();
      return;
    }
    if (message.phase === 'download') {
      if (container) showDownloadProgress(container, message.loaded || 0);
      return;
    }
    if (message.phase === 'ready') {
      if (container) L.showStatus(container, 'Model ready. Simplifying your article…');
      shadow.querySelector('.lucid-download-progress')?.remove();
      return;
    }
    if (message.processed && message.total && container) {
      L.showStatus(container, `Simplifying paragraph ${message.processed} of ${message.total}…`);
    }
    if (message.index !== undefined) renderSimplifiedParagraph(message);

    if (message.done) {
      simplificationState = 'simplified';
      simplificationRequestId = null;
      shadow.querySelectorAll('.lucid-simplifying').forEach(element => element.classList.remove('lucid-simplifying'));
      if (button) {
        button.disabled = false;
        const level = shadow.querySelector('.lucid-reading-level')?.value;
        L.setButtonLabel(button, level === 'detailed' ? 'Expanded' : 'Simplified');
      }
      const flagged = shadow.querySelectorAll('.lucid-simplified-flagged').length;
      if (container) {
        L.showStatus(container, flagged
          ? `Done. ${flagged} paragraph${flagged === 1 ? '' : 's'} may have changed a name or number. Check the highlighted notes.`
          : 'Done. Use Show original on any paragraph to compare.', flagged ? 'warn' : 'info');
      }
    }
  };

  function renderSimplifiedParagraph(message) {
    const element = L.state.shadow.querySelector(`.lucid-content p[data-lucid-index="${message.index}"]`);
    if (!element) return;
    const original = element.dataset.lucidOriginal || element.textContent;
    element.dataset.lucidOriginal = original;
    const result = String(message.result || '').trim();
    if (!result) return;
    const verification = root.checkPreservation(original, result);
    element.textContent = result;
    element.classList.remove('lucid-simplifying');
    element.classList.add(verification.passed ? 'lucid-simplified' : 'lucid-simplified-flagged');
    L.markParagraph(element, { flagged: !verification.passed, missing: verification.missing });
  }

  function showDownloadProgress(container, loaded) {
    let progress = container.querySelector('.lucid-download-progress');
    if (!progress) {
      progress = el('progress', { className: 'lucid-download-progress', attrs: { 'aria-label': 'Model download' } });
      progress.max = 1;
      container.querySelector('.lucid-header').appendChild(progress);
    }
    progress.value = loaded;
    L.showStatus(container, `Downloading the on-device model: ${Math.round(loaded * 100)}%. This happens once.`);
  }

  // ---------------------------------------------------------------------
  // Key points

  L.toggleSummary = async function toggleSummary(container, button) {
    const section = container.querySelector('.lucid-summary');
    if (!section) return;
    if (!section.hidden && section.dataset.state === 'ready') {
      section.hidden = true;
      button.setAttribute('aria-pressed', 'false');
      return;
    }
    if (section.dataset.state === 'ready') {
      section.hidden = false;
      button.setAttribute('aria-pressed', 'true');
      section.scrollIntoView({ behavior: L.reducedMotion() ? 'auto' : 'smooth', block: 'start' });
      return;
    }
    if (section.dataset.state === 'loading') return;
    if (L.state.aiUnavailable && L.state.processingConfig.mode !== 'cloud') {
      explainUnavailable(container);
      return;
    }

    const fullText = [...container.querySelectorAll('.lucid-content p, .lucid-content li')]
      .map(node => (node.dataset.lucidOriginal || node.textContent).trim()).filter(Boolean).join('\n\n');
    const truncated = fullText.length > SUMMARY_INPUT_LIMIT;
    const text = truncated ? fullText.slice(0, SUMMARY_INPUT_LIMIT) : fullText;

    section.dataset.state = 'loading';
    section.hidden = false;
    section.replaceChildren(
      el('h2', { className: 'lucid-summary-title', text: 'Key points' }),
      el('div', { className: 'lucid-skeleton', attrs: { 'aria-hidden': 'true' } }, [el('span'), el('span'), el('span')]),
      el('p', { className: 'lucid-summary-note', text: 'Reading the article…' }),
    );
    button.setAttribute('aria-pressed', 'true');
    button.disabled = true;

    try {
      const response = await root.chrome.runtime.sendMessage({
        type: 'SUMMARIZE_ARTICLE',
        requestId: L.newRequestId(),
        cacheKey: `${location.href}|${await L.hashText(text)}`,
        title: L.state.article?.title || document.title,
        text,
      });
      if (!response?.success) throw new Error(response?.error || 'A summary couldn’t be created.');
      renderSummary(section, response, text, truncated);
      section.dataset.state = 'ready';
    } catch (error) {
      section.dataset.state = '';
      section.replaceChildren(
        el('h2', { className: 'lucid-summary-title', text: 'Key points' }),
        el('p', { className: 'lucid-summary-error', text: error.message }),
      );
      button.setAttribute('aria-pressed', 'false');
    } finally {
      button.disabled = false;
    }
  };

  function renderSummary(section, response, sourceText, truncated) {
    const points = String(response.summary || '')
      .split('\n')
      .map(line => line.replace(/^\s*(?:[-*•]|\d+[.)])\s*/, '').replace(/\*\*(.+?)\*\*/g, '$1').trim())
      .filter(line => line.length > 2);
    const grounding = root.checkGrounding(sourceText, points.join('\n'));
    const list = el('ul', { className: 'lucid-summary-list' }, points.map(point => el('li', { text: point })));
    const source = response.source === 'on-device' ? 'Gemini Nano on this device' : (L.state.processingConfig.providerLabel || response.source);
    const notes = [el('p', {
      className: 'lucid-summary-note',
      text: `Written by ${source}${truncated ? ' from the first part of the article' : ''}. Check important details against the text.`,
    })];
    if (!grounding.passed) {
      notes.unshift(el('p', {
        className: 'lucid-summary-warning',
        text: `These details don’t appear in the article: ${grounding.unsupported.map(item => item.replace(/^\w+: /, '')).slice(0, 4).join(', ')}.`,
      }));
    }
    section.replaceChildren(el('h2', { className: 'lucid-summary-title', text: 'Key points' }), list, ...notes);
  }
})(typeof self !== 'undefined' ? self : globalThis);
