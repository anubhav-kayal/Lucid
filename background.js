// Lucid background service worker.
// Injects the reader on demand, routes AI jobs to the offscreen document or an
// opted-in cloud provider, and handles install/update lifecycle.

importScripts('lib/content-files.js', 'lib/semver.js');

const OFFSCREEN_PATH = 'offscreen.html';
const CACHE_KEY = 'simplificationCache';
const SUMMARY_CACHE_KEY = 'summaryCache';
const UPDATE_KEY = 'updateInfo';
const WHATS_NEW_KEY = 'whatsNew';
const MAX_CACHE_ENTRIES = 100;
const MAX_CACHE_BYTES = 10 * 1024 * 1024;
const MAX_SELECTION_CHARS = 4000;
const UPDATE_ALARM = 'lucid-update-check';
const RELEASES_API = 'https://api.github.com/repos/anubhav-kayal/Lucid/releases?per_page=10';
const GUIDE_URL = 'https://anubhav-kayal.github.io/Lucid/guide';
const activeJobs = new Map();
let offscreenDocumentReady = false;

const SENSITIVE_HOST_PARTS = ['bank', 'health', 'mail', 'finance', 'medical'];
const PROVIDERS = {
  anthropic: { label: 'Anthropic', model: 'claude-haiku-5-5', origin: 'https://api.anthropic.com/*' },
  openai: { label: 'OpenAI', model: 'gpt-4.1-mini', origin: 'https://api.openai.com/*' },
  gemini: { label: 'Google Gemini', model: 'gemini-2.5-flash', origin: 'https://generativelanguage.googleapis.com/*' },
};

// ---------------------------------------------------------------------------
// Injection and reader toggling

async function ensureInjected(tabId) {
  const [probe] = await chrome.scripting.executeScript({
    target: { tabId },
    func: () => Boolean(self.Lucid && self.Lucid.ready),
  });
  if (probe?.result) return;
  await chrome.scripting.executeScript({ target: { tabId }, files: self.LUCID_CONTENT_FILES });
}

async function sendToTab(tabId, message) {
  try {
    await ensureInjected(tabId);
  } catch (error) {
    throw new Error(friendlyInjectionError(error));
  }
  return chrome.tabs.sendMessage(tabId, message);
}

function friendlyInjectionError(error) {
  const text = String(error?.message || error);
  if (/cannot be scripted|chrome:\/\/|chrome-extension|webstore|Cannot access/i.test(text)) {
    return 'Lucid can’t run on browser pages or the Chrome Web Store. Open an article to read it with Lucid.';
  }
  return text;
}

async function setReaderBadge(tabId, active) {
  if (!chrome.action || tabId === undefined) return;
  try {
    // null clears the tab override so the global badge (update/new) shows again.
    await chrome.action.setBadgeText({ tabId, text: active ? 'ON' : null });
    if (active) await chrome.action.setBadgeBackgroundColor({ tabId, color: '#2f6947' });
  } catch {
    // The tab may already be gone.
  }
}

