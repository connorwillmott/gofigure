const normalize = window.GoFigureText.normalize;
const ignoreWords = new Set("the of by and in for with number amount total countries country most highest ranked a".split(" "));
function normalizeGuess(text) {
  return normalize(text.replace(/%/g, " percent ").replace(/(\d)\s*\+/g, "$1 plus "));
}
function terms(text) {
  return normalizeGuess(text)
    .replace(/\b(?:percentage|per cent)\b/g, "percent")
    .replace(/\b(?:u s a|u s|usa|united states of america)\b/g, "united states")
    .replace(/\b(?:uk|u k|great britain)\b/g, "united kingdom")
    .replace(/\b(?:ivory coast|cote d ivoire)\b/g, "cote divoire")
    .replace(/\b(?:turkey|turkiye)\b/g, "turkiye")
    .replace(/super bowl|superbowl/g, "superbowl")
    .replace(/world cups?/g, "worldcup")
    .replace(/per person|per head/g, "per capita")
    .replace(/championships?|trophies|victories|titles?|won|wins/g, "wins")
    .replace(/produced|producing|grown|growing/g, "production")
    .replace(/consumed|drinking|drunk/g, "consumption")
    .split(" ").filter(word => word && !ignoreWords.has(word))
    .map(word => word.length > 4 ? word.replace(/s$/, "") : word).sort();
}
// Accept one insertion, deletion, substitution or neighboring transposition in longer words.
function sameWord(a, b) {
  if (a === b) return true;
  if (/\d/.test(a) || /\d/.test(b)) return false;
  if (Math.min(a.length,b.length) < 5 || Math.abs(a.length-b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  if (a.length !== b.length) return a.length > b.length ? a.slice(i+1) === b.slice(i) : b.slice(i+1) === a.slice(i);
  return a.slice(i+1) === b.slice(i+1) || (a[i] === b[i+1] && a[i+1] === b[i] && a.slice(i+2) === b.slice(i+2));
}

// Recognize a share of the whole population at this cutoff. Keep other age
// ranges, subgroup shares, counts and dependency ratios distinct.
function isOlderPopulationShare(guess) {
  const wording = normalizeGuess(guess).replace(/\bper cent\b/g, "percent");
  if (!/\b(?:percent|percentage|proportion|share|fraction)\b/.test(wording)) return false;
  const age = /\b(?:(?:over|above) (?:(?:the age of|age) )?65|at least 65|65(?: years?(?: old)?)? (?:plus|and (?:over|older|above|up)|or (?:older|above|over|more)))\b/;
  if (!age.test(wording)) return false;
  const remainder = wording.replace(age, "");
  return remainder.split(" ").filter(Boolean).every(word =>
    olderShareWords.has(word)
  );
}
const olderShareWords = new Set(
  "what is the a of all total general national country countrys each population populations people residents inhabitants citizens who are aged ages age old years year percent percentage proportion share fraction in by as".split(" ")
);

function judge(puzzle, guess) {
  const words = terms(guess);
  if (!words.length) return "Cold";
  if (puzzle.judgeProfile === "olderPopulationShare" && isOlderPopulationShare(guess)) return "Correct";
  let related = false;
  let typoMatch;
  for (const [examples, label] of [[[puzzle.answer, ...puzzle.aliases],"Correct"],[puzzle.hot,"Hot"],[puzzle.warm,"Warm"]]) {
    for (const example of examples) {
      const targets = terms(example);
      if (words.length === targets.length) {
        if (words.every((word, i) => word === targets[i])) return label;
        if (!typoMatch && words.every((word, i) => sameWord(word, targets[i]))) typoMatch = label;
      }
      if (targets.some(t => t.length >= 4 && !["production","capita","rate","area","share","wins"].includes(t) && words.some(w => sameWord(w,t)))) related = true;
    }
  }
  return typoMatch ?? (related ? "Warm" : "Cold");
}
