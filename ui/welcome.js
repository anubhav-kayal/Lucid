// Lucid welcome page: demo, shortcut, on-device AI setup.
document.addEventListener('DOMContentLoaded', async () => {
  const { LucidPage: page } = self;
  const $ = id => document.getElementById(id);
  page.renderMarks();
  await page.initTheme();

  // Demo: the lens sweeps once, then the plain version appears.
  const demo = $('demo');
  const label = $('demo-label');
  const toggle = $('demo-toggle');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  function show(state) {
    demo.dataset.state = state;
    const after = state === 'after';
    label.textContent = after ? 'Simplified by Lucid' : 'Original';
    toggle.textContent = after ? 'Show original' : 'Show simplified';
    demo.querySelector('.demo-before').setAttribute('aria-hidden', String(after));
    demo.querySelector('.demo-after').setAttribute('aria-hidden', String(!after));
  }
  function simplify() {
    if (reduced) return show('after');
    demo.dataset.state = 'sweeping';
    setTimeout(() => show('after'), 900);
  }
  toggle.addEventListener('click', () => (demo.dataset.state === 'after' ? show('before') : simplify()));
  setTimeout(simplify, reduced ? 0 : 1200);

  const shortcut = await page.shortcut();
  if (shortcut) $('shortcut').textContent = shortcut;

  $('open-guide').addEventListener('click', () => page.openTab(page.GUIDE_URL));
  $('open-privacy').addEventListener('click', () => page.openTab(page.PRIVACY_URL));
  $('open-options').addEventListener('click', () => chrome.runtime.openOptionsPage());

  // On-device AI
  const status = $('ai-status');
  const button = $('ai-download');
  const progress = $('ai-progress');
  async function refresh() {
    try {
      const { state } = await page.aiState();
      button.hidden = state !== 'downloadable';
      if (state === 'available') status.textContent = 'Done. On-device AI is ready on this computer.';
      else if (state === 'downloadable') status.textContent = 'This device supports Chrome’s built-in AI. Download the model once (a few GB, best over Wi-Fi) so Simplify and Key points work offline.';
      else if (state === 'downloading') status.textContent = 'Chrome is downloading the model. You can start reading now.';
      else status.textContent = page.AI_REQUIREMENTS;
    } catch {
      status.textContent = 'Lucid couldn’t check on-device AI. You can set it up later in Settings.';
    }
  }
  button.addEventListener('click', async () => {
    button.disabled = true;
    button.textContent = 'Downloading…';
    progress.hidden = false;
    try {
      await page.prepareModel(loaded => {
        progress.value = loaded;
        status.textContent = `Downloading: ${Math.round(loaded * 100)}%. You can keep browsing; Chrome finishes in the background.`;
      });
      progress.hidden = true;
      refresh();
    } catch (error) {
      status.textContent = `The download didn’t start: ${error.message}`;
      button.disabled = false;
      button.textContent = 'Try again';
    }
  });
  refresh();
});