// ---------------------------------------------------------------------------
// Messaging

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  switch (message.type) {
    case 'CHECK_AI_AVAILABILITY':
      handleAIAvailabilityCheck(sendResponse);
      return true;
    case 'SIMPLIFY_ARTICLE': {
      const tabId = sender.tab?.id;
      if (tabId === undefined) {
        sendResponse({ success: false, error: 'No active tab for simplification.' });
        return false;
      }
      startArticleSimplification({ ...message, pageUrl: sender.tab?.url }, tabId, sendResponse);
      return true;
    }
    case 'SUMMARIZE_ARTICLE':
      respond(sendResponse, summarizeArticle({ ...message, pageUrl: sender.tab?.url }, sender.tab?.id));
      return true;
    case 'SIMPLIFY_TEXT':
      respond(sendResponse, simplifySelection({ ...message, pageUrl: sender.tab?.url }, sender.tab?.id));
      return true;
    case 'GET_PROCESSING_CONFIG':
      getProcessingConfig(sender.tab?.url || message.url)
        .then(({ apiKey, ...config }) => sendResponse(config))
        .catch(error => sendResponse({ mode: 'local', error: error.message }));
      return true;
    case 'RENDER_DIAGRAM':
      renderDiagram(message, sendResponse);
      return true;
    case 'GET_STORAGE_STATS':
      getStorageStats().then(sendResponse).catch(error => sendResponse({ error: error.message }));
      return true;
    case 'CLEAR_SIMPLIFICATION_CACHE':
      chrome.storage.local.remove([CACHE_KEY, SUMMARY_CACHE_KEY, 'diagramCache'])
        .then(() => sendResponse({ success: true }))
        .catch(error => sendResponse({ success: false, error: error.message }));
      return true;
    case 'CANCEL_SIMPLIFICATION':
      cancelJob(message.requestId);
      sendResponse({ success: true });
      return false;
    case 'AI_DOWNLOAD_PROGRESS': {
      const job = activeJobs.get(message.requestId);
      if (job && !job.cancelled) {
        sendProgress(job.tabId, { requestId: message.requestId, phase: 'download', loaded: message.loaded });
      }
      return false;
    }
    case 'READER_STATE':
      setReaderBadge(sender.tab?.id, message.active);
      return false;
    case 'TOGGLE_READER_IN_TAB':
      respond(sendResponse, sendToTab(message.tabId, { type: 'TOGGLE_READER_VIEW' }));
      return true;
    case 'GET_PAGE_INFO':
      respond(sendResponse, sendToTab(message.tabId, { type: 'GET_PAGE_INFO' }));
      return true;
    case 'OPEN_OPTIONS':
      chrome.tabs.create({ url: chrome.runtime.getURL(`ui/options.html${message.section ? `#${message.section}` : ''}`) });
      return false;
    case 'REFRESH_BADGE':
      refreshGlobalBadge().catch(() => {});
      return false;
    case 'CHECK_FOR_UPDATES':
      respond(sendResponse, checkForUpdates({ force: true }));
      return true;
    case 'OPEN_GUIDE':
      chrome.tabs.create({ url: message.section ? `${GUIDE_URL}#${message.section}` : GUIDE_URL });
      return false;
    default:
      return false;
  }
});

function respond(sendResponse, promise) {
  Promise.resolve(promise)
    .then(result => sendResponse(result))
    .catch(error => sendResponse({ success: false, error: error?.message || String(error) }));
}

// ---------------------------------------------------------------------------
// Offscreen document

async function ensureOffscreenDocument() {
  if (offscreenDocumentReady) return;
  if (await chrome.offscreen.hasDocument()) {
    offscreenDocumentReady = true;
    return;
  }
  try {
    await chrome.offscreen.createDocument({
      url: OFFSCREEN_PATH,
      reasons: [chrome.offscreen.Reason.DOM_SCRAPING],
      justification: 'Run on-device text simplification and render article diagrams.',
    });
  } catch (error) {
    if (!/single offscreen/i.test(error.message)) throw error;
  }
  offscreenDocumentReady = true;
}

async function handleAIAvailabilityCheck(sendResponse) {
  try {
    await ensureOffscreenDocument();
    const response = await chrome.runtime.sendMessage({ type: 'GET_AI_AVAILABILITY' });
    sendResponse({ availability: response?.availability || {} });
  } catch (error) {
    sendResponse({ availability: {}, error: error.message });
  }
}

async function renderDiagram(message, sendResponse) {
  try {
    await ensureOffscreenDocument();
    const response = await chrome.runtime.sendMessage({
      type: 'RENDER_DIAGRAM_OFFSCREEN',
      id: message.id,
      source: message.source,
    });
    sendResponse(response || { success: false, error: 'Mermaid returned no result.' });
  } catch (error) {
    sendResponse({ success: false, error: error.message });
  }
}

// ---------------------------------------------------------------------------
// Article simplification

async function startArticleSimplification(message, tabId, sendResponse) {
  if (!Array.isArray(message.chunks) || !message.chunks.length) {
    sendResponse({ success: false, error: 'There is no text to simplify.' });
    return;
  }

  for (const [requestId, job] of activeJobs) {
    if (job.tabId === tabId && job.kind === 'article') cancelJob(requestId);
  }

  const job = createJob(message.requestId, tabId, 'article');
  sendResponse({ success: true });
  runArticleSimplification(message, job).catch(async error => {
    if (!job.cancelled) {
      await sendProgress(tabId, { requestId: message.requestId, error: error.message, done: true });
    }
  }).finally(() => {
    activeJobs.delete(message.requestId);
  });
}

function createJob(requestId, tabId, kind) {
  const job = { tabId, kind, cancelled: false, sessionStarted: false, controller: new AbortController() };
  activeJobs.set(requestId, job);
  return job;
}

async function runArticleSimplification(message, job) {
  const processing = await getProcessingConfig(message.pageUrl);
  if (processing.mode === 'blocked') throw new Error(processing.reason);

  if (processing.mode === 'local') await ensureOffscreenDocument();
  const cache = await readCache(CACHE_KEY);
  const cached = cache[message.cacheKey]?.chunks || {};
  const missingChunks = message.chunks.filter(chunk => !cached[chunk.index]);

  if (missingChunks.length && processing.mode === 'local') {
    const init = await chrome.runtime.sendMessage({
      type: 'INIT_AI_SESSION',
      requestId: message.requestId,
      readingLevel: message.readingLevel || 'simpler',
    });
    if (!init?.success) throw new Error(init?.error || 'On-device AI is unavailable.');
    job.sessionStarted = true;
    await sendProgress(job.tabId, { requestId: message.requestId, phase: 'ready' });
  }

  const savedChunks = { ...cached };
  const context = [];
  let processed = 0;
  try {
    for (const chunk of message.chunks) {
      if (job.cancelled) break;

      let simplified = savedChunks[chunk.index];
      if (!simplified) {
        const result = processing.mode === 'cloud'
          ? await simplifyWithCloud(processing, buildRewritePrompt(chunk.text, context.slice(-2), message.readingLevel), job.controller.signal)
          : await chrome.runtime.sendMessage({
            type: 'SIMPLIFY_CHUNK',
            requestId: message.requestId,
            index: chunk.index,
            text: chunk.text,
            context: context.slice(-2),
            readingLevel: message.readingLevel || 'simpler',
          });
        if (job.cancelled) break;
        if (!result?.success) throw new Error(result?.error || 'The paragraph could not be simplified.');
        simplified = result.result;
        savedChunks[chunk.index] = simplified;
        await writeCache(CACHE_KEY, message.cacheKey, { chunks: savedChunks });
      }

      context.push(simplified);
      await sendProgress(job.tabId, {
        requestId: message.requestId,
        index: chunk.index,
        result: simplified,
        processed: ++processed,
        total: message.totalChunks || message.chunks.length,
      });
    }

    if (!job.cancelled) {
      await sendProgress(job.tabId, { requestId: message.requestId, done: true });
    }
  } finally {
    if (job.sessionStarted) await chrome.runtime.sendMessage({ type: 'DESTROY_AI_SESSION' }).catch(() => {});
  }
}

// ---------------------------------------------------------------------------
// Summary ("Key points") and selection simplification

async function summarizeArticle(message, tabId) {
  const text = String(message.text || '').trim();
  if (!text) return { success: false, error: 'There is no text to summarize.' };
  const cache = await readCache(SUMMARY_CACHE_KEY);
  const processing = await getProcessingConfig(message.pageUrl);
  if (processing.mode === 'blocked') return { success: false, error: processing.reason };
  const cacheKey = `${message.cacheKey}|${processing.cacheScope || processing.mode}`;
  if (cache[cacheKey]?.summary) return { success: true, summary: cache[cacheKey].summary, source: cache[cacheKey].source, cached: true };

  const job = createJob(message.requestId, tabId, 'summary');
  try {
    let result;
    if (processing.mode === 'cloud') {
      const cloud = await simplifyWithCloud(processing, buildSummaryPrompt(text, message.title), job.controller.signal);
      result = { success: true, summary: cloud.result, source: processing.provider };
    } else {
      await ensureOffscreenDocument();
      result = await chrome.runtime.sendMessage({
        type: 'SUMMARIZE_OFFSCREEN',
        requestId: message.requestId,
        text,
        title: message.title || '',
      });
      if (result?.success) result.source = 'on-device';
    }
    if (!result?.success) return { success: false, error: result?.error || 'A summary could not be created.' };
    await writeCache(SUMMARY_CACHE_KEY, cacheKey, { summary: result.summary, source: result.source }, 30);
    return result;
  } finally {
    activeJobs.delete(message.requestId);
  }
}

async function simplifySelection(message, tabId) {
  const text = String(message.text || '').trim().slice(0, MAX_SELECTION_CHARS);
  if (text.length < 3) return { success: false, error: 'Select a little more text to simplify.' };
  const processing = await getProcessingConfig(message.pageUrl);
  if (processing.mode === 'blocked') return { success: false, error: processing.reason };
  const requestId = message.requestId || `selection-${Date.now()}`;
  const job = createJob(requestId, tabId, 'selection');
  try {
    if (processing.mode === 'cloud') {
      const result = await simplifyWithCloud(processing, buildRewritePrompt(text, [], message.readingLevel || 'simpler'), job.controller.signal);
      return { ...result, mode: 'cloud', provider: processing.provider };
    }
    await ensureOffscreenDocument();
    const init = await chrome.runtime.sendMessage({ type: 'INIT_AI_SESSION', requestId, readingLevel: message.readingLevel || 'simpler' });
    if (!init?.success) return { success: false, error: init?.error || 'On-device AI is unavailable.' };
    job.sessionStarted = true;
    const result = await chrome.runtime.sendMessage({
      type: 'SIMPLIFY_CHUNK', requestId, index: 0, text, context: [], readingLevel: message.readingLevel || 'simpler',
    });
    return { ...result, mode: 'local' };
  } finally {
    if (job.sessionStarted) await chrome.runtime.sendMessage({ type: 'DESTROY_AI_SESSION' }).catch(() => {});
    activeJobs.delete(requestId);
  }
}

// ---------------------------------------------------------------------------
// Processing policy

async function getProcessingConfig(pageUrl) {
  const settings = await chrome.storage.local.get([
    'aiMode', 'apiProvider', 'apiKey', 'apiModel', 'domainAllowlist', 'sensitiveDomainOverrides',
  ]);
  const hostname = safeHostname(pageUrl);
  const provider = settings.apiProvider || 'anthropic';
  const requestedCloud = settings.aiMode === 'cloud';
  const allowed = matchesAllowlist(hostname, settings.domainAllowlist || []);
  const sensitive = isSensitiveHost(hostname);
  const overridden = matchesAllowlist(hostname, settings.sensitiveDomainOverrides || []);

  if (!requestedCloud) return { mode: 'local', provider: null, hostname, cacheScope: 'local' };
  if (!settings.apiKey || !allowed) {
    return {
      mode: 'local', provider: null, hostname, cacheScope: 'local',
      reason: 'Cloud processing is off for this site, so Lucid is using on-device AI.',
    };
  }
  if (sensitive && !overridden) {
    return {
      mode: 'blocked', provider, hostname,
      reason: 'Cloud processing is blocked on this sensitive site until you confirm an override in Lucid Settings.',
    };
  }
  if (!PROVIDERS[provider]) return { mode: 'blocked', hostname, reason: 'Choose a supported cloud provider in Lucid Settings.' };
  if (!(await hasProviderPermission(provider))) {
    return {
      mode: 'blocked', provider, hostname,
      reason: `Lucid needs permission to contact ${PROVIDERS[provider].label}. Open Settings → AI & Privacy and turn cloud mode on again.`,
    };
  }
  return {
    mode: 'cloud', provider, hostname,
    providerLabel: PROVIDERS[provider].label,
    model: settings.apiModel || PROVIDERS[provider].model,
    apiKey: settings.apiKey,
    cacheScope: `cloud:${provider}`,
  };
}

async function hasProviderPermission(provider) {
  if (!chrome.permissions?.contains) return true;
  try {
    return await chrome.permissions.contains({ origins: [PROVIDERS[provider].origin] });
  } catch {
    return false;
  }
}

function safeHostname(pageUrl) {
  try { return new URL(pageUrl || '').hostname.toLowerCase(); } catch { return ''; }
}

function matchesAllowlist(hostname, patterns) {
  if (!hostname) return false;
  return patterns.some(pattern => {
    const value = String(pattern || '').trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '');
    if (!value) return false;
    if (value.startsWith('*.')) return hostname.endsWith(value.slice(1));
    return hostname === value || hostname.endsWith(`.${value}`);
  });
}

