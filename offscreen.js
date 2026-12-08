// Lucid offscreen document.
// AI API names vary by Chrome channel, so the adapter supports both the
// built-in `ai` namespace and the newer global LanguageModel surface.

let aiSession = null;
let aiSessionKind = null;
const LANGUAGE_MODEL_OPTIONS = {
  expectedInputs: [{ type: 'text', languages: ['en'] }],
  expectedOutputs: [{ type: 'text', languages: ['en'] }],
};
const SUMMARIZER_OPTIONS = {
  type: 'key-points',
  format: 'markdown',
  length: 'medium',
  expectedInputLanguages: ['en'],
  outputLanguage: 'en',
};

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  switch (message.type) {
    case 'GET_AI_AVAILABILITY':
      handleAIAvailability(sendResponse);
      return true;
    case 'INIT_AI_SESSION':
      handleInitSession(message, sendResponse);
      return true;
    case 'SIMPLIFY_CHUNK':
      handleSimplifyChunk(message, sendResponse);
      return true;
    case 'DESTROY_AI_SESSION':
      handleDestroySession(sendResponse);
      return true;
    case 'RENDER_DIAGRAM_OFFSCREEN':
      handleRenderDiagram(message, sendResponse);
      return true;
    case 'SUMMARIZE_OFFSCREEN':
      handleSummarize(message, sendResponse);
      return true;
    default:
      return false;
  }
});

async function handleRenderDiagram(message, sendResponse) {
  try {
    if (!self.mermaid) throw new Error('Mermaid is unavailable in the offscreen document.');
    self.mermaid.initialize({ startOnLoad: false, securityLevel: 'strict', htmlLabels: false });
    const rendered = await self.mermaid.render(message.id, message.source);
    sendResponse({ success: true, svg: rendered.svg });
  } catch (error) {
    sendResponse({ success: false, error: error.message });
  }
}

function getLanguageModel() {
  return self.ai?.languageModel || self.LanguageModel || null;
}

function getRewriter() {
  return self.ai?.rewriter || self.Rewriter || null;
}

function getSummarizer() {
  return self.ai?.summarizer || self.Summarizer || null;
}

// Current Chrome takes the system prompt through initialPrompts. Older
// builds only understood systemPrompt, so retry with it if needed.
async function createLanguageModelSession(languageModel, systemText, monitor) {
  try {
    return await languageModel.create({
      ...LANGUAGE_MODEL_OPTIONS,
      initialPrompts: [{ role: 'system', content: systemText }],
      monitor,
    });
  } catch (error) {
    if (!/initialPrompts|system/i.test(String(error?.message))) throw error;
    return languageModel.create({ ...LANGUAGE_MODEL_OPTIONS, systemPrompt: systemText, monitor });
  }
}

async function getAvailability(api, options) {
  if (!api) return 'unavailable';
  if (typeof api.availability !== 'function') return 'available';
  try { return await api.availability(options); } catch { return 'unavailable'; }
}

async function handleAIAvailability(sendResponse) {
  const languageModel = getLanguageModel();
  const rewriter = getRewriter();
  sendResponse({ availability: {
    languageModel: !!languageModel,
    rewriter: !!rewriter,
    languageModelState: await getAvailability(languageModel, LANGUAGE_MODEL_OPTIONS),
    rewriterState: await getAvailability(rewriter),
    summarizer: !!getSummarizer(),
    summarizerState: await getAvailability(getSummarizer(), SUMMARIZER_OPTIONS),
  }});
}

