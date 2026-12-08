// Ordered list of scripts injected into a tab when Lucid is invoked.
// Shared by the service worker (importScripts) and the Node test harness.
(function exposeContentFiles(root) {
  const files = [
    'lib/readability.js',
    'lib/entity-preservation.js',
    'lib/diagram.js',
    'lib/preferences.js',
    'content/core.js',
    'content/reader.js',
    'content/simplify.js',
    'content/diagrams.js',
    'content/listen.js',
    'content/selection.js',
    'content/main.js',
  ];
  root.LUCID_CONTENT_FILES = files;
  if (typeof module === 'object') module.exports = files;
})(typeof self !== 'undefined' ? self : globalThis);