function isSensitiveHost(hostname) {
  return hostname.endsWith('.gov') || hostname.endsWith('.mil')
    || SENSITIVE_HOST_PARTS.some(part => hostname.includes(part));
}

// ---------------------------------------------------------------------------
// Cloud providers (bring your own key, opt-in per site)

function readingInstruction(readingLevel) {
  if (readingLevel === 'detailed') {
    return 'Rewrite for a curious reader. Add only brief clarifying explanations that are directly supported by the paragraph; do not invent facts.';
  }
  return 'Rewrite at approximately a grade 5–6 reading level using shorter, plain-language sentences.';
}

function buildRewritePrompt(text, context, readingLevel) {
  const previous = context.length
    ? `Previous rewritten context (do not repeat it):\n${context.join('\n\n')}\n\n`
    : '';
  return `${previous}${readingInstruction(readingLevel)} Preserve every name, number, date, quote, qualification, and uncertainty. Return only the rewritten paragraph.\n\nParagraph:\n${text}`;
}

function buildSummaryPrompt(text, title) {
  return `List the 3 to 6 most important points of the article below. Write each point as one short, plain-language line starting with "- ". Use only facts stated in the article and keep names, numbers, and dates exactly as written. Return only the list.\n\nTitle: ${title || 'Untitled'}\n\nArticle:\n${text}`;
}

