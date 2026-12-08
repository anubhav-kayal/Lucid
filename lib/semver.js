// Minimal semantic-version comparison used by the sideload update checker.
(function exposeSemver(root) {
  function parse(version) {
    const match = String(version || '').trim().replace(/^v/i, '')
      .match(/^(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?/);
    if (!match) return null;
    return {
      major: Number(match[1]),
      minor: Number(match[2]),
      patch: Number(match[3]),
      pre: match[4] ? match[4].split('.') : [],
    };
  }

  function compareIdentifiers(a, b) {
    const aNum = /^\d+$/.test(a);
    const bNum = /^\d+$/.test(b);
    if (aNum && bNum) return Math.sign(Number(a) - Number(b));
    if (aNum) return -1;
    if (bNum) return 1;
    return a < b ? -1 : a > b ? 1 : 0;
  }

  // Returns -1, 0 or 1. Invalid versions sort below valid ones.
  function compare(left, right) {
    const a = parse(left);
    const b = parse(right);
    if (!a || !b) return a ? 1 : b ? -1 : 0;
    for (const key of ['major', 'minor', 'patch']) {
      if (a[key] !== b[key]) return Math.sign(a[key] - b[key]);
    }
    if (!a.pre.length && !b.pre.length) return 0;
    if (!a.pre.length) return 1;
    if (!b.pre.length) return -1;
    const length = Math.max(a.pre.length, b.pre.length);
    for (let i = 0; i < length; i += 1) {
      if (a.pre[i] === undefined) return -1;
      if (b.pre[i] === undefined) return 1;
      const result = compareIdentifiers(a.pre[i], b.pre[i]);
      if (result) return result;
    }
    return 0;
  }

  const api = {
    parse,
    compare,
    gt: (a, b) => compare(a, b) > 0,
    isPrerelease: version => Boolean(parse(version)?.pre.length),
  };
  root.LucidSemver = api;
  if (typeof module === 'object') module.exports = api;
})(typeof self !== 'undefined' ? self : globalThis);
