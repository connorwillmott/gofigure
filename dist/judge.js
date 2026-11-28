const ignoreWords = new Set("the of by and in for with number amount total countries country most highest ranked a".split(" "));
function terms(text) {
  return normalize(text)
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
  if (Math.min(a.length,b.length) < 5 || Math.abs(a.length-b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  if (a.length !== b.length) return a.length > b.length ? a.slice(i+1) === b.slice(i) : b.slice(i+1) === a.slice(i);
  return a.slice(i+1) === b.slice(i+1) || (a[i] === b[i+1] && a[i+1] === b[i] && a.slice(i+2) === b.slice(i+2));
}
function judge(puzzle, guess) {
  const words = terms(guess);
  if (!words.length) return "Cold";
  let related = false;
  for (const [examples, label] of [[puzzle.aliases,"Correct"],[puzzle.hot,"Hot"],[puzzle.warm,"Warm"]]) {
    for (const example of examples) {
      const targets = terms(example);
      if (words.length === targets.length && words.every((word,i) => sameWord(word, targets[i]))) return label;
      if (targets.some(t => t.length >= 4 && !["production","capita","rate","area","share","wins"].includes(t) && words.some(w => sameWord(w,t)))) related = true;
    }
  }
  return related ? "Warm" : "Cold";
}