async function simplifyWithCloud(config, prompt, signal) {
  let lastError;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const result = await callProvider(config, prompt, signal);
      if (!result) throw new Error('The cloud provider returned an empty response.');
      return { success: true, result };
    } catch (error) {
      lastError = error;
      if (error.name === 'AbortError') throw new Error('Cancelled.');
      if (attempt === 0 && (error.rateLimited || /empty response/i.test(error.message))) {
        await new Promise(resolve => setTimeout(resolve, 800));
        continue;
      }
      break;
    }
  }
  throw lastError || new Error('Cloud simplification failed.');
}

async function callProvider(config, prompt, signal) {
  let url;
  let headers = { 'content-type': 'application/json' };
  let body;
  if (config.provider === 'anthropic') {
    url = 'https://api.anthropic.com/v1/messages';
    headers = {
      ...headers,
      'x-api-key': config.apiKey,
      'anthropic-version': '2023-06-01',
      'anthropic-dangerous-direct-browser-access': 'true',
    };
    // A plain rewrite needs little reasoning; low effort keeps it fast and
    // leaves most of max_tokens for the visible answer.
    body = {
      model: config.model,
      max_tokens: 4000,
      output_config: { effort: 'low' },
      messages: [{ role: 'user', content: prompt }],
    };
  } else if (config.provider === 'openai') {
    url = 'https://api.openai.com/v1/responses';
    headers = { ...headers, authorization: `Bearer ${config.apiKey}` };
    body = { model: config.model, input: prompt };
  } else {
    url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(config.model)}:generateContent`;
    headers = { ...headers, 'x-goog-api-key': config.apiKey };
    body = { contents: [{ role: 'user', parts: [{ text: prompt }] }] };
  }
  const response = await fetch(url, { method: 'POST', headers, body: JSON.stringify(body), signal });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(providerErrorMessage(config, response.status, payload));
    error.rateLimited = response.status === 429;
    throw error;
  }
  if (config.provider === 'anthropic' && payload.stop_reason === 'refusal') {
    throw new Error('The cloud model declined to rewrite this text.');
  }
  const text = config.provider === 'anthropic'
    ? payload.content?.filter(part => part.type === 'text').map(part => part.text || '').join('')
    : config.provider === 'openai'
      ? (payload.output_text || payload.output?.flatMap(item => item.content || []).map(part => part.text || '').join(''))
      : payload.candidates?.[0]?.content?.parts?.map(part => part.text || '').join('');
  return String(text || '').trim();
}

function providerErrorMessage(config, status, payload) {
  const label = PROVIDERS[config.provider]?.label || 'The cloud provider';
  if (status === 401 || status === 403) return `${label} rejected the API key. Check it in Lucid Settings.`;
  if (status === 404) return `${label} doesn’t recognise the model “${config.model}”. Check the model name in Lucid Settings.`;
  if (status === 429) return `${label} is rate-limiting requests. Try again in a moment.`;
  return payload?.error?.message || `${label} error (${status}).`;
}

function cancelJob(requestId) {
  const job = activeJobs.get(requestId);
  if (!job) return;
  job.cancelled = true;
  job.controller?.abort();
  if (job.sessionStarted) chrome.runtime.sendMessage({ type: 'DESTROY_AI_SESSION' }).catch(() => {});
}

async function sendProgress(tabId, message) {
  if (tabId === undefined) return;
  try {
    await chrome.tabs.sendMessage(tabId, { type: 'SIMPLIFICATION_PROGRESS', ...message });
  } catch {
    // The tab was closed or navigated away.
  }
}

// ---------------------------------------------------------------------------
// Cache

async function readCache(key) {
  const result = await chrome.storage.local.get(key);
  return result[key] || {};
}

async function getStorageStats() {
  const result = await chrome.storage.local.get([CACHE_KEY, SUMMARY_CACHE_KEY, 'diagramCache']);
  const caches = [result[CACHE_KEY], result[SUMMARY_CACHE_KEY], result.diagramCache].map(cache => cache || {});
  return {
    entries: caches.reduce((total, cache) => total + Object.keys(cache).length, 0),
    bytes: caches.reduce((total, cache) => total + JSON.stringify(cache).length, 0),
    limitBytes: MAX_CACHE_BYTES,
  };
}

async function writeCache(key, cacheKey, value, maxEntries = MAX_CACHE_ENTRIES) {
  const cache = await readCache(key);
  cache[cacheKey] = { ...value, updatedAt: Date.now() };
  const entries = Object.entries(cache)
    .sort(([, a], [, b]) => b.updatedAt - a.updatedAt)
    .slice(0, maxEntries);
  let totalBytes = 0;
  const trimmed = {};
  for (const [entryKey, entry] of entries) {
    const size = JSON.stringify(entry).length;
    if (totalBytes + size > MAX_CACHE_BYTES) continue;
    trimmed[entryKey] = entry;
    totalBytes += size;
  }
  await chrome.storage.local.set({ [key]: trimmed });
}

// ---------------------------------------------------------------------------
// Updates for copies installed from a GitHub release zip. Store installs
// carry an update_url and are updated by the Chrome Web Store instead.

function installedVersion() {
  const manifest = chrome.runtime.getManifest();
  return manifest.version_name || manifest.version;
}

function isStoreInstall() {
  return Boolean(chrome.runtime.getManifest().update_url);
}

async function checkForUpdates({ force = false } = {}) {
  const current = installedVersion();
  if (isStoreInstall()) return { success: true, storeManaged: true, current };
  const stored = (await chrome.storage.local.get(UPDATE_KEY))[UPDATE_KEY];
  if (!force && stored?.checkedAt && Date.now() - stored.checkedAt < 6 * 60 * 60 * 1000) {
    return { success: true, current, ...stored };
  }
  const response = await fetch(RELEASES_API, { headers: { accept: 'application/vnd.github+json' } });
  if (!response.ok) throw new Error(`Could not reach GitHub (${response.status}).`);
  const releases = await response.json();
  const allowPre = self.LucidSemver.isPrerelease(current);
  const candidates = (Array.isArray(releases) ? releases : [])
    .filter(release => !release.draft && (allowPre || !release.prerelease))
    .filter(release => self.LucidSemver.parse(release.tag_name))
    .sort((a, b) => self.LucidSemver.compare(b.tag_name, a.tag_name));
  const latest = candidates[0];
  const info = {
    checkedAt: Date.now(),
    latest: latest ? latest.tag_name.replace(/^v/i, '') : null,
    url: latest?.html_url || null,
    zipUrl: latest?.assets?.find(asset => /\.zip$/i.test(asset.name))?.browser_download_url || null,
    notes: String(latest?.body || '').slice(0, 4000),
  };
  info.available = Boolean(info.latest && self.LucidSemver.gt(info.latest, current));
  await chrome.storage.local.set({ [UPDATE_KEY]: info });
  await refreshGlobalBadge();
  return { success: true, current, ...info };
}

async function refreshGlobalBadge() {
  if (!chrome.action) return;
  const stored = await chrome.storage.local.get([UPDATE_KEY, WHATS_NEW_KEY]);
  const current = installedVersion();
  const updateReady = stored[UPDATE_KEY]?.available && self.LucidSemver.gt(stored[UPDATE_KEY].latest, current);
  const text = updateReady ? '↑' : stored[WHATS_NEW_KEY] ? 'NEW' : '';
  await chrome.action.setBadgeText({ text });
  if (text) await chrome.action.setBadgeBackgroundColor({ color: updateReady ? '#b66a19' : '#2f6947' });
}

// ---------------------------------------------------------------------------
// Lifecycle, shortcut and context menu

chrome.runtime.onInstalled.addListener(async details => {
  chrome.contextMenus?.removeAll(() => {
    chrome.contextMenus.create({ id: 'lucid-simplify-selection', title: 'Simplify with Lucid', contexts: ['selection'] });
    chrome.contextMenus.create({ id: 'lucid-open-reader', title: 'Open in Lucid Reader', contexts: ['page'] });
  });
  chrome.alarms?.create(UPDATE_ALARM, { periodInMinutes: 24 * 60, delayInMinutes: 1 });
  if (details.reason === 'install') {
    chrome.tabs.create({ url: 'ui/welcome.html' });
  } else if (details.reason === 'update' && details.previousVersion !== chrome.runtime.getManifest().version) {
    await chrome.storage.local.set({ [WHATS_NEW_KEY]: installedVersion() });
    await chrome.storage.local.remove(UPDATE_KEY);
  }
  refreshGlobalBadge().catch(() => {});
});

chrome.runtime.onStartup?.addListener(() => {
  refreshGlobalBadge().catch(() => {});
});

chrome.alarms?.onAlarm.addListener(alarm => {
  if (alarm.name === UPDATE_ALARM) checkForUpdates().catch(() => {});
});

chrome.commands?.onCommand.addListener(async (command, tab) => {
  if (command !== 'toggle-reader' || !tab?.id) return;
  try {
    await sendToTab(tab.id, { type: 'TOGGLE_READER_VIEW' });
  } catch {
    // Browser pages cannot be scripted; nothing to show.
  }
});

chrome.contextMenus?.onClicked.addListener(async (info, tab) => {
  if (!tab?.id) return;
  try {
    if (info.menuItemId === 'lucid-simplify-selection') {
      await sendToTab(tab.id, { type: 'SIMPLIFY_SELECTION', text: info.selectionText || '' });
    } else if (info.menuItemId === 'lucid-open-reader') {
      await sendToTab(tab.id, { type: 'TOGGLE_READER_VIEW' });
    }
  } catch {
    // Browser pages cannot be scripted.
  }
});

chrome.tabs?.onUpdated?.addListener((tabId, changeInfo) => {
  if (changeInfo.status === 'loading') setReaderBadge(tabId, false);
});
