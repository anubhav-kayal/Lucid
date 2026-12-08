// Lucid Listen: reads the article aloud with the browser's speech engine,
// highlighting the paragraph being read. Nothing leaves the device unless the
// user picks a network voice provided by the operating system or browser.
(function lucidListen(root) {
  const L = root.Lucid;
  if (!L || L.listen) return;
  const { el, button } = L;

  const synth = root.speechSynthesis;
  const BLOCK_SELECTOR = '.lucid-content p, .lucid-content li, .lucid-content h2, .lucid-content h3, .lucid-content blockquote';
  const RATES = [0.8, 1, 1.25, 1.5, 1.75];
  const state = { index: 0, playing: false, token: 0, blocks: [] };

  function blocks() {
    return [...(L.state.shadow?.querySelectorAll(BLOCK_SELECTOR) || [])]
      .filter(node => node.textContent.trim() && !node.closest('li p, blockquote p') && !(node.tagName === 'P' && node.closest('li, blockquote')));
  }

  function sentences(text) {
    const parts = String(text).replace(/\s+/g, ' ').trim().match(/[^.!?]+[.!?]+["”’)]*\s*|[^.!?]+$/g) || [];
    const chunks = [];
    for (const part of parts) {
      if (part.length <= 240) chunks.push(part.trim());
      else part.match(/.{1,240}(\s|$)/g).forEach(piece => chunks.push(piece.trim()));
    }
    return chunks.filter(Boolean);
  }

  function voiceFor(prefs) {
    const voices = synth?.getVoices() || [];
    return voices.find(voice => voice.voiceURI === prefs.voice)
      || voices.find(voice => voice.default && /^en/i.test(voice.lang))
      || voices.find(voice => /^en/i.test(voice.lang))
      || null;
  }

  function firstVisibleIndex(list) {
    const limit = root.innerHeight * 0.25;
    const found = list.findIndex(node => node.getBoundingClientRect().bottom > limit);
    return found < 0 ? 0 : found;
  }

  function speak(index) {
    state.blocks = blocks();
    if (!state.blocks.length) return stop();
    state.index = Math.max(0, Math.min(index, state.blocks.length - 1));
    const token = ++state.token;
    synth.cancel();
    const node = state.blocks[state.index];
    highlight(node);
    const prefs = L.state.prefs;
    const queue = sentences(node.textContent);
    queue.forEach((text, position) => {
      const utterance = new root.SpeechSynthesisUtterance(text);
      const voice = voiceFor(prefs);
      if (voice) utterance.voice = voice;
      utterance.lang = voice?.lang || document.documentElement.lang || 'en';
      utterance.rate = prefs.rate;
      if (position === queue.length - 1) {
        utterance.onend = () => {
          if (token !== state.token || !state.playing) return;
          if (state.index + 1 < state.blocks.length) speak(state.index + 1);
          else finish();
        };
      }
      utterance.onerror = event => {
        if (token !== state.token || event.error === 'interrupted' || event.error === 'canceled') return;
        L.toast('Listening stopped: the voice isn’t available.', 'error');
        stop();
      };
      synth.speak(utterance);
    });
    updateBar();
  }

  function highlight(node) {
    L.state.shadow?.querySelectorAll('.is-speaking').forEach(item => item.classList.remove('is-speaking'));
    node.classList.add('is-speaking');
    const rect = node.getBoundingClientRect();
    if (rect.top < 80 || rect.bottom > root.innerHeight - 160) {
      node.scrollIntoView({ behavior: L.reducedMotion() ? 'auto' : 'smooth', block: 'center' });
    }
  }

  function play() {
    if (!synth || !root.SpeechSynthesisUtterance) {
      L.toast('Listening isn’t supported in this browser.', 'error');
      return;
    }
    const bar = L.state.shadow?.querySelector('.lucid-listen-bar');
    if (bar) bar.hidden = false;
    L.state.app?.classList.add('is-listening');
    state.playing = true;
    const list = blocks();
    const start = state.blocks.length ? state.index : firstVisibleIndex(list);
    speak(start);
  }

  function pause() {
    state.playing = false;
    state.token += 1;
    synth?.cancel();
    updateBar();
  }

  function stop() {
    state.playing = false;
    state.token += 1;
    state.blocks = [];
    state.index = 0;
    synth?.cancel();
    L.state.shadow?.querySelectorAll('.is-speaking').forEach(item => item.classList.remove('is-speaking'));
    const bar = L.state.shadow?.querySelector('.lucid-listen-bar');
    if (bar) bar.hidden = true;
    L.state.app?.classList.remove('is-listening');
    L.state.shadow?.querySelector('.lucid-listen-button')?.setAttribute('aria-pressed', 'false');
  }

  function finish() {
    stop();
    L.toast('Finished reading the article.');
  }

  function toggle() {
    if (state.playing) pause();
    else play();
  }

  function updateBar() {
    const shadow = L.state.shadow;
    if (!shadow) return;
    const playButton = shadow.querySelector('.lucid-listen-play');
    if (playButton) {
      playButton.textContent = state.playing ? 'Pause' : 'Resume';
      playButton.setAttribute('aria-label', state.playing ? 'Pause reading' : 'Resume reading');
    }
    const position = shadow.querySelector('.lucid-listen-position');
    if (position && state.blocks.length) position.textContent = `${state.index + 1} of ${state.blocks.length}`;
    const rate = shadow.querySelector('.lucid-listen-rate');
    if (rate) rate.textContent = `${L.state.prefs.rate}×`;
    shadow.querySelector('.lucid-listen-button')?.setAttribute('aria-pressed', String(state.playing));
  }

  function buildBar() {
    const rateButton = button(`${L.state.prefs.rate}×`, 'lucid-listen-rate', () => {
      const current = RATES.indexOf(L.state.prefs.rate);
      const next = RATES[(current + 1) % RATES.length] || 1;
      L.updatePrefs({ rate: next });
      if (state.playing) speak(state.index);
      updateBar();
    }, { 'aria-label': 'Reading speed' });
    return el('div', { className: 'lucid-listen-bar', attrs: { role: 'region', 'aria-label': 'Listen controls', hidden: true } }, [
      button('Previous', 'lucid-listen-step', () => { state.playing = true; speak(state.index - 1); }, { 'aria-label': 'Previous paragraph' }),
      button('Pause', 'lucid-listen-play', toggle),
      button('Next', 'lucid-listen-step', () => { state.playing = true; speak(state.index + 1); }, { 'aria-label': 'Next paragraph' }),
      el('span', { className: 'lucid-listen-position', attrs: { 'aria-live': 'off' } }),
      rateButton,
      button('Stop', 'lucid-listen-stop', stop, { 'aria-label': 'Stop listening' }),
    ]);
  }

  function buildSettings() {
    const select = el('select', { className: 'lucid-voice-select', attrs: { 'aria-label': 'Voice' } });
    select.addEventListener('change', () => {
      L.updatePrefs({ voice: select.value });
      if (state.playing) speak(state.index);
    });
    populateVoices(select);
    if (synth) synth.addEventListener?.('voiceschanged', () => populateVoices(select));
    return el('label', { className: 'lucid-setting lucid-setting-stacked' }, [
      el('span', { className: 'lucid-setting-label', text: 'Listen voice' }),
      select,
    ]);
  }

  function populateVoices(select) {
    const voices = (synth?.getVoices() || []).filter(voice => /^en/i.test(voice.lang));
    select.replaceChildren(el('option', { text: 'System default', attrs: { value: '' } }),
      ...voices.map(voice => el('option', { text: `${voice.name}${voice.localService ? '' : ' (online)'}`, attrs: { value: voice.voiceURI } })));
    select.value = L.state.prefs.voice || '';
    select.disabled = !synth;
  }

  function syncSettings(prefs) {
    const select = L.state.shadow?.querySelector('.lucid-voice-select');
    if (select && select.value !== prefs.voice) select.value = prefs.voice || '';
    updateBar();
  }

  L.listen = { buildBar, buildSettings, syncSettings, toggle, play, pause, stop };
})(typeof self !== 'undefined' ? self : globalThis);
