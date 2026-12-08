// Lucid selection card: "Simplify with Lucid" from the right-click menu.
// Shows a plain-language version of the selected text beside the selection.
(function lucidSelection(root) {
  const L = root.Lucid;
  if (!L || L.selection) return;
  const { el, button } = L;

  let host = null;
  let outsideHandler = null;
  let keyHandler = null;

  function anchorRect() {
    const selection = root.getSelection?.();
    if (selection && selection.rangeCount) {
      const rect = selection.getRangeAt(0).getBoundingClientRect();
      if (rect.width || rect.height) return rect;
    }
    return { left: root.innerWidth / 2 - 180, right: root.innerWidth / 2 + 180, top: 96, bottom: 96, width: 360, height: 0 };
  }

  function close() {
    host?.remove();
    host = null;
    if (outsideHandler) document.removeEventListener('pointerdown', outsideHandler, true);
    if (keyHandler) document.removeEventListener('keydown', keyHandler, true);
    outsideHandler = null;
    keyHandler = null;
  }

  async function open(text) {
    close();
    const selectedText = String(text || '').trim();
    if (!selectedText) return;
    L.ensureFonts();

    host = document.createElement('div');
    host.id = 'lucid-selection-host';
    const rect = anchorRect();
    const width = Math.min(380, root.innerWidth - 24);
    const left = Math.max(12, Math.min(rect.left + rect.width / 2 - width / 2, root.innerWidth - width - 12));
    const below = rect.bottom + 12;
    const placeAbove = below + 260 > root.innerHeight && rect.top > 280;
    host.style.cssText = `position:fixed;z-index:2147483647;left:${left}px;width:${width}px;${placeAbove ? `bottom:${root.innerHeight - rect.top + 12}px` : `top:${Math.min(below, root.innerHeight - 120)}px`};`;
    const shadow = host.attachShadow({ mode: 'closed' });
    const style = el('link', { attrs: { rel: 'stylesheet', href: root.chrome.runtime.getURL('styles/reader-view.css') } });
    const prefs = L.state.prefs;

    const body = el('div', { className: 'lucid-popover-body' }, [
      el('div', { className: 'lucid-skeleton', attrs: { 'aria-hidden': 'true' } }, [el('span'), el('span'), el('span')]),
    ]);
    const mode = el('span', { className: 'lucid-processing-indicator lucid-local', text: 'On-device' });
    const copyButton = button('Copy', 'lucid-popover-action', async () => {
      try {
        await navigator.clipboard.writeText(body.textContent.trim());
        copyButton.textContent = 'Copied';
      } catch {
        copyButton.textContent = 'Copy failed';
      }
      setTimeout(() => { copyButton.textContent = 'Copy'; }, 1600);
    });
    copyButton.disabled = true;
    const closeButton = button('Close', 'lucid-popover-action', close);
    const card = el('div', {
      className: 'lucid-app lucid-popover',
      dataset: { theme: prefs.theme, font: prefs.font },
      attrs: { role: 'dialog', 'aria-label': 'Simplified text', tabindex: '-1' },
    }, [
      el('div', { className: 'lucid-popover-head' }, [el('span', { className: 'lucid-popover-title', text: 'In plain words' }), mode]),
      body,
      el('div', { className: 'lucid-popover-actions' }, [copyButton, closeButton]),
    ]);
    shadow.append(style, card);
    document.documentElement.appendChild(host);
    card.focus({ preventScroll: true });

    outsideHandler = event => { if (!event.composedPath().includes(host)) close(); };
    keyHandler = event => { if (event.key === 'Escape') { event.stopPropagation(); close(); } };
    document.addEventListener('pointerdown', outsideHandler, true);
    document.addEventListener('keydown', keyHandler, true);

    try {
      const response = await root.chrome.runtime.sendMessage({ type: 'SIMPLIFY_TEXT', text: selectedText, readingLevel: 'simpler' });
      if (!host) return;
      if (response?.mode === 'cloud') {
        mode.className = 'lucid-processing-indicator lucid-cloud';
        mode.textContent = 'Cloud';
        mode.title = 'This text was sent to your chosen cloud provider.';
      }
      if (!response?.success) throw new Error(response?.error || 'Lucid couldn’t simplify this text.');
      const result = String(response.result || '').trim();
      const check = root.checkPreservation(selectedText, result);
      const children = [el('p', { className: 'lucid-popover-text', text: result })];
      if (!check.passed) {
        children.push(el('p', {
          className: 'lucid-popover-warning',
          text: `Check against the original: ${check.missing.map(item => item.replace(/^\w+: /, '')).slice(0, 3).join(', ')} may have changed.`,
        }));
      }
      if (selectedText.length >= 4000) {
        children.push(el('p', { className: 'lucid-popover-note', text: 'Only the first 4,000 characters were simplified.' }));
      }
      body.replaceChildren(...children);
      copyButton.disabled = false;
    } catch (error) {
      if (!host) return;
      body.replaceChildren(el('p', { className: 'lucid-popover-error', text: error.message }));
    }
  }

  L.selection = { open, close };
})(typeof self !== 'undefined' ? self : globalThis);
