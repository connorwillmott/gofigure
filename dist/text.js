(function(root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.GoFigureText = api;
})(typeof globalThis === "undefined" ? this : globalThis, function() {
const normalize = value => value.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[’']/g, "").replace(/[^a-z0-9]+/g, " ").trim().replace(/^(the |most )/, "");
const countryAliases = {
  "trinidad and tobago":"trinidad tobago", "antigua and barbuda":"antigua barbuda",
  "bosnia and herzegovina":"bosnia herzegovina", "sao tome and principe":"sao tome principe",
  "st kitts and nevis":"st kitts nevis", "saint kitts and nevis":"st kitts nevis",
  "st vincent and the grenadines":"st vincent grenadines", "saint vincent and the grenadines":"st vincent grenadines",
  us:"united states",usa:"united states",america:"united states", "united states of america":"united states",
  uk:"united kingdom",britain:"united kingdom", "great britain":"united kingdom",
  "china mainland":"china","mainland china":"china","peoples republic of china":"china","people republic of china":"china",
  czechia:"czech republic", "czech republic czechia":"czech republic","nauru":"naoero","kyrgyz republic":"kyrgyzstan","slovak republic":"slovakia",
  "micronesia federated states":"micronesia","federated states of micronesia":"micronesia",
  "china prc":"china","prc china":"china",
  turkey:"turkiye", turkiye:"turkiye", "turkey turkiye":"turkiye", "viet nam":"vietnam", "korea south":"south korea", "republic of korea":"south korea",
  drc:"dr congo", congo:"dr congo", "congo kinshasa":"dr congo", "democratic republic of congo":"dr congo", "democratic republic of the congo":"dr congo",
  "congo the democratic republic of the":"dr congo", "congo democratic republic":"dr congo", "dr congo congo kinshasa":"dr congo",
  "congo brazzaville":"republic of the congo", "congo rep":"republic of the congo", "republic of the congo congo brazzaville":"republic of the congo",
  "cote d ivoire":"ivory coast", "cote divoire":"ivory coast", "ivory coast cote d ivoire":"ivory coast", "ivory coast cote divoire":"ivory coast",
  "cape verde cabo verde":"cape verde", "cabo verde":"cape verde",
  "east timor":"timor leste",
  uae:"united arab emirates", "u a e":"united arab emirates", holland:"netherlands",
  "palestine":"west bank and gaza", "palestinian territories":"west bank and gaza", "palestine west bank and gaza":"west bank and gaza",
  "russian federation":"russia", "somalia fed rep":"somalia",
  "korea democratic peoples republic":"north korea", "korea the democratic peoples republic of":"north korea", "democratic peoples republic of korea":"north korea",
  "iran islamic republic of":"iran", "lao peoples democratic republic":"laos", "brunei darussalam":"brunei",
  "moldova republic of":"moldova", "syrian arab republic":"syria", "tanzania united republic of":"tanzania",
  "venezuela bolivarian republic of":"venezuela", "bolivia plurinational state of":"bolivia"
};
const countryAliasesByTarget = new Map();
for (const [alias,target] of Object.entries(countryAliases)) {
  if (!countryAliasesByTarget.has(target)) countryAliasesByTarget.set(target,[]);
  countryAliasesByTarget.get(target).push(alias);
}
function canonicalCountry(value) {
  const key=normalize(String(value || ""));
  return countryAliases[key] || key;
}
function editDistance(a,b) {
  if(Math.abs(a.length-b.length)>2) return 3;
  let previous=Array.from({length:b.length+1},(_,i)=>i);
  for(let i=1;i<=a.length;i++) {
    const current=[i];
    for(let j=1;j<=b.length;j++) current[j]=Math.min(current[j-1]+1,previous[j]+1,previous[j-1]+(a[i-1]===b[j-1]?0:1));
    previous=current;
  }
  return previous[b.length];
}
// Only exact names/aliases or an unambiguous prefix may submit automatically.
// Fuzzy spelling suggestions remain available for an explicit tap.
function catalogGuessResult(value, catalog, askForDetail = []) {
  // Some real terms cover more than one answer or need a clearer scope.
  // Check the original input before an exact catalog decoy can consume a guess.
  const protectedKey = normalize(String(value || ""));
  if (protectedKey && askForDetail.some(term => normalize(term) === protectedKey)) return {reason:"clarification"};
  // Explicit symbol aliases preserve distinctions ordinary name matching drops,
  // such as A+ versus A−. Never infer a match from stripped punctuation.
  const symbolKey = input => String(input || "").trim().normalize("NFKC").toLowerCase().replace(/\s*([+#−-])\s*/g,"$1");
  const literal = symbolKey(value);
  const symbolMatches = catalog.filter(item => (item.literalAliases || []).some(alias => symbolKey(alias) === literal));
  if (symbolMatches.length) return symbolMatches.length === 1 ? {entry:symbolMatches[0]} : {reason:'ambiguous'};
  const q = normalize(value);
  if (!q) return {reason:'empty'};
  // A mistyped symbol must not silently become another real entry (C+ → C).
  if (/[+#−-]/.test(literal) && catalog.some(item => (item.literalAliases || []).some(alias => normalize(alias) === q))) return {reason:'unmatched'};
  const termsFor = item => [normalize(item.name), ...(item.aliases || []).map(normalize),
    ...(countryAliasesByTarget.get(canonicalCountry(item.name)) || [])];
  const candidates = catalog.map(item => ({item,terms:termsFor(item)}));
  const exact = candidates.filter(({terms}) => terms.includes(q)).map(({item}) => item);
  if (exact.length === 1) return {entry:exact[0]};
  if (exact.length > 1) return {reason:'ambiguous'};
  // Short real names/symbols can match exactly; stray letters are not guesses.
  if (q.length < 3) return {reason:'unmatched'};
  const prefixes = candidates.filter(({terms}) => terms.some(term => term.startsWith(q) || (!q.includes(' ') && term.split(' ').some(word => word.startsWith(q))))).map(({item}) => item);
  return prefixes.length === 1 ? {entry:prefixes[0]} : {reason:prefixes.length ? 'ambiguous' : 'unmatched'};
}
function resolveCatalogGuess(value,catalog,askForDetail){return catalogGuessResult(value,catalog,askForDetail).entry || null;}
// A small topic bank is spelling help, never a menu of the winning answers.
// Broad country/player catalogs retain the familiar early autocomplete.
function boardSuggestionMode(catalog, boardSize, enabled = true) {
  // An editorially expanded candidate pool can opt into early autocomplete.
  if (enabled === "browse") return "browse";
  const size = new Set(catalog.map(item => normalize(item.name))).size;
  if (!enabled || (size <= 60 && size <= boardSize * 2)) return "recall";
  return enabled === "spelling" || size <= 60 ? "spelling" : "browse";
}
function boardSuggestions(query, catalog, boardSize, enabled = true, askForDetail = [], prepared) {
  if (askForDetail.some(term => normalize(term) === normalize(String(query || "")))) return [];
  const mode = boardSuggestionMode(catalog, boardSize, enabled);
  if (mode === "recall") return [];
  if (mode === "spelling" && normalize(query).replace(/ /g, "").length < 3) {
    // Real short names, symbols and aliases can still confirm a known answer.
    const q = normalize(query);
    if (!q) return [];
    return catalog.filter(item => [item.name, ...(item.aliases || []), ...(item.literalAliases || [])]
      .some(term => normalize(term) === q)).slice(0, 8);
  }
  return countrySuggestions(query, catalog, prepared);
}
// Suggestion scoring only needs distances up to two. Skip the common prefix,
// then try substitution, deletion and insertion at the first mismatch.
// The edit budget bounds recursion to at most two levels.
function spellingDistance(a,b,limit,j=0,end=b.length,i=0) {
  if (Math.abs((a.length-i)-(end-j)) > limit) return Infinity;
  while (i<a.length && j<end && a[i]===b[j]) { i++; j++; }
  if (i===a.length || j===end) return (a.length-i)+(end-j);
  if (!limit) return Infinity;
  return 1+Math.min(
    spellingDistance(a,b,limit-1,j+1,end,i+1),
    spellingDistance(a,b,limit-1,j,end,i+1),
    spellingDistance(a,b,limit-1,j+1,end,i));
}
function termDistance(q,term,allowance) {
  let distance=spellingDistance(q,term,allowance);
  // Pass word boundaries instead of allocating split strings per key.
  let start=0, end=term.indexOf(" ");
  while(end!==-1) {
    distance=Math.min(distance,spellingDistance(q,term,allowance,start,end));
    start=end+1;
    end=term.indexOf(" ",start);
  }
  if(start) distance=Math.min(distance,spellingDistance(q,term,allowance,start));
  return distance;
}
function suggestionTerms(country) {
  const name=normalize(country.name);
  const terms=[name];
  if (Array.isArray(country.aliases)) for (const alias of country.aliases) terms.push(normalize(alias));
  const aliases=countryAliasesByTarget.get(countryAliases[name] || name);
  if (aliases) terms.push(...aliases);
  return terms;
}
function countrySuggestions(query,countryCatalog,prepared) {
  const q=normalize(query);
  const literal=String(query || "").trim().normalize("NFKC").toLowerCase();
  if(!q) return literal ? countryCatalog.filter(country=>(country.literalAliases || []).some(alias=>String(alias).trim().normalize("NFKC").toLowerCase()===literal)).slice(0,8) : [];
  const matches=[];
  // Once eight direct matches exist no spelling suggestion can be displayed.
  // Keep scanning for better direct matches and alphabetical tie breakers.
  let direct=0;
  const wordPrefix=q.includes(" ") ? null : " "+q;
  for(let i=0;i<countryCatalog.length;i++) {
    const country=countryCatalog[i];
    const terms=prepared ? prepared[i] : suggestionTerms(country);
    let score=country.literalAliases?.some(alias=>String(alias).trim().normalize("NFKC").toLowerCase()===literal)?-1:Infinity;
    for(const term of terms) {
      if(term===q) score=-1;
      else if(term.startsWith(q)) score=Math.min(score,0);
      else if(wordPrefix && term.includes(wordPrefix)) score=Math.min(score,1);
      else if(term.includes(q)) score=Math.min(score,2);
      else if(q.length>=3 && score>4 && direct<8) {
        const allowance=q.length>=7?2:1;
        score=Math.min(score,3+termDistance(q,term,allowance));
      }
    }
    if(score<3) direct++;
    if(Number.isFinite(score)) matches.push({country,score});
  }
  return matches.sort((a,b)=>a.score-b.score||a.country.name.localeCompare(b.country.name)).slice(0,8).map(item=>item.country);
}
// Search can include related names without changing the set against which
// Enter resolves a typed alias, spelling, or previously unambiguous prefix.
function boardPicker(catalog, puzzle, additions = [], expanded = false) {
  const guardShort = !expanded && boardSuggestionMode(catalog,puzzle.boardLimit,puzzle.suggestions) !== 'browse';
  const extra = new Map();
  for (const name of additions) {
    if (catalogGuessResult(name,catalog,puzzle.askForDetail).reason === 'unmatched') {
      extra.set(normalize(name),{name,code:'',flag:'',menuOnly:true});
    }
  }
  const menu = extra.size ? catalog.concat([...extra.values()]) : catalog;
  // The menu is fixed for this board. Keep prepared terms local to its lifetime.
  const prepared = menu.map(suggestionTerms);
  return {
    suggest(query) {
      // On newly searchable boards one letter is too broad. Preserve exact
      // symbols and aliases, then allow prefix search from two letters.
      const matches = boardSuggestions(query,menu,puzzle.boardLimit,'browse',puzzle.askForDetail,prepared);
      if (!guardShort || normalize(query).length >= 2) return matches;
      return matches.filter(item=>[item.name,...(item.aliases||[]),...(item.literalAliases||[])]
        .some(term=>normalize(term)===normalize(query)));
    },
    resolve(value,selected) {
      const option = extra.get(normalize(value));
      if (selected && option?.name === value) return {entry:option};
      return catalogGuessResult(value,catalog,puzzle.askForDetail);
    }
  };
}
  return {boardPicker,normalize,canonicalCountry,editDistance,countrySuggestions,resolveCatalogGuess,catalogGuessResult,boardSuggestionMode,boardSuggestions};
});
