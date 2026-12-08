// Lightweight guardrail for model output.
// Exposes the same helper in the content-script and Node test contexts.

(function exposeEntityPreservation(root) {
  function extractEntities(text) {
    const source = String(text || '');
    const numbers = [...source.matchAll(/\b\d+(?:[,.]\d+)*\b/g)]
      .map(match => match[0].replace(/,/g, ''));
    const dates = [...source.matchAll(
      /\b\d{1,2}\/\d{1,2}\/\d{2,4}\b|\b(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\w*\s+\d{1,2},?\s+\d{4}\b/gi,
    )].map(match => match[0].replace(/\s+/g, ' ').toLowerCase());
    const sourceWithoutDates = source.replace(
      /\b\d{1,2}\/\d{1,2}\/\d{2,4}\b|\b(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\w*\s+\d{1,2},?\s+\d{4}\b/gi,
      ' ',
    );
    // Single capitalized words are commonly sentence starts. Only treat
    // strong signals as names to avoid warning on nearly every paragraph.
    const properNouns = [...sourceWithoutDates.matchAll(
      /\b(?:Dr|Mr|Mrs|Ms|Prof)\.?\s+[A-Z][a-z]+(?:\s+[A-Z][a-z]+)*\b|\b[A-Z][a-z]+(?:\s+[A-Z][a-z]+)+\b/g,
    )]
      .map(match => match[0].replace(/\s+/g, ' ').toLowerCase())
      .filter(name => !/^(the|this|these|that|on|in|a)\s/.test(name));
    return { numbers, dates, properNouns };
  }

  function checkPreservation(original, simplified) {
    const expected = extractEntities(original);
    const actual = extractEntities(simplified);
    const actualNumbers = new Set(actual.numbers);
    const actualDates = new Set(actual.dates);
    const actualNames = new Set(actual.properNouns);
    const missing = [];

    expected.numbers.forEach(number => {
      if (!actualNumbers.has(number)) missing.push(`number: ${number}`);
    });
    expected.dates.forEach(date => {
      if (!actualDates.has(date)) missing.push(`date: ${date}`);
    });
    expected.properNouns.forEach(name => {
      if (!actualNames.has(name)) missing.push(`name: ${name}`);
    });

    return { passed: missing.length === 0, missing };
  }

  // Summaries legitimately drop details, so instead of requiring every source
  // entity, flag entities the output introduces that the source never states.
  function checkGrounding(source, output) {
    const known = extractEntities(source);
    const produced = extractEntities(output);
    const sourceText = String(source || '').toLowerCase().replace(/,/g, '');
    const numbers = new Set(known.numbers);
    const unsupported = [];
    produced.numbers.forEach(number => {
      if (!numbers.has(number) && !sourceText.includes(number)) unsupported.push(`number: ${number}`);
    });
    produced.dates.forEach(date => {
      if (!sourceText.includes(date.replace(/,/g, ''))) unsupported.push(`date: ${date}`);
    });
    produced.properNouns.forEach(name => {
      if (!sourceText.includes(name)) unsupported.push(`name: ${name}`);
    });
    return { passed: unsupported.length === 0, unsupported: [...new Set(unsupported)] };
  }

  root.extractEntities = extractEntities;
  root.checkPreservation = checkPreservation;
  root.checkGrounding = checkGrounding;
  if (typeof module === 'object') module.exports = { extractEntities, checkPreservation, checkGrounding };
})(typeof self !== 'undefined' ? self : globalThis);
