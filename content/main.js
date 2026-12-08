// Lucid content entry point: message routing. Loaded last.
(function lucidMain(root) {
  const L = root.Lucid;
  if (!L || L.ready) return;

  function toggleReaderView(sendResponse) {
    if (L.state.active) {
      L.exitReader();
      sendResponse({ active: false });
      return;
    }

    let article;
    try {
      article = L.extractArticle();
    } catch (error) {
      L.renderNotSimplifiable('Lucid couldn’t read this page');
      L.state.active = true;
      L.notifyReaderState(true);
      sendResponse({ active: true, notSimplifiable: true, error: error.message });
      return;
    }

    L.state.active = true;
    L.notifyReaderState(true);
    if (!L.isReadable(article)) {
      L.renderNotSimplifiable();
      sendResponse({ active: true, notSimplifiable: true });
      return;
    }
    L.resetDiagrams?.();
    L.renderReaderView(article);
    sendResponse({ active: true, title: article.title });
  }

  function pageInfo() {
    let article = null;
    try {
      article = L.state.lastExtraction?.url === location.href ? L.state.lastExtraction.article : L.extractArticle();
    } catch {
      article = null;
    }
    const readable = L.isReadable(article);
    const words = readable ? L.wordCount(article.textContent) : 0;
    return {
      active: L.state.active,
      readable,
      title: article?.title || document.title,
      site: article?.siteName || location.hostname.replace(/^www\./, ''),
      minutes: readable ? L.readingMinutes(words) : 0,
      words,
    };
  }

  root.chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    switch (message.type) {
      case 'TOGGLE_READER_VIEW':
        toggleReaderView(sendResponse);
        return false;
      case 'GET_READER_STATE':
        sendResponse({ active: L.state.active });
        return false;
      case 'EXIT_READER_VIEW':
        L.exitReader(sendResponse);
        return false;
      case 'GET_PAGE_INFO':
        sendResponse(pageInfo());
        return false;
      case 'SIMPLIFY_SELECTION':
        L.selection.open(message.text);
        sendResponse({ success: true });
        return false;
      case 'SIMPLIFICATION_PROGRESS':
        L.handleProgress(message);
        return false;
      default:
        return false;
    }
  });

  root.addEventListener('pagehide', () => L.cancelSimplification?.());
  L.ready = true;
})(typeof self !== 'undefined' ? self : globalThis);