async function handleInitSession(message, sendResponse) {
  try {
    await handleDestroySession();
    const languageModel = getLanguageModel();
    const rewriter = getRewriter();
    const languageModelState = await getAvailability(languageModel, LANGUAGE_MODEL_OPTIONS);
    const rewriterState = await getAvailability(rewriter);

    if (languageModel && languageModelState !== 'unavailable') {
      aiSession = await createLanguageModelSession(
        languageModel,
        `${readingInstruction(message.readingLevel)} Preserve every name, number, date, quote, and qualifier. Return only the rewritten text.`,
        createDownloadMonitor(message.requestId),
      );
      aiSessionKind = 'languageModel';
    } else if (rewriter && rewriterState !== 'unavailable') {
      aiSession = await rewriter.create({
        tone: message.readingLevel === 'detailed' ? 'more-formal' : 'more-casual',
        monitor: createDownloadMonitor(message.requestId),
      });
      aiSessionKind = 'rewriter';
    } else {
      throw new Error('On-device AI is unavailable on this device.');
    }
    sendResponse({ success: true, state: languageModelState !== 'unavailable' ? languageModelState : rewriterState });
  } catch (error) {
    aiSession = null;
    aiSessionKind = null;
    sendResponse({ success: false, error: friendlyAIError(error) });
  }
}

async function handleSimplifyChunk(message, sendResponse) {
  if (!aiSession) {
    sendResponse({ success: false, error: 'No active AI session.' });
    return;
  }
  try {
    const context = Array.isArray(message.context) && message.context.length
      ? `Previous simplified context (do not repeat it):\n${message.context.join('\n\n')}\n\n`
      : '';
    const prompt = `${context}${readingInstruction(message.readingLevel)} Preserve all entities and qualifiers.\n\nParagraph:\n${message.text}`;
    const result = aiSessionKind === 'languageModel'
      ? await aiSession.prompt(prompt)
      : await aiSession.rewrite(message.text);
    sendResponse({ success: true, result: String(result || '').trim() });
  } catch (error) {
    sendResponse({ success: false, error: friendlyAIError(error) });
  }
}

function readingInstruction(readingLevel) {
  return readingLevel === 'detailed'
    ? 'Rewrite for a curious reader and add only brief explanations directly supported by the paragraph.'
    : 'Simplify this paragraph to approximately a grade 5–6 reading level.';
}

function createDownloadMonitor(requestId) {
  return monitor => {
    monitor.addEventListener('downloadprogress', event => {
      chrome.runtime.sendMessage({
        type: 'AI_DOWNLOAD_PROGRESS',
        requestId,
        loaded: event.loaded,
      }).catch(() => {});
    });
  };
}

function handleDestroySession(sendResponse) {
  if (aiSession?.destroy) aiSession.destroy();
  aiSession = null;
  aiSessionKind = null;
  if (sendResponse) sendResponse({ success: true });
}

async function handleSummarize(message, sendResponse) {
  const monitor = createDownloadMonitor(message.requestId);
  let session = null;
  try {
    const summarizer = getSummarizer();
    if (summarizer && await getAvailability(summarizer, SUMMARIZER_OPTIONS) !== 'unavailable') {
      session = await summarizer.create({
        ...SUMMARIZER_OPTIONS,
        sharedContext: message.title ? `An article titled "${message.title}".` : undefined,
        monitor,
      });
      const summary = await session.summarize(message.text);
      sendResponse({ success: true, summary: String(summary || '').trim() });
      return;
    }
    const languageModel = getLanguageModel();
    if (!languageModel || await getAvailability(languageModel, LANGUAGE_MODEL_OPTIONS) === 'unavailable') {
      throw new Error('On-device summaries are unavailable on this device.');
    }
    session = await createLanguageModelSession(
      languageModel,
      'You summarise articles faithfully. Use only facts stated in the article.',
      monitor,
    );
    const summary = await session.prompt(
      `List the 3 to 6 most important points of this article. Write each as one short line starting with "- ". Keep names, numbers, and dates exactly as written.\n\n${message.text}`,
    );
    sendResponse({ success: true, summary: String(summary || '').trim() });
  } catch (error) {
    sendResponse({ success: false, error: friendlyAIError(error) });
  } finally {
    session?.destroy?.();
  }
}

function friendlyAIError(error) {
  const text = String(error?.message || error);
  if (/quota|too large|input is too long/i.test(text)) return 'This article is too long for the on-device model. Try a shorter page or cloud mode.';
  if (/user activation|gesture/i.test(text)) return 'The on-device model needs to be downloaded first. Open Lucid Settings → AI & Privacy and choose Download model.';
  return text;
}
