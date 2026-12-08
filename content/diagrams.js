// Lucid diagrams: local heuristics pick process, comparison and timeline
// passages; Mermaid renders them in the offscreen document.
(function lucidDiagrams(root) {
  const L = root.Lucid;
  if (!L || L.diagramModule) return;
  L.diagramModule = true;
  const { el } = L;

  const CAPTIONS = {
    flowchart: 'Steps described in the paragraph above',
    comparison: 'Comparison described in the paragraph above',
    timeline: 'Timeline of dates in the paragraph above',
  };
  let rendered = false;

  L.renderArticleDiagrams = async function renderArticleDiagrams(container, button) {
    const existing = container.querySelectorAll('.lucid-diagram');
    if (rendered && existing.length) {
      const hide = !existing[0].hidden;
      existing.forEach(node => { node.hidden = hide; });
      L.setButtonLabel(button, hide ? 'Diagrams' : 'Hide diagrams');
      button.setAttribute('aria-pressed', String(!hide));
      return;
    }
    const candidates = [...container.querySelectorAll('.lucid-content p, .lucid-content li')]
      .map(element => ({ element, text: element.dataset.lucidOriginal || element.textContent }))
      .filter(item => root.LucidDiagram?.generate(item.text));
    if (!candidates.length) {
      L.toast('No steps, comparisons or timelines found in this article.');
      return;
    }
    button.disabled = true;
    L.setButtonLabel(button, 'Drawing…');
    let count = 0;
    try {
      for (const [index, candidate] of candidates.entries()) {
        const cacheKey = `diagram:v2:${await L.hashText(candidate.text)}`;
        const cached = await readDiagramCache(cacheKey);
        const source = cached?.source || root.LucidDiagram.generate(candidate.text);
        if (!root.LucidDiagram.valid(source)) continue;
        const type = root.LucidDiagram.typeFor(candidate.text) || 'flowchart';
        const target = el('div', { className: 'lucid-diagram-canvas', attrs: { id: `lucid-diagram-${Date.now()}-${index}` } });
        const figure = el('figure', {
          className: 'lucid-diagram',
          attrs: { role: 'img', 'aria-label': `${CAPTIONS[type] || CAPTIONS.flowchart}.` },
        }, [target, el('figcaption', { text: CAPTIONS[type] || CAPTIONS.flowchart })]);
        candidate.element.insertAdjacentElement('afterend', figure);
        try {
          const result = cached || await root.chrome.runtime.sendMessage({ type: 'RENDER_DIAGRAM', id: target.id, source });
          if (!result?.success && !cached) throw new Error(result?.error || 'Mermaid render failed.');
          // Mermaid runs with securityLevel "strict" and htmlLabels off; the
          // SVG is parsed as an inert document before being inserted.
          const svg = new DOMParser().parseFromString(cached?.svg || result.svg, 'image/svg+xml').documentElement;
          svg.querySelectorAll('script, foreignObject').forEach(node => node.remove());
          target.appendChild(document.importNode(svg, true));
          if (!cached) await writeDiagramCache(cacheKey, { source, svg: result.svg });
          count += 1;
        } catch {
          figure.remove();
        }
      }
      rendered = count > 0;
      L.setButtonLabel(button, rendered ? 'Hide diagrams' : 'Diagrams');
      button.setAttribute('aria-pressed', String(rendered));
      L.toast(rendered ? `Added ${count} diagram${count === 1 ? '' : 's'}.` : 'Diagrams couldn’t be drawn for this article.');
    } catch {
      L.setButtonLabel(button, 'Diagrams');
      L.toast('Diagrams are unavailable in this browser.', 'error');
    } finally {
      button.disabled = false;
    }
  };

  L.resetDiagrams = () => { rendered = false; };

  async function readDiagramCache(key) {
    try {
      const result = await root.chrome.storage.local.get('diagramCache');
      return result.diagramCache?.[key] || null;
    } catch { return null; }
  }

  async function writeDiagramCache(key, value) {
    try {
      const result = await root.chrome.storage.local.get('diagramCache');
      const cache = { ...(result.diagramCache || {}), [key]: { ...value, updatedAt: Date.now() } };
      const entries = Object.entries(cache).sort(([, a], [, b]) => b.updatedAt - a.updatedAt).slice(0, 50);
      await root.chrome.storage.local.set({ diagramCache: Object.fromEntries(entries) });
    } catch {
      // Diagrams still work when storage is unavailable.
    }
  }
})(typeof self !== 'undefined' ? self : globalThis);
