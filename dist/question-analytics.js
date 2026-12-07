(function(root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.GoFigureQuestionAnalytics = api;
})(typeof globalThis === 'undefined' ? this : globalThis, function() {
  // Fingerprints identify content and curated options, never submitted text.
  // This is a version checksum, not an anonymization or security function.
  function checksum(text) {
    let hash = 2166136261;
    for (let i = 0; i < text.length; i++) {
      hash ^= text.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    return (hash >>> 0).toString(16).padStart(8, '0');
  }

  function canonical(value, key = '') {
    if (Array.isArray(value)) {
      const items = value.map(item => canonical(item));
      // Option order changes during play. Its meaning does not.
      return key === 'options' ? items.sort() : items;
    }
    if (value && typeof value === 'object') {
      return Object.fromEntries(Object.keys(value).sort()
        .filter(name => value[name] !== undefined)
        .map(name => [name, canonical(value[name], name)]));
    }
    return value;
  }

  function contentVersion(puzzle) {
    return 'qv1-' + checksum(JSON.stringify(canonical(puzzle || {})));
  }

  function questionIdentity(puzzle, questionNumber) {
    const number = Number.isInteger(questionNumber) && questionNumber > 0 ? questionNumber : 0;
    return {
      question_id: typeof puzzle?.id === 'string' && puzzle.id ? puzzle.id : `round-${number}`,
      content_version: contentVersion(puzzle)
    };
  }

  function optionLabel(puzzle, round, index) {
    if (!Number.isInteger(index) || index < 0 || !Array.isArray(round?.options) || index >= round.options.length) return null;
    const option = round.options[index];
    if (puzzle?.type === 'odd-one-out') {
      return option === 'odd-out' ? puzzle.oddOut?.country : puzzle.rows?.[option]?.[1];
    }
    return typeof option === 'string' ? option : null;
  }

  function attemptProperties({puzzle, round, questionNumber, kind, attemptNumber, correct, optionIndex, remainingPoints} = {}) {
    if (!['choice', 'board'].includes(kind) || !Number.isInteger(attemptNumber) || attemptNumber < 1 || typeof correct !== 'boolean') return null;
    const properties = {
      ...questionIdentity(puzzle, questionNumber),
      attempt_kind: kind,
      attempt_number: attemptNumber,
      result: correct ? 'correct' : 'incorrect'
    };
    if (kind === 'choice') {
      const label = optionLabel(puzzle, round, optionIndex);
      if (typeof label === 'string') properties.option_id = 'option-' + checksum(label);
    }
    if (Number.isFinite(remainingPoints) && remainingPoints >= 0) properties.points_remaining = remainingPoints;
    return properties;
  }

  return {contentVersion, questionIdentity, attemptProperties};
});
