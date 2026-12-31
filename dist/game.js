(async function startGoFigure() {
const catalog = await window.GoFigureCatalog;
await window.GoFigureSocial?.ready;
const gameStorage = window.GoFigureStorage || localStorage;
const {manifest,edition,gameDate,payload,shareReferral} = catalog;
const reviewMode = !!window.GoFigureUrlContext?.reviewMode;
if (!payload) return;
const baseball = catalog.sport === "baseball";
// Player-based games share the same interaction and result views.
const football = catalog.sport === "football";
const playerSport = football || baseball;
const popCulture = catalog.sport === "pop-culture";
const entityGame = playerSport || popCulture;
const boardAssistsEnabled = reviewMode && !entityGame && window.GoFigureBoardAssistConfig?.enabled === true;
const boardAssists = window.GoFigureBoardAssists;
const questionStyle = baseball ? "baseball" : popCulture ? "pop-culture" : football ? "football" : "country-games";
const gameId = catalog.gameId || (baseball ? "mlb" : popCulture ? "pop" : football ? "nfl" : "country");
const defaultGameName = catalog.gameName || (baseball ? "MLB" : popCulture ? "Pop Culture" : football ? "NFL" : "World");
// Local authoring previews reuse the live renderer without posing as Pop Culture.
const reviewLabel = reviewMode && ["World History", "History", "Nature & Science"].includes(catalog.reviewLabel) ? catalog.reviewLabel : null;
const gameName = reviewLabel === "World History" ? "History" : reviewLabel || defaultGameName;
const theme = window.GoFigureGames?.themeName?.(gameId, catalog.themeLabel || payload.theme || "") ?? (catalog.themeLabel || payload.theme || "");
const forFun = () => !reviewMode && !!gameDate && window.GoFigureDailySelection?.read(gameDate)?.locked && !window.GoFigureDailySelection.isScored(gameId,gameDate);
const forFunNote = () => forFun() ? `<p class="message for-fun-note">For fun · Your daily total stays unchanged.</p>` : "";
const showFootballBoardHints = football && !baseball && footballBoardUsesTeamHints(edition, theme);
const entity = entityGame ? payload.entity : "country";
const entities = popCulture ? payload.entities || "answers" : playerSport ? payload.entities || (entity === "team" ? "teams" : "players") : "countries";
const basePuzzles = payload.questions;
const puzzles = entityGame ? basePuzzles : [
  basePuzzles[0],
  basePuzzles[1],
  {...payload.countryGames.oddOneOut,type:"odd-one-out"},
  basePuzzles[4],
  {...basePuzzles[3],type:"country-board",boardLimit:Math.min(basePuzzles[3].rows.length, Math.max(1, Math.trunc(Number(basePuzzles[3].boardLimit) || 7)))}
];
const boardContextEnabled = !entityGame && !!puzzles[4]?.assistData && !!boardAssists;
// Keep public landing pages readable at their own URLs. Selection is required
// when starting or resuming play, rather than redirecting a fresh visit.
if (!reviewMode && gameDate && window.GoFigureDailySelection) {
  try { await window.GoFigureDailySelection.load(gameDate); } catch { /* Start still fails closed. */ }
}
async function requireDailySelection() {
  const selection = window.GoFigureDailySelection;
  if (reviewMode || !gameDate || !selection || selection.read(gameDate)?.locked) return true;
  return selection.ensure(gameDate,{game:gameId});
}
const existingStorageKey = (baseball ? `go-figure-mlb-v${payload.revision || 1}-` : popCulture ? `go-figure-pop-v${payload.revision || 1}-` : football ? `go-figure-football-v${payload.revision || 1}-` : "go-figure-country-v5-") + edition + (!entityGame && payload.revision ? `-r${payload.revision}` : "");
const storageKey = (boardAssistsEnabled ? "go-figure-assist-prototype-v3-" : "") + (window.GoFigureGames?.storageKey(gameId,edition,payload) || existingStorageKey);
const previousCountryStorageKeys = ["go-figure-country-v4-","go-figure-country-v3-","go-figure-country-v2-","go-figure-country-v1-"].map(prefix=>prefix+edition);
const scoring = window.GoFigureScoring;
const {MAX_GAME_POINTS,roundPoints,scoreCountryBoard} = scoring;
const scoringVersion = () => state ? state.scoringVersion || 1 : 2;
const maxPointsForRound = index => scoring.maxPointsForRound(index, scoringVersion());
const scoreFreeForm = (index, converted, wrongGuesses) => scoring.scoreFreeForm(index, converted, wrongGuesses, scoringVersion());
const statPrompt = playerSport ? "Guess the stat" : "What do the numbers show?";
const escapeRevealText = value => String(value).replace(/[&<>\"]/g, character => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[character]));
const roundThreePrompt = puzzles[2].comparisonPrompt || (popCulture ? "Find the odd one out" : puzzles[2].oddThreshold ? (baseball && puzzles[2].oddPrompt || "Who had the fewest?") : "Pick the country outside the top five");
const rankingPrompt = "Rank from highest to lowest";
// Country boards use absolute totals for these measures. Keep per-person,
// percentage, density, and per-unit measures named as curated so their basis
// stays explicit without calling every non-total measure "per capita".
const totalCountryBoardMetrics = new Set([
  "Air freight carried",
  "Air passengers carried",
  "Air passengers carried by registered airlines",
  "Container port traffic",
  "Departures by registered airlines",
  "Exports of goods and services",
  "Farmed fish and seafood production",
  "Foreign currency and gold reserves",
  "Forest area",
  "Freshwater withdrawn each year",
  "Grain production",
  "Greenhouse gas emissions",
  "High-technology exports",
  "Imports of goods and services",
  "Land area",
  "Length of railway lines",
  "Money sent home from abroad",
  "Rail freight moved",
  "Rail passenger travel",
  "Renewable freshwater resources",
  "Shipping containers handled at ports",
  "Wild fish and seafood catch",
  "Wild fish catch by weight"
]);
function countryBoardContextTitle(puzzle) {
  if (puzzle.unrankedBoard && puzzle.boardTitle) return puzzle.boardTitle;
  let metric = puzzle.answer;
  if ((puzzle.totalMeasure || totalCountryBoardMetrics.has(metric)) && !/\b(?:total|gross)\b/i.test(metric)) {
    metric = `total ${metric[0].toLowerCase()}${metric.slice(1)}`;
  } else {
    metric = `${metric[0].toLowerCase()}${metric.slice(1)}`;
  }
  const unit = puzzle.unitFormat?.suffix;
  if (unit?.startsWith("%") && !metric.includes("%")) metric += ` (${unit})`;
  const scopePhrases = {Islands: ' island countries', Americas: ' in the Americas', Mediterranean: ' Mediterranean countries', 'East Asia & Pacific': ' in East Asia and the Pacific'};
  const scope = puzzle.sourceScope && puzzle.sourceScope !== 'world' ? scopePhrases[puzzle.sourceScope] || ` in ${puzzle.sourceScope}` : '';
  return `Top ${puzzle.boardLimit}${scope} · ${metric}`;
}
const footballPositions = {
  quarterbacks: "QBs",
  "wide receivers": "WRs",
  "running backs": "RBs",
  "tight ends": "TEs"
};
function footballQuestionNote(note = "") {
  const [group, ...period] = note.split(" · ");
  const season = period.join(" · ");
  const draftNight = theme.startsWith("Draft Night");
  if (draftNight && group === "Rookies") return season || "";
  const position = group.replace(/^Rookie /i, "").toLowerCase();
  const abbreviation = footballPositions[position];
  const label = abbreviation
    ? (!draftNight && /^Rookie /i.test(group) ? `Rookie ${abbreviation}` : abbreviation)
    : group;
  return [label, season].filter(Boolean).join(" · ");
}
const game = document.querySelector("#game");
function animateQuestionEntry() {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  for (const element of game.children) {
    element.animate?.([{opacity: .35, transform: "translateY(8px)"}, {opacity: 1, transform: "translateY(0)"}], {duration: 210, easing: "cubic-bezier(.2,.7,.3,1)"});
  }
}
function scorecardHeadline(points) {
  return points === MAX_GAME_POINTS ? "Perfect score" : points >= 11 ? "Well played" : points >= 6 ? "Nice work" : "Puzzle complete";
}
function startWelcomeMotion() {
  const welcome = game.querySelector('.welcome');
  if (!welcome || welcome.dataset.motionStarted || document.querySelector('#how-to-play-dialog')?.open) return;
  welcome.dataset.motionStarted = 'true';
  if (baseball) welcome.querySelector('.baseball-diamond')?.classList.add('is-playing');
  else if (popCulture) welcome.querySelector('.pop-intro-art')?.classList.add('is-playing');
  else if (football) animateFootballPlay(welcome.querySelector('.football-play-diagram'));
  else {
    const atlas = welcome.querySelector('.atlas-route');
    if (!atlas) return;
    atlas.dataset.playMotion = 'true';
    if (atlas.classList.contains('is-ready')) atlas.classList.add('draw-route');
  }
}

// An overnight tab keeps its answers, but makes today's game easy to find.
function updateDailyRollover() {
  if (reviewMode || !gameDate || document.hidden || !window.GoFigureGames || window.GoFigureGames.pacificDate() <= gameDate || document.querySelector('#daily-rollover-notice')) return;
  const notice = document.createElement('aside');
  notice.id = 'daily-rollover-notice';notice.className = 'shell daily-rollover-notice';notice.setAttribute('role', 'status');
  const label = document.createElement('strong');label.textContent = "Today’s puzzle is ready";
  const link = document.createElement('a');link.href = location.pathname;link.textContent = "Play today’s puzzle →";
  notice.append(label, link);document.querySelector('.mast').after(notice);
}
window.addEventListener('focus', updateDailyRollover);
window.addEventListener('pageshow', updateDailyRollover);
document.addEventListener('visibilitychange', updateDailyRollover);
setInterval(updateDailyRollover, 60000);
updateDailyRollover();

const otherGames = document.querySelector("#other-games");
const progress = document.querySelector("#progress");
const roundTrack = document.querySelector("#round-track");
const analytics = {track(name, properties = {}) {
  if (reviewMode) return;
  window.GoFigureAnalytics?.track(name, {game_id: gameId, game_date: gameDate, for_fun: !!forFun(), ...properties});
}};
const questionProperties = (puzzle, round) => ({
  edition,
  ...window.GoFigureQuestionAnalytics?.questionIdentity(puzzle, puzzles.indexOf(puzzle) + 1),
  question_number: puzzles.indexOf(puzzle) + 1,
  question_type: puzzle.type,
  difficulty: puzzle.level,
  answer_mode: round.converted ? "converted_choice" : puzzle.type === "choice" ? "multiple_choice" : puzzle.type === "ranking" ? "ranking" : puzzle.type === "country-board" ? "country_board" : puzzle.type === "odd-one-out" ? "odd_one_out" : "free_form",
  question_style: questionStyle,
  referral_source: state?.referralSource || (shareReferral ? "scorecard" : null)
});
// Navigation is session-local: reviewing an old answer never creates a new attempt.
let revealVisit=null;
function revealSeconds(){return revealVisit?Math.round((revealVisit.visibleMs+(revealVisit.activeAt===null?0:Date.now()-revealVisit.activeAt))/1000):0;}
document.addEventListener('visibilitychange',()=>{if(!revealVisit)return;if(document.hidden&&revealVisit.activeAt!==null){revealVisit.visibleMs+=Date.now()-revealVisit.activeAt;revealVisit.activeAt=null;}else if(!document.hidden)revealVisit.activeAt=Date.now();});
window.addEventListener('pagehide',event=>{if(revealVisit)analytics.track('question_reveal_left',{...revealVisit.properties,reason:'page_exit',visible_seconds:revealSeconds(),restorable:!!event.persisted});});
function trackQuestionCompleted(puzzle, round) {
  const attempts = round.choiceAttempts?.length ?? (puzzle.type === "country-board" ? round.guesses.length
    : puzzle.type === "odd-one-out" ? (round.selected === undefined ? 0 : 1)
    : puzzle.type === "free" && !round.converted
      ? round.guesses.length + (round.solved ? 1 : 0)
      : round.solved || puzzle.type === "choice" || round.converted || puzzle.type === "ranking" ? 1 : round.guesses.length);
  analytics.track("question_completed", {
    ...questionProperties(puzzle, round),
    outcome: round.solved ? "correct" : round.outcome === "Partial credit" ? "partial_credit" : round.outcome === "Gave up" ? "gave_up" : "incorrect",
    solved: !!round.solved,
    points: round.score,
    points_available: maxPointsForRound(state.index),
    attempts,
    duration_seconds: round.analyticsStartedAt ? Math.round((Date.now() - round.analyticsStartedAt) / 1000) : null
  });
}
const {createFreshState,restoreSavedState} = window.GoFigureState;
const fresh = () => createFreshState(puzzles,startRound);
function restore() {
  return restoreSavedState({
    storage: gameStorage,
    storageKey,
    previousKeys: entityGame || boardAssistsEnabled ? [] : previousCountryStorageKeys,
    edition,
    puzzles,
    startRound,
    rankingIndices,
    maxPointsForRound: scoring.maxPointsForRound,
    scoreCountryBoard
  });
}
let state = restore();
if (state && !(await requireDailySelection())) return;
let cloudSubmission = null, cloudAlreadyCompleted=false;
function recordCompletedGame() {
  if (reviewMode || !window.GoFigureHistory || !state || state.historyEligible === false || state.rounds.length !== 5 || state.rounds.some(round => !Number.isInteger(round.score))) return;
  const score = state.rounds.reduce((sum, round) => sum + round.score, 0);
  try {
    window.GoFigureHistory.recordCompletion({storage: gameStorage, game: gameId, edition, score, date: gameDate});
  } catch {}
}
if (!reviewMode) {
  try { window.GoFigureHistory?.importSavedCompletions(gameStorage); } catch {}
  recordCompletedGame();
  window.GoFigureHistoryUI?.bindStats(game);
}
let reviewIndex = null;
if (boardAssistsEnabled) window.GoFigureJumpToBoard = () => {
  state = fresh();
  state.index = 4;
  state.rounds.slice(0, 4).forEach(round => { round.score = 0; round.solved = false; round.outcome = "Skipped in prototype"; });
  save();
  show("heading");
};
if (state && shareReferral && state.referralSource !== "scorecard") {
  state.referralSource = "scorecard";
  save();
}
let feedback = "";
async function startDailyGame() {
  if (!(await requireDailySelection())) return;
  if(window.GoFigureSocialGameReady){await window.GoFigureSocialGameReady;if(cloudAlreadyCompleted)return;if(state?.index===5){show();return;}}
  state = fresh();
  state.historyEligible = !reviewMode;
  state.startedAt = Date.now();
  state.referralSource = shareReferral ? "scorecard" : null;
  analytics.track("game_started", { edition, question_count: puzzles.length, question_style: questionStyle, referral_source: state.referralSource });
  save();
  show("heading", undefined, true);
}
const {normalize, canonicalCountry, boardPicker} = window.GoFigureText;
const countryRegionNames = new Intl.DisplayNames(["en"],{type:"region"});
const countryNameOverrides = {
  CN:"China", CV:"Cape Verde (Cabo Verde)", CG:"Republic of the Congo (Congo-Brazzaville)",
  CI:"Ivory Coast (Côte d’Ivoire)", CD:"DR Congo (Congo-Kinshasa)",
  PS:"Palestine", TR:"Turkey (Türkiye)", CZ:"Czech Republic (Czechia)", NR:"Nauru"
};
const countryCodes = `AF AL DZ AD AO AG AR AM AU AT AZ BS BH BD BB BY BE BZ BJ BT BO BA BW BR BN BG BF BI CV KH CM CA CF TD CL CN CO KM CG CR CI HR CU CY CZ KP CD DK DJ DM DO EC EG SV GQ ER EE SZ ET FJ FI FR GA GM GE DE GH GR GD GT GN GW GY HT HN HU IS IN ID IR IQ IE IL IT JM JP JO KZ KE KI KW KG LA LV LB LS LR LY LI LT LU MG MW MY MV ML MT MH MR MU MX FM MC MN ME MA MZ MM NA NR NP NL NZ NI NE NG MK NO OM PK PW PS PA PG PY PE PH PL PT QA KR MD RO RU RW KN LC VC WS SM ST SA SN RS SC SL SG SK SI SB SO ZA SS ES LK SD SR SE CH SY TJ TZ TH TL TG TO TT TN TR TM TV UG UA AE GB US UY UZ VU VA VE VN YE ZM ZW`.split(/\s+/);
const countryFlagForCode = code => String.fromCodePoint(...[...code].map(letter => 127397 + letter.charCodeAt(0)));
const countryCatalog = countryCodes.map(code=>{
  const name=countryNameOverrides[code] || countryRegionNames.of(code);
  return {code,name,key:canonicalCountry(name),flag:countryFlagForCode(code)};
}).sort((a,b)=>a.name.localeCompare(b.name));
function countryCodeForName(value) {
  const key=canonicalCountry(value);
  return countryCatalog.find(country=>country.key===key)?.code || null;
}
function countryCodeFromFlag(flag) {
  const points=[...String(flag || "")].map(character=>character.codePointAt(0));
  if(points.length!==2 || points.some(point=>point<127462 || point>127487)) return null;
  return String.fromCharCode(...points.map(point=>point-127397));
}
function countryHitFeedback(puzzle, index, hits) {
  return `${displayCountryName(puzzle.rows[index][1])} ${puzzle.unrankedBoard ? "is on the board" : `is #${puzzle.rows[index][3] ?? index + 1}`} · ${hits} found.`;
}
function reconcileCountryBoardGuesses() {
  const round=state?.rounds?.[4];
  if(!round || !Array.isArray(round.guesses)) return;
  const boardRows=puzzles[4].rows.slice(0,puzzles[4].boardLimit);
  const hits=new Set(round.hits || []);
  let changed=false;
  let restoredHit=-1;
  const normalizedGuesses=[];
  for(const priorGuess of round.guesses) {
    const text=String(priorGuess || "");
    const savedCode=text.match(/^iso:([A-Z]{2})$/)?.[1];
    const code=savedCode || countryCodeForName(text);
    const key=code?`iso:${code}`:canonicalCountry(text);
    if(key!==priorGuess) changed=true;
    if(!normalizedGuesses.includes(key)) normalizedGuesses.push(key);
    if(code) {
      const hitIndex=boardRows.findIndex(row=>countryCodeFromFlag(row[0])===code);
      if(hitIndex>=0 && !hits.has(hitIndex)) {hits.add(hitIndex);changed=true;restoredHit=hitIndex;}
    }
  }
  if(changed) {
    round.guesses=normalizedGuesses;
    round.hits=[...hits];
    if(round.score!==null) {
      round.score=boardScore(round);
      round.solved=round.score===5;
      if(round.outcome!=="Gave up") round.outcome=round.solved?"Five hits":round.score?"Partial credit":"Incorrect";
      round.pairReport=boardReport(puzzles[4], round);
    }
    if(restoredHit>=0 && round.score===null) round.boardFeedback=countryHitFeedback(puzzles[4],restoredHit,hits.size);
    save();
  }
}
if (!entityGame) reconcileCountryBoardGuesses();
function expandableCountryList(rows, {limit, expanded, label, boardClass = "", id = "expand"}) {
  const more = rows.length - limit;
  return `<ol class="board ${boardClass}" aria-label="${label}">${rows.slice(0, limit).join("")}</ol>
    ${more > 0 ? `<button type="button" class="text-button" id="${id}" aria-expanded="${!!expanded}"
      aria-controls="extra-countries" data-extra-count="${more}">${expandLabel(more, expanded)}</button>
      <ol class="board extra-countries ${boardClass.includes("football-choice-figures") ? "football-choice-figures" : ""}" id="extra-countries" aria-label="More ranked entries" start="${limit + 1}" ${expanded ? "" : "hidden"}>${rows.slice(limit).join("")}</ol>` : ""}`;
}
function expandLabel(count, expanded) {
  return expanded ? `Show fewer ${entities}` : `Show ${count} more ${Number(count) === 1 ? entity : entities}`;
}
const ROW_REVEAL_STEP_MS = 260;
const RANKING_REVEAL_STEP_MS = 420;
function countryBoardRows(puzzle, round, finished, revealUnfound = false) {
  const hits = new Set(round.hits || []);
  const entries = finished ? puzzle.rows : puzzle.rows.slice(0, puzzle.boardLimit);
  return entries.map(([flag, country, value, rank], index) => {
    const found = hits.has(index);
    const known = finished || found;
    const reveal = finished && revealUnfound && !found && index < puzzle.boardLimit;
    const continent = !known && popCulture ? puzzle.boardClues?.[index] || "" : !entityGame && !known
      ? puzzle.assistData?.countries?.[countryCodeFromFlag(flag)]?.continent : "";
    const hintTeams = !entityGame || showFootballBoardHints ? puzzle.boardTeamHints?.[index] : null;
    const countryLabel = known
      ? `${hintTeams?.length ? "" : entryMark(puzzle, country, flag)}${displayCountryName(country)}`
      : '<span class="country-slot" aria-hidden="true">········</span><span class="sr-only">Hidden ' + entity + '</span>';
    const countryContent = reveal
      ? `<span class="country-slot country-reveal-placeholder" aria-hidden="true">········</span><span class="country-reveal-name">${countryLabel}</span>`
      : countryLabel;
    return `<li class="row country-answer${found ? " is-hit" : ""}${reveal ? " reveal-country" : ""}">
      <span class="rank">${puzzle.unrankedBoard ? "•" : rank ?? index + 1}${teamMarks(hintTeams)}</span><span class="country">${countryContent}</span>
      <span class="value${continent ? " continent-clue" : ""}">${known ? (puzzle.hideBoardValues ? "" : formatFigure(puzzle, value, true)) : continent || ""}</span></li>`;
  });
}
function countryBoardView(puzzle, round, finished, revealUnfound, guessControls) {
  return guessControls + expandableCountryList(countryBoardRows(puzzle, round, finished, revealUnfound), {
    limit: puzzle.boardLimit, expanded: round.boardExpanded, label: entityGame ? puzzle.boardTitle || puzzle.answer : `Top ${puzzle.boardLimit} ${entities}`,
    boardClass: puzzle.boardTeamHints && (!entityGame || showFootballBoardHints) ? "country-board board-with-team-hints" : "country-board", id: "expand-board"
  });
}
function revealCountryBoard() {
  game.querySelectorAll(".country-board .reveal-country").forEach((row, step) => {
    window.setTimeout(() => {
      if (!row.isConnected) return;
      // Remove the dots before the answer starts fading in.
      row.querySelector(".country-reveal-placeholder").remove();
      row.classList.add("country-uncovered");
      if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) playHaptic("row");
    }, 150 + step * ROW_REVEAL_STEP_MS);
  });
}
function oddOneOutView(puzzle, round, finished) {
  if (puzzle.oddRule && finished) {
    const entries = [...puzzle.rows.map((row, index) => ({row, odd:false, picked:round.selected===index})),{row:[puzzle.oddOut.flag,puzzle.oddOut.country,puzzle.oddOut.value],odd:true,picked:round.selected==="odd-out"}];
    return `<section class="odd-order"><ul class="board pop-rule-results" aria-label="Category check">${entries.map(({row,odd,picked})=>`<li class="row${odd ? " odd-answer" : ""}"><span class="rank" aria-hidden="true">${odd ? "×" : "✓"}</span><span class="country">${row[1]}${picked ? '<span class="odd-result-note">Your pick</span>' : ""}</span><span class="value">${row[2]}</span></li>`).join("")}</ul></section>`;
  }
  const {flag, country, value, rank} = puzzle.oddOut;
  const oddRow = [flag, country, value, rank];
  if (!finished) {
    const choices = round.options.map((option, index) => {
      const [flag, country] = option === "odd-out" ? oddRow : puzzle.rows[option];
      return `<li><button type="button" data-odd-choice="${index}" class="odd-choice${round.choiceAttempts?.includes(option) ? " is-eliminated" : ""}"${round.choiceAttempts?.includes(option) ? " disabled" : ""}>
        <span class="odd-choice-letter" aria-hidden="true">${String.fromCharCode(65 + index)}</span>
        <span class="odd-choice-mark">${entryMark(puzzle, country, flag)}</span>
        <span class="odd-choice-country">${displayCountryName(country)}</span>
      </button></li>`;
    }).join("");
    return `<ol class="odd-choices" aria-label="Answer choices">${choices}</ol>`;
  }

  const pickedRow = puzzle.rows[round.selected];
  const ordered = [...puzzle.rows.slice(0, 5), oddRow]
    .map((row, index) => ({row, rank: row[3] ?? index + 1}))
    .sort((a, b) => a.rank - b.rank);
  const rows = ordered.map(({row, rank}) => {
    const [flag, country, value] = row;
    const isOdd = row === oddRow;
    const note = isOdd ? (puzzle.comparisonLabel || (puzzle.oddThreshold ? "Fewest" : "Outside the top five")) : row === pickedRow ? "Your pick" : "";
    return `<li class="row${isOdd ? " odd-answer" : ""}"><span class="rank">${rank}</span>
      <span class="country">${entryMark(puzzle, country, flag)}${displayCountryName(country)}
      ${note ? `<span class="odd-result-note">${note}</span>` : ""}</span>
      <span class="value">${formatFigure(puzzle, value, true)}</span></li>`;
  }).join("");
  return `<section class="odd-order"><h3>Actual order</h3><p class="message">${puzzle.comparisonOrderLabel || "Highest to lowest"}</p>
    <ol class="board" aria-label="Actual order">${rows}</ol></section>`;
}
function finishCountryBoard(puzzle,round,outcome,lastGuessHit) {
  round.score=boardScore(round);
  round.solved=round.score===5;
  round.outcome=round.solved?"Five hits":outcome==="Gave up"?"Gave up":round.score?"Partial credit":"Incorrect";
  round.pairReport=boardReport(puzzle, round);
  trackQuestionCompleted(puzzle,round);
  const haptic = outcome === "Gave up" ? "revealed" : lastGuessHit ? "correct" : "wrong";
  save();
  show("reveal", haptic);
}
function rankingComparison(puzzle, round, revealPlacements) {
  const submitted = round.submittedOrder || round.order;
  const correct = round.correctOrder || rankingIndices(puzzle);
  const column = (label, order, comparison) => `<section class="ranking-column"><h3>${label}</h3><ol>${order.map((rowIndex, position) => {
    const [flag, country, value] = puzzle.rows[rowIndex];
    const correctPosition = correct.indexOf(rowIndex);
    const isRight = correctPosition === position;
    const result = comparison ? (isRight ? "Right position" : `Belongs at ${correctPosition + 1}`) : "";
    return `<li class="ranking-result ${comparison ? (isRight ? "right" : "moved") : ""}" style="--position-delay: ${position * RANKING_REVEAL_STEP_MS}ms"><span class="rank">${position + 1}</span><span class="country">${entryMark(puzzle, country, flag)}${displayCountryName(country)}</span><span class="value">${formatFigure(puzzle, value, true)}</span>${result ? `<span class="position-result"><span class="position-mark" aria-hidden="true">${isRight ? "✓" : "×"}</span> ${result}</span>` : ""}</li>`;
  }).join("")}</ol></section>`;
  return `<div class="ranking-comparison${revealPlacements ? " reveal-placements" : ""}${round.solved ? " perfect-ranking" : ""}" style="--positions: ${correct.length}" aria-label="Your submitted ranking compared with the correct ranking">${column("Your order", submitted, true)}${column("Correct order", correct, false)}</div>`;
}
function rankingCreditLabel(round, maxPoints) {
  return round.rankingScoring === "pairs" ? round.pairReport : `${roundPoints(round)} of ${maxPoints} correct`;
}
function save() {
  try { gameStorage.setItem(storageKey, JSON.stringify(state)); } catch {}
  recordCompletedGame();
  if (!reviewMode && window.GoFigureSocial?.user && state?.historyEligible !== false && state?.rounds.every(r=>Number.isInteger(r.score))) {
    if(!cloudSubmission) cloudSubmission=window.GoFigureSocial.submit(gameId,gameDate,edition,state,payload).then(result=>{if(["accepted","existing"].includes(result.status)){state.socialAccepted=true;try{gameStorage.setItem(storageKey,JSON.stringify(state));}catch{}}const node=document.querySelector("#social-save-status [data-save-status]");if(node)node.textContent=result.status==="accepted"||result.status==="existing"?"Saved to your account":"Saved on this device";}).catch(error=>{cloudSubmission=null;const node=document.querySelector("#social-save-status [data-save-status]");if(node)node.textContent=error.status===409?"Saved on this device · Reload to check your first score":error.status===400?"Saved on this device · Not added to the leaderboard":"Saved on this device · Sync pending";});
  }
}
window.GoFigureSocial?.subscribe(detail=>{
  if(!state || detail?.type!=="result_saved" || detail.game!==gameId || detail.date!==gameDate || detail.owner!==window.GoFigureSocial?.user?.id)return;
  state.socialAccepted=["accepted","existing"].includes(detail.status);
  try{gameStorage.setItem(storageKey,JSON.stringify(state));}catch{}
  const note=document.querySelector("#social-save-status [data-save-status]");
  if(note)note.textContent=state.socialAccepted?"Saved to your account":"Saved to private history · Day closed";
});
const HAPTIC_PATTERNS = {
  correct: [14, 26, 18],
  wrong: 16,
  partial: [9, 24, 9],
  revealed: 10,
  row: 8
};
function playHaptic(kind) {
  if (document.hidden || typeof navigator.vibrate !== "function") return;
  try {
    navigator.vibrate(HAPTIC_PATTERNS[kind]);
  } catch {}
}
game.addEventListener("animationstart", event => {
  if (event.animationName === "arcade-placement-reveal" && event.target.matches(".ranking-result") && event.target.closest(".ranking-column") === game.querySelector(".ranking-column")) {
    playHaptic("row");
  }
});
function animatePoints(counter, points, {duration = 620, finishOnLastFrame = false, onComplete} = {}) {
  const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  if (!counter || !points || reducedMotion) {
    if (counter) counter.textContent = String(points);
    onComplete?.();
    return;
  }
  const started = performance.now();
  function tick(now) {
    if (!counter.isConnected) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { counter.textContent = String(points); onComplete?.(); return; }
    // A frame's timestamp can precede work started later in that same frame.
    const progress = Math.max(0, Math.min(1, (now - started) / duration));
    const eased = 1 - Math.pow(1 - progress, 3);
    counter.textContent = String(finishOnLastFrame && progress < 1 ? Math.floor(points * eased) : Math.round(points * eased));
    if (progress < 1) requestAnimationFrame(tick);
    else onComplete?.();
  }
  requestAnimationFrame(tick);
}
function flashCountryMiss() {
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
  game.querySelector(".result-heading")?.classList.remove("is-fresh");
  game.classList.remove("country-miss-flash");
  void game.offsetWidth;
  game.classList.add("country-miss-flash");
}
game.addEventListener("animationend", event => {
  if (event.target === game && event.animationName === "arcade-country-miss") {
    game.classList.remove("country-miss-flash");
  }
});
function focusScreenStart(selector) {
  game.querySelector(selector).focus({preventScroll: true});
  window.scrollTo(0, 0);
}
function visibleViewport() {
  const top = window.visualViewport?.offsetTop || 0;
  return {top, bottom: top + (window.visualViewport?.height || window.innerHeight)};
}
function placeCountrySuggestions() {
  const list = game.querySelector("#country-suggestions:not([hidden])");
  if (!list) return;
  const input = list.previousElementSibling.getBoundingClientRect();
  const viewport = visibleViewport();
  const below = viewport.bottom - input.bottom - 8;
  const above = input.top - viewport.top - 8;
  const opensUp = below < list.scrollHeight && above > below;
  list.classList.toggle("opens-up", opensUp);
  list.style.setProperty("--suggestion-space", `${Math.max(0, Math.floor(opensUp ? above : below))}px`);
}
function keepCountryGuessVisible() {
  const input = game.querySelector("#country-guess-form input");
  const firstRow = game.querySelector(".country-board .country-answer");
  if (!input || document.activeElement !== input || !firstRow) return;
  const viewport = visibleViewport();
  // Keep the field visible while bringing the first board slot below it into view.
  const headroom = input.getBoundingClientRect().top - viewport.top - 8;
  const obscured = firstRow.getBoundingClientRect().bottom - viewport.bottom + 8;
  const shift = Math.min(headroom, obscured);
  if (shift > 0) window.scrollBy(0, shift);
}
(window.visualViewport || window).addEventListener("resize", () => {
  keepCountryGuessVisible();
  placeCountrySuggestions();
});
window.visualViewport?.addEventListener("scroll", placeCountrySuggestions);
window.addEventListener("scroll", placeCountrySuggestions, {passive: true});
// Only an interactive final board needs a search catalog. Scorecards and
// restored answers use footballGuessKey directly, without retaining player lists.
function entityBoardCatalog(names) {
  function byTarget(aliases) {
    const grouped = new Map();
    for (const [alias, target] of Object.entries(aliases || {})) {
      const key = normalize(target);
      if (!grouped.has(key)) grouped.set(key, []);
      grouped.get(key).push(alias);
    }
    return grouped;
  }
  const aliases = byTarget(payload.aliases);
  const literals = byTarget(payload.literalAliases);
  const empty = [];
  return names.map(name => {
    const key = normalize(name);
    return {name, code: "", flag: "", aliases: aliases.get(key) || empty, literalAliases: literals.get(key) || empty};
  });
}
// Separate the league expansion, alias indexing and picker preparation so
// each can run in its own idle period while a player ranks round four.
function* prepareBoard(puzzle) {
  const expanded = !!window.GoFigureAnswerCatalogs?.enabled(payload,gameId);
  let catalog = countryCatalog;
  if (entityGame) {
    const names = expanded ? window.GoFigureAnswerCatalogs.namesFor(payload,gameId) : payload.guessNames;
    yield;
    catalog = entityBoardCatalog(names);
    yield;
  }
  const picker = boardPicker(catalog, puzzle, window.GoFigureAnswerCatalogs?.menuNames?.(payload,gameId), expanded);
  return {catalog, picker};
}
let pendingBoard, readyBoard;
function warmBoard() {
  if (!pendingBoard || readyBoard || state?.index !== 3 || document.hidden) return;
  const step = pendingBoard.next();
  if (step.done) readyBoard = step.value;
  else window.requestIdleCallback(warmBoard);
}
function takeBoard(puzzle) {
  // A resume, fast tap or browser without idle callbacks completes any
  // remaining steps synchronously. No extra copy survives the board form.
  const work = pendingBoard || prepareBoard(puzzle);
  pendingBoard = null;
  if (readyBoard) {
    const board = readyBoard;
    readyBoard = null;
    return board;
  }
  let step = work.next();
  while (!step.done) step = work.next();
  return step.value;
}
function footballGuessKey(value) {
  const key = normalize(value);
  return Object.hasOwn(payload.aliases || {}, key) ? payload.aliases[key] : key;
}
function footballGuess(value, entry, catalog) {
  const key = footballGuessKey(value);
  // The picker already resolved typed names, prefixes and aliases to a catalog
  // entry. Only a menu addition can require a separate player surname lookup.
  if (entity !== "player" || (!entry.menuOnly && value === entry.name) || key !== normalize(value)) return key;
  const matches = new Set();
  for (const item of catalog) {
    const name = normalize(item.name);
    if (name === key) return key;
    if (name.replace(/ (jr|sr|ii|iii|iv|v)$/, "").split(" ").at(-1) === key) matches.add(name);
  }
  return matches.size > 1 ? null : matches.values().next().value || key;
}
function countryGuessHelp(remaining) {
  return `${remaining} ${remaining === 1 ? "guess" : "guesses"} left · one point per ${entity} found.`;
}
function boardScore(round) {
  return scoreCountryBoard(4, (round.hits || []).length);
}
function boardReport(puzzle, round) {
  return `You found ${(round.hits || []).length} of ${puzzle.boardLimit} ${entities} on the board.${(boardAssistsEnabled || boardContextEnabled) && round.lastMissFeedback ? ` Last guess: ${round.lastMissFeedback}` : ""}`;
}
function countryGuessView(status, remaining) {
  return `<form id="country-guess-form" autocomplete="off">
    <div class="country-autocomplete">
      <input aria-label="${popCulture ? "Guess an answer" : `Guess a ${entity}`}" aria-describedby="guess-help" aria-autocomplete="list" aria-controls="country-suggestions" aria-expanded="false" role="combobox" name="guess"
        placeholder="${popCulture ? "Guess an answer" : `Guess a ${entity}`}" maxlength="80" autocomplete="off" autocorrect="off"
        spellcheck="false" enterkeyhint="go" required>
      <ul id="country-suggestions" class="country-suggestions" role="listbox" aria-label="${popCulture ? "Answer" : playerSport ? (entity === "team" ? "Team" : "Player") : "Country"} suggestions" hidden></ul>
    </div>
    <button class="primary" type="submit">Guess</button>
  </form>
  <p class="message guess-status" role="status">${status}</p>
  <p class="message" id="guess-help">${countryGuessHelp(remaining)}</p>`;
}
const ATLAS_PATH = "M157 112 C203 98 230 166 264 185 S344 132 385 101 S490 75 546 125 C570 146 577 172 590 189";
function welcomeAtlas() {
  return `<div class="atlas-route" aria-hidden="true">
    <img src="/atlas-route.svg?v=5" width="720" height="288" alt="">
    <svg class="atlas-overlay" viewBox="0 0 720 288" focusable="false">
      <g fill="none" stroke-linecap="round" stroke-linejoin="round">
        <path class="atlas-line" d="${ATLAS_PATH}" stroke="var(--ink)" stroke-width="9"/>
        <path class="atlas-line" d="${ATLAS_PATH}" stroke="var(--accent)" stroke-width="4.5"/>
      </g>
      <g class="atlas-stops">
        <g transform="translate(157 112)"><circle r="17"/><text y="7.7">1</text></g>
        <g transform="translate(264 185)"><circle r="17"/><text y="7.7">2</text></g>
        <g transform="translate(385 101)"><circle r="17"/><text y="7.7">3</text></g>
        <g transform="translate(546 125)"><circle r="17"/><text y="7.7">4</text></g>
        <g transform="translate(590 189)"><circle r="17"/><text y="7.7">5</text></g>
      </g>
    </svg>
  </div>`;
}
function welcomeFootballPlay() {
  return `<svg class="football-play-diagram" viewBox="0 0 720 220" role="img" aria-label="Football play diagram showing X players and O defenders running routes.">
    <rect class="football-field-border" x="24" y="10" width="672" height="200"/>
    <path class="football-yard-lines" d="M108 10v200 M192 10v200 M276 10v200 M360 10v200 M444 10v200 M528 10v200 M612 10v200"/>
    <path class="football-hash-marks" d="M104 66h8 M104 74h8 M104 146h8 M104 154h8 M188 66h8 M188 74h8 M188 146h8 M188 154h8 M272 66h8 M272 74h8 M272 146h8 M272 154h8 M356 66h8 M356 74h8 M356 146h8 M356 154h8 M440 66h8 M440 74h8 M440 146h8 M440 154h8 M524 66h8 M524 74h8 M524 146h8 M524 154h8 M608 66h8 M608 74h8 M608 146h8 M608 154h8"/>
    <path class="football-line-of-scrimmage" d="M360 13v194"/>
    <path class="football-play-route" data-play-path="receiver" d="M205 84 C238 84 270 82 303 80 Q316 79 325 68 L363 38 Q374 29 388 29 H518"/>
    <path class="football-play-route football-play-route-secondary" data-play-path="slot" d="M245 164 H319 Q336 164 346 150 L382 113 Q392 103 407 103 H455"/>
    <path fill="none" stroke="none" data-play-path="defender" d="M423 78 Q402 78 389 65 Q410 44 443 47 L499 48"/>
    <path fill="none" stroke="none" data-play-path="pass" d="M181 120 Q346 19 518 29"/>
    <g class="football-x-players" aria-hidden="true">
      <text x="173" y="126">X</text><text x="263" y="117">X</text><text x="280" y="190">X</text>
      <text x="245" y="164" data-play-player="slot">X</text>
    </g>
    <g class="football-o-players" aria-hidden="true">
      <text x="423" y="78" data-play-player="defender">O</text>
      <text x="463" y="125">O</text><text x="426" y="169">O</text><text x="529" y="91">O</text><text x="550" y="190">O</text>
    </g>
    <text class="football-running-x" x="205" y="84" data-play-player="receiver" aria-hidden="true">X</text>
    <circle class="football-play-ball" r="6" opacity="0" aria-hidden="true"/>
  </svg>`;
}
function howToPlayContent() {
  const choiceRule = scoringVersion() === 2 ? '<p class="instructions-summary">Rounds 1–3: two tries. Earn 2 points first try or 1 on your second.</p>' : '';
  if (popCulture) return `<p class="instructions-summary">Five rounds · up to 15 points.</p>${choiceRule}<ol class="instructions-list"><li><strong>Rounds 1–2 · Pick an answer</strong><p>Choose from four answers about today’s topic.</p></li><li><strong>Round 3 · Choose one</strong><p>Read the question in yellow, then choose the answer that fits.</p></li><li><strong>Round 4 · Put four in order</strong><p>Follow the direction shown. Drag or use the arrows. Earn points for pairs in the right order.</p></li><li><strong>Round 5 · Find five answers</strong><p>Five guesses. One point per hit. Tap a suggestion or press Enter to guess; repeats don’t count.</p></li></ol>`;
  const thirdRound = puzzles[2].oddThreshold
    ? "Choose the lowest figure."
    : football
      ? "Read the question in yellow, then choose the exception."
      : "Four countries are in the top five. Pick the other one.";
  const items = [
    [
      `Rounds 1–2 · ${playerSport ? "Guess the stat" : "What do the numbers show?"}`,
      playerSport
        ? `Compare the figures. Choose the ${baseball ? "MLB" : "NFL"} stat.`
        : "Compare the country figures. Choose what they measure."
    ],
    [
      `Round 3 · ${roundThreePrompt}`,
      thirdRound
    ],
    [
      "Round 4 · Put four in order",
      "Drag the four names or use the arrows. Earn points for pairs in the right order."
    ],
    [
      `Round 5 · Find ${entities}`,
      `Five guesses. One point for each ${entity} you find. Tap a suggestion or press Enter to guess.`
    ]
  ];
  return `<p class="instructions-summary">Five rounds · up to ${MAX_GAME_POINTS} points.</p>${choiceRule}
    <ol class="instructions-list">${items.map(([title,description]) => `<li><strong>${title}</strong><p>${description}</p></li>`).join("")}</ol>`;
}
function animateFootballPlay(diagram) {
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  if (reducedMotion.matches) return;

  const routes = [
    {name: "receiver", start: 380, end: 2050, trail: true},
    {name: "slot", start: 440, end: 1910, trail: true},
    {name: "defender", start: 650, end: 2140}
  ].map(route => {
    const path = diagram.querySelector(`[data-play-path="${route.name}"]`);
    const player = diagram.querySelector(`[data-play-player="${route.name}"]`);
    const length = path.getTotalLength();
    if (route.trail) {
      path.style.strokeDasharray = `${length} ${length}`;
      path.style.strokeDashoffset = length;
      path.style.visibility = "hidden";
    }
    return {...route, path, player, length};
  });
  const pass = diagram.querySelector('[data-play-path="pass"]');
  const passLength = pass.getTotalLength();
  const ball = diagram.querySelector(".football-play-ball");
  const started = performance.now();
  const progressBetween = (time, start, end) => Math.max(0, Math.min(1, (time - start) / (end - start)));

  function drawFrame(now) {
    if (!diagram.isConnected) return;
    const elapsed = now - started;
    const time = reducedMotion.matches ? 2140 : elapsed;
    for (const {start, end, trail, path, player, length} of routes) {
      const progress = progressBetween(time, start, end);
      const eased = progress * progress * (3 - 2 * progress);
      const distance = length * eased;
      const point = path.getPointAtLength(distance);
      player.setAttribute("x", point.x);
      player.setAttribute("y", point.y);
      if (trail) {
        path.style.visibility = progress > 0 ? "" : "hidden";
        path.style.strokeDashoffset = length - distance;
      }
    }
    if (time >= 1490 && time < 2050) {
      const point = pass.getPointAtLength(passLength * progressBetween(time, 1490, 2050));
      ball.setAttribute("cx", point.x);
      ball.setAttribute("cy", point.y);
      ball.setAttribute("opacity", "1");
    } else {
      ball.setAttribute("opacity", "0");
    }
    if (time < 2140) requestAnimationFrame(drawFrame);
  }
  requestAnimationFrame(drawFrame);
}
function showAtlasWhenReady(atlas) {
  const image = atlas.querySelector("img");
  async function ready() {
    if (image.naturalWidth === 0) {
      atlas.hidden = true;
      return;
    }
    // Keep the map and overlay hidden until Safari can paint the artwork.
    try { await image.decode?.(); } catch {}
    if (!atlas.isConnected) return;
    const length = Math.ceil(atlas.querySelector(".atlas-line").getTotalLength?.() || 0);
    if (length > 0) {
      atlas.style.setProperty("--atlas-path-length", length);
      if (atlas.dataset.playMotion) atlas.classList.add("draw-route");
    }
    atlas.classList.add("is-ready");
  }
  if (image.complete) ready();
  else {
    image.addEventListener("load", ready, {once: true});
    image.addEventListener("error", ready, {once: true});
  }
}
function welcomeBaseball() {
  return `<svg class="baseball-diamond" viewBox="0 0 640 220" role="img" aria-label="A baseball diamond with a fly ball and a runner rounding the bases"><g fill="none" stroke="currentColor" stroke-width="2.5"><path d="M98 180Q320-130 542 180" opacity=".2"/><path d="m320 192-118-87L320 18l118 87z"/><path d="M320 192 167 78M320 192 473 78" opacity=".25"/><path class="baseball-flight" d="M320 192Q435 30 425 46" stroke-width="3" stroke-dasharray="5 7"/><path d="m320 181 8 6v7l-8 7-8-7v-7z" fill="currentColor"/><path d="m202 98 7 7-7 7-7-7z M320 11l7 7-7 7-7-7z M438 98l7 7-7 7-7-7z" fill="var(--accent)"/><circle cx="320" cy="105" r="5"/></g><circle class="baseball-ball" cx="320" cy="192" r="6" fill="var(--accent)" stroke="currentColor" stroke-width="2"/><circle class="baseball-runner" cx="320" cy="192" r="6" fill="currentColor"/></svg>`;
}
function welcomePopCulture() {
  if (catalog.introArt) return `<img class="pop-intro-art" src="${catalog.introArt}" alt="${catalog.introAlt || gameName}" width="640" height="180">`;
  if (reviewLabel) {
    const historyReview = reviewLabel === "World History" || reviewLabel === "History";
    const name = historyReview ? "history" : "nature-science";
    return `<img class="pop-intro-art" src="/new-games/assets/${name}.svg" alt="${historyReview ? "A column, a globe and a timeline" : "A leaf, a planet and an atom"}" width="640" height="180">`;
  }
  return `<svg class="pop-intro-art" viewBox="0 0 640 180" role="img" aria-label="A record, a movie frame, a book and a game controller"><g fill="none" stroke="currentColor" stroke-width="3"><circle cx="95" cy="90" r="58"/><circle cx="95" cy="90" r="39"/><circle cx="95" cy="90" r="12"/><path d="M179 39h110v102H179z M179 56h110 M179 124h110 M200 39v17 M224 39v17 M248 39v17 M271 39v17 M200 124v17 M224 124v17 M248 124v17 M271 124v17"/><path d="m219 72 29 18-29 18z" fill="currentColor"/><path d="M330 43q34-12 65 0 31-12 65 0v97q-34-12-65 0-31-12-65 0z M395 43v97 M344 65h35 M344 79h35 M409 65h35 M409 79h35"/><path d="M513 64q-15 0-18 17l-8 40q-3 20 14 13l20-20h48l20 20q17 7 14-13l-8-40q-3-17-18-17z M514 83v22 M503 94h22"/><circle cx="574" cy="88" r="3" fill="currentColor"/><circle cx="585" cy="101" r="3" fill="currentColor"/></g><circle class="pop-needle" cx="95" cy="90" r="5"/></svg>`;
}
function dailyThemeBanner() {
  if (!theme) return "";
  return `<div class="daily-theme${football ? " football-theme" : ""}"><span class="daily-theme-label">Today's theme</span><h2 id="daily-theme-title">${theme}</h2></div>`;
}
function show(focus, answerHaptic, questionTransition = false) {
  document.body.classList.toggle("has-active-game", state !== null);
  game.classList.remove("country-miss-flash");
  if (otherGames) { otherGames.hidden = true; if (game.contains(otherGames)) game.parentElement.append(otherGames); }
  document.body.classList.remove("has-other-games");
  game.classList.remove("country-miss-flash");
  roundTrack.hidden = state === null || (state.index >= puzzles.length && reviewIndex === null);
  if (state === null) {
    progress.textContent = "";
    game.innerHTML = `
      <section class="welcome">
        ${forFunNote()}
        ${baseball ? `<section class="football-intro">${dailyThemeBanner()}${welcomeBaseball()}<button class="primary" id="start" type="button">Start puzzle</button></section>` : popCulture ? `<section class="pop-intro">${dailyThemeBanner()}${welcomePopCulture()}<button class="primary" id="start" type="button">Start puzzle</button></section>` : football ? `<section class="football-intro" aria-labelledby="daily-theme-title">
          ${dailyThemeBanner()}
          ${welcomeFootballPlay()}
          <button class="primary" id="start" type="button">Start puzzle</button>
        </section>` : `<section class="country-intro">
          ${dailyThemeBanner()}
          ${welcomeAtlas()}
          <button class="primary" id="start" type="button">Start puzzle</button>
        </section>`}
      </section>`;
    game.querySelector("#start").onclick = startDailyGame;
    if (!entityGame) showAtlasWhenReady(game.querySelector(".atlas-route"));
    startWelcomeMotion();
    window.GoFigureGuestScores?.welcome(game.querySelector('.welcome'));
    if (focus) focusScreenStart(theme ? "#daily-theme-title" : "#start");
    return;
  }
  const {rounds} = state;
  const index = reviewIndex ?? state.index;
  const puzzle = puzzles[index];
  roundTrack.removeAttribute("aria-hidden");
  roundTrack.setAttribute("role", "navigation");
  roundTrack.setAttribute("aria-label", "Review answered questions");
  roundTrack.innerHTML = rounds.map((round, step) => {
    const answered = round.score !== null;
    const reachable = answered || step === state.index;
    return `<button type="button" class="${answered ? "played " : ""}${step === index ? "current" : ""}" data-review-round="${step}" aria-label="${answered ? "Review" : "Go to"} round ${step + 1}" ${step === index ? 'aria-current="step"' : ""} ${reachable ? "" : "disabled"}>${String(step+1).padStart(2,"0")}</button>`;
  }).join("");
  for(const button of roundTrack.querySelectorAll("[data-review-round]")) button.onclick = () => {
    const selected = Number(button.dataset.reviewRound);
    reviewIndex = selected === state.index ? null : selected;
    feedback = "";
    show("heading");
  };
  progress.textContent = puzzle ? `${reviewIndex !== null ? "Reviewing round" : "Round"} ${index + 1} of ${puzzles.length}` : "";
  if (!puzzle) {
    // An account restore can replace an unfinished round with a saved score.
    pendingBoard = readyBoard = null;
    const total = rounds.reduce((sum, round) => sum + roundPoints(round), 0);
    if (!state.analyticsCompleted) {
      state.analyticsCompleted = true;
      save();
      analytics.track("game_completed", {
        edition,
        question_style: questionStyle,
        question_count: rounds.length,
        questions_solved: rounds.filter(round => round.solved).length,
        total_points: total,
        max_points: MAX_GAME_POINTS,
        referral_source: state.referralSource || null,
        duration_seconds: state.startedAt ? Math.round((Date.now() - state.startedAt) / 1000) : null
      });
    }
    if (reviewMode && window.parent !== window) {
      window.parent.postMessage({ type: "gofigure:review-complete", edition, questionStyle }, location.origin);
    }
    const celebrate = questionTransition && !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    game.innerHTML = `
      <section class="results${celebrate ? " is-celebrating" : ""}" data-game-date="${gameDate||''}">
      ${forFunNote()}
      <div class="scorecard-top"><h2 class="scorecard-total" tabindex="-1" aria-label="${total} / ${MAX_GAME_POINTS}"><span aria-hidden="true"><span class="scorecard-number${total ? " has-points" : ""}"><span data-final-score>${celebrate && total ? 0 : total}</span></span> / ${MAX_GAME_POINTS}</span></h2><p class="scorecard-heading">${scorecardHeadline(total)}</p>${reviewMode ? "" : '<div class="scorecard-streak" data-daily-streak></div>'}</div>
      <details class="scorecard-breakdown"><summary id="review-answers" role="button" aria-label="Review answers">Review answers</summary>
      <ol>${puzzles.map((item, i) => {
        const round = rounds[i];
        const maxPoints = maxPointsForRound(i);
        let outcome = item.type === "ranking" && round.outcome === "Partial credit"
          ? rankingCreditLabel(round, maxPoints)
          : round.outcome || (round.solved ? "Solved" : "Gave up");
        if (item.type === "country-board") { const found=(round.hits || []).length; outcome = `${found} ${found === 1 ? entity : entities} found`; }
        return `<li class="result-row"><button type="button" class="review-answer" data-review-answer="${i}" aria-label="Review round ${i+1}: ${item.answer}"><strong>${item.answer}</strong><span class="result-note">${outcome}</span></button><span class="result-points">${roundPoints(round)}/${maxPoints}</span></li>`;
      }).join("")}</ol>
      ${reviewMode ? "" : `<button type="button" class="text-button" data-score-history="${gameId}">Your ${gameName} scores</button>`}</details>
      <div class="controls scorecard-secondary"><button type="button" class="text-button" id="copy">Share score</button><a href="/friends/" data-friends-link hidden>Leaderboard</a></div><a class="scorecard-achievements" href="/profile/" data-profile-link hidden>Achievements →</a>
      <p class="message" role="status" id="copy-status"></p><textarea class="share" id="share-text" aria-label="Score text" readonly hidden></textarea></section>`;
    if (!reviewMode) window.GoFigureHistoryUI?.mountStreak(game.querySelector('[data-daily-streak]'), {compact: true});
    if (questionTransition) animateQuestionEntry();
    if (celebrate) {
      const results = game.querySelector('.results');
      const onComplete = () => { if (results.isConnected) results.classList.add('scorecard-counted'); };
      animatePoints(game.querySelector('[data-final-score]'), total, {duration: 700, finishOnLastFrame: true, onComplete});
    }
    if (!reviewMode && otherGames && window.GoFigureGames) {
      otherGames.hidden = true;
      window.GoFigureGames.mountRecommendations(otherGames, gameId);
    }
    for(const button of game.querySelectorAll("[data-review-answer]")) button.onclick = () => {
      reviewIndex = Number(button.dataset.reviewAnswer);
      if(!reviewMode)window.GoFigureSocial?.recordActivity?.('answer-review',{game:gameId,date:gameDate,round:reviewIndex});
      show("heading");
    };
    game.querySelector("#copy").onclick = async () => {
      const scheduledDate = manifest.releaseSchedule?.find(item => item.edition === edition)?.date;
      const share = window.GoFigureGames.gameShareText({game:gameId,
        date:gameDate || scheduledDate || window.GoFigureGames.pacificDate(),theme,rounds,
        pointsByRound:puzzles.map((_,index)=>maxPointsForRound(index))});
      analytics.track("scorecard_share_clicked", { edition, total_points: total });
      await window.GoFigureShare.shareText({text: share,
        status: game.querySelector("#copy-status"), field: game.querySelector("#share-text")});
    };
    if(window.GoFigureSocial?.enabled) game.querySelector('[data-friends-link]').hidden=false;
    if(window.GoFigureSocial?.enabled&&window.GoFigureSocial.user)game.querySelector('[data-profile-link]').hidden=false;
    if(window.GoFigureSocial?.enabled && window.GoFigureSocial.user){const note=document.createElement("p");note.className="message";note.id="social-save-status";const status=document.createElement("span");status.dataset.saveStatus="";status.textContent=window.GoFigureSocial.user?state?.socialAccepted?"Saved to your account":"Saved on this device · Syncing…":"Sign in to compare scores with friends.";note.append(status);game.querySelector(".results")?.append(note);if(window.GoFigureSocial.user)save();}
    if (focus) focusScreenStart("h2");
    return;
  }
  const round = rounds[index];
  if (!round.analyticsStartedAt && reviewIndex === null) {
    round.analyticsStartedAt = Date.now();
    save();
    analytics.track("question_started", questionProperties(puzzle, round));
  }
  const finished = round.score !== null;
  if(!finished||reviewIndex!==null)revealVisit=null;
  const maxPoints = maxPointsForRound(index);
  const remaining = Math.max(0, maxPoints - round.guesses.length);
  const ranking = puzzle.type === "ranking";
  const countryBoard = puzzle.type === "country-board";
  if (ranking && index === 3 && reviewIndex === null && playerSport && entity === "player" &&
      window.requestIdleCallback && !pendingBoard) {
    pendingBoard = prepareBoard(puzzles[4]);
    window.requestIdleCallback(warmBoard);
  }
  const oddOneOut = puzzle.type === "odd-one-out";
  const choice = puzzle.type === "choice" || round.converted === true;
  const secondChance = scoringVersion() === 2 && index < 3 && (choice || oddOneOut);
  const retrying = secondChance && round.choiceAttempts?.length === 1;
  const choiceStatus = secondChance && !finished ? `<p class="message choice-status${retrying ? ' is-wrong' : ''}" role="status" tabindex="-1">${retrying ? 'Not quite. One more try · 1 point available.' : '2 points first try · 1 point second try.'}</p>` : '';
  const showUnits = finished || !choice;
  const order = ranking ? rankingIndices(puzzle) : [];
  const lastGuess = round.guesses.at(-1);
  const feedbackGuide = {
    Hot: "Very close; try a more precise description.",
    Warm: "Related topic, but a different measure.",
    Cold: "Try a different topic."
  }[feedback];
  // Older saves included the guess count inside the feedback.
  const boardFeedback = (round.boardFeedback || "").replace(/( ·)? \d+ guesses? left\.$/, (_, divider) => divider ? "." : "");
  const guessStatus = countryBoard ? boardFeedback
    : feedback ? `${feedback} · ${feedbackGuide} · ${round.guesses.length <= 5 ? "−1 point" : "No points left to lose"} · ${remaining ? `${remaining} scoring ${remaining === 1 ? "guess" : "guesses"} left` : "keep guessing for a zero-point solve"}`
    : lastGuess ? judge(puzzle, lastGuess) : "";
  const resultKind = round.solved ? "correct" : round.score > 0 ? "partial" : round.outcome === "Gave up" ? "revealed" : "wrong";
  const rankingPartial = ranking && resultKind === "partial";
  const animateScore = focus === "reveal" && !rankingPartial;
  const resultLabel = rankingPartial ? rankingCreditLabel(round, maxPoints)
    : ranking && round.solved ? "Perfect order"
    : round.solved ? (countryBoard ? "Five hits" : secondChance && round.choiceAttempts?.length === 2 ? "Correct · second try" : "Correct") : round.score > 0 ? "Partial credit" : round.outcome === "Gave up" ? "Answer revealed" : countryBoard ? `No ${entities} found` : "Not quite";
  const boardTitle = puzzle.boardLimit > maxPoints
    ? `Find up to ${maxPoints} of ${puzzle.boardLimit} ${entities}`
    : `Find all ${puzzle.boardLimit} ${entities}`;
  const fewestRound = playerSport && oddOneOut && puzzle.oddThreshold;
  const questionNote = football ? footballQuestionNote(puzzle.questionNote) : puzzle.questionNote;
  const fewestStat = fewestRound
    ? puzzle.comparisonLabel || [puzzle.answer, puzzle.questionNote || puzzle.year].filter(Boolean).join(" · ")
    : "";
  const lightRanking = gameId === "nature" && payload.id === "CURATED-NATURE-010" && index === 3 && ranking;
  const questionTitle = lightRanking
    ? "Rank these glow colours by the temperature of the object giving off the light, lowest temperature first."
    : ranking && puzzle.rankingPrompt ? puzzle.rankingPrompt : popCulture && puzzle.prompt ? puzzle.prompt : ranking
    ? rankingPrompt
    : countryBoard ? boardTitle
    : oddOneOut ? roundThreePrompt
    : choice ? statPrompt
    : (football ? "Guess the stat" : "Guess the metric");
  const rawContextTitle = popCulture && oddOneOut ? puzzle.questionNote || "" : fewestStat || (countryBoard ? entityGame ? puzzle.boardTitle || puzzle.answer : countryBoardContextTitle(puzzle) : oddOneOut ? puzzle.answer : entityGame ? questionNote : "");
  const contextTitle = normalize(rawContextTitle) === normalize(questionTitle) ? "" : rawContextTitle;
  const rawBoardNote = puzzle.boardContext || (football && !showFootballBoardHints && puzzle.boardHintNote?.startsWith("Logos show") ? "" : puzzle.boardHintNote);
  const boardNote = rawBoardNote && !normalize(contextTitle).includes(normalize(rawBoardNote)) ? rawBoardNote : "";
  const rawContextNote = popCulture ? (countryBoard ? puzzle.boardContext || "" : "") : countryBoard ? boardNote : oddOneOut && !fewestRound ? questionNote : !playerSport ? questionNote : "";
  const contextNote = rawContextNote && ![questionTitle, contextTitle].some(title => normalize(title) === normalize(rawContextNote)) ? rawContextNote : "";
  const questionPeriod = !entityGame && puzzle.periodLabel ? puzzle.periodLabel : !entityGame && puzzle.year ? `${puzzle.year}${String(puzzle.year).includes("–") ? " average" : puzzle.clueSample ? "" : " data"}${puzzle.clueSample ? " · Country examples" : ""}` : "";
  const questionContext = !finished && !ranking && (contextTitle || questionPeriod || contextNote)
    ? `<section class="question-context">
        ${contextTitle ? `<h3>${contextTitle}</h3>` : ""}
        ${questionPeriod ? `<p class="message question-period">${questionPeriod}</p>` : ""}
        ${contextNote ? `<p class="message context-note">${contextNote}</p>` : ""}
        ${countryBoard && Array.isArray(puzzle.boardCandidates) && puzzle.boardCandidates.length ? `<details class="board-candidates"><summary>See the ${puzzle.boardCandidates.length} ${entities}</summary><p>${puzzle.boardCandidates.join(" · ")}</p></details>` : ""}
      </section>`
    : "";
  const questionContent = ranking
    ? finished ? rankingComparison(puzzle, round, focus === "reveal" && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) : rankingView(puzzle, round, questionNote || (puzzle.contextPeriod ? "" : questionPeriod))
    : countryBoard ? countryBoardView(puzzle, round, finished,
      focus === "reveal" && !window.matchMedia("(prefers-reduced-motion: reduce)").matches,
      finished ? "" : countryGuessView(guessStatus, remaining))
    : oddOneOut ? choiceStatus + oddOneOutView(puzzle,round,finished)
    : puzzle.hideRows ? "" : expandableCountryList(puzzle.rows.map(([flag, country, value, rank], i) =>
      `<li class="row">${(entityGame || puzzle.clueSample) && choice ? "" : `<span class="rank">${rank ?? i + 1}</span>`}<span class="country">${entryMark(puzzle, country, flag)}${displayCountryName(country)}</span><span class="value">${formatFigure(puzzle, value, finished, showUnits)}</span></li>`
    ), {limit: 5, expanded: round.expanded, label: entityGame ? "Figures" : puzzle.clueSample ? "Country examples" : "Ranked countries",
      boardClass: (entityGame || puzzle.clueSample) && choice ? "football-choice-figures" : ""});
  const pointUnit = maxPoints === 1 ? "point" : "points";
  const compactResultTitle = ranking || oddOneOut || countryBoard;
  const resultSummary = finished ? `
    <div class="result-heading is-${resultKind}${rankingPartial ? " ranking-partial" : ""}${focus === "reveal" ? " is-fresh" : ""}" tabindex="-1"
      role="group" aria-label="${resultLabel}. ${round.score} of ${maxPoints} ${pointUnit} earned.">
      <p class="outcome" role="status">${resultLabel}</p>
      <p class="points-earned"><span aria-hidden="true">${round.score ? "+" : ""}<span data-score-counter>${round.score && animateScore ? "0" : round.score}</span> / ${maxPoints} ${pointUnit}</span><span class="sr-only">${round.score} of ${maxPoints} ${pointUnit} earned</span></p>
      <h2 id="answer" class="answer-title${compactResultTitle ? " answer-context-title" : ""}">${countryBoard && !entityGame ? rawContextTitle : fewestStat || puzzle.rankingTitle || puzzle.answer}</h2>
      ${rankingPartial ? '<p class="message ranking-credit-rule">' + (round.rankingScoring === "pairs" ? "Partial credit for each pair in the right order." : '1 point for each ' + (playerSport ? "entry" : "country") + ' in the right spot.') + '</p>' : ""}
    </div>` : "";
  game.innerHTML = `
    <div class="round"><h2 tabindex="-1">${questionTitle}</h2></div>
    ${resultSummary}
    ${questionContext}
    ${questionContent}
    ${finished ? `
      <section class="reveal" aria-labelledby="answer">
      ${!rankingPartial && round.pairReport ? `<p>${round.pairReport}</p>` : ""}
      ${puzzle.tidbit ? `<p class="reveal-tidbit">${escapeRevealText(puzzle.tidbit)}</p>` : ""}
      <p class="source-line">${puzzle.year ? `${puzzle.year} · ` : ""}<a href="${puzzle.source}" target="_blank" rel="noopener noreferrer">${puzzle.attribution}</a>${(puzzle.additionalSources || []).map(source => ` · <a href="${source.url}" target="_blank" rel="noopener noreferrer">${source.label}</a>`).join("")}</p>
      <details class="measure-details"><summary>${popCulture ? "About this answer" : "About this measure"}</summary><p>${puzzle.detail.replace(/^2022 · /,"")}</p>${puzzle.evidenceSources?.length ? `<ul class="source-references">${puzzle.evidenceSources.map(source => `<li><a href="${source.url}" target="_blank" rel="noopener noreferrer">${source.label}</a></li>`).join("")}</ul>` : ""}</details></section>
      <div class="controls post-answer-controls"><button class="primary" id="next">${reviewIndex !== null ? (state.index >= puzzles.length ? "Back to score" : "Back to current round") : index === puzzles.length - 1 ? "See score" : "Next round"}</button></div>`
    : `
      ${ranking || countryBoard || oddOneOut ? "" : choice ? `${round.converted ? `<p class="message">Choice mode · up to ${Math.min(2,maxPoints)} ${Math.min(2,maxPoints)===1?"point":"points"} for this question.</p>` : ""}${choiceStatus}${choiceView(round)}` : `<form><input aria-label="Your guess" aria-describedby="guess-help" name="guess" placeholder="Type your guess" maxlength="120" autocomplete="off" required><button class="primary">Guess</button></form>
      <p class="message guess-status${feedback ? " is-wrong" : ""}" role="status">${guessStatus}</p>
      <p class="message" id="guess-help">${feedback ? "Try another way to describe it." : remaining ? `${remaining} scoring ${remaining === 1 ? "guess" : "guesses"} left` : "Keep guessing for a zero-point solve"}.</p>`}
      ${puzzle.type==="free" && !choice ? `<button class="text-button" id="convert" type="button">Switch to choices · max ${Math.min(2,maxPoints)} ${Math.min(2,maxPoints)===1?"point":"points"}</button>` : ""}
      ${ranking ? "" : '<button class="text-button" id="give-up" type="button">Give up</button>'}`
    }`;
  if (questionTransition) animateQuestionEntry();
  const expand = game.querySelector("#expand, #expand-board");
  if (expand) expand.onclick = () => {
    const key = countryBoard ? "boardExpanded" : "expanded";
    const expanded = round[key] = !round[key];
    if (expanded && !countryBoard) analytics.track("ranking_list_expanded", questionProperties(puzzle, round));
    game.querySelector("#extra-countries").hidden = !expanded;
    expand.setAttribute("aria-expanded", String(expanded));
    expand.textContent = expandLabel(expand.dataset.extraCount, expanded);
    save();
  };
  if (finished) {
    if(reviewIndex===null&&revealVisit?.index!==index){revealVisit={index,properties:questionProperties(puzzle,round),visibleMs:0,activeAt:document.hidden?null:Date.now()};analytics.track('question_reveal_viewed',revealVisit.properties);}
    game.querySelector("#next").onclick = () => {
      if(reviewIndex !== null) {
        reviewIndex = null;
        show("heading");
        return;
      }
      analytics.track('question_reveal_left',{...questionProperties(puzzle,round),reason:index===puzzles.length-1?'see_score':'next_round',visible_seconds:revealSeconds()});
      revealVisit=null;
      state.index++;
      feedback = "";
      save();
      show("heading", undefined, true);
    };
  } else {
    const form = game.querySelector("form");
    const convertButton = game.querySelector("#convert");
    if (convertButton) convertButton.onclick = () => {
      round.converted = true;
      analytics.track("choice_conversion_used", { ...questionProperties(puzzle, round), points_cap: Math.min(2,maxPoints), prior_wrong_guesses: round.guesses.length });
      save();
      show("choices");
    };
    function giveUp() {
      if(countryBoard) {
        finishCountryBoard(puzzle,round,"Gave up");
        return;
      }
      round.solved = false;
      round.score = 0;
      round.outcome = "Gave up";
      trackQuestionCompleted(puzzle, round);
      save();
      show("reveal");
    }
    game.querySelector("#give-up").onclick = giveUp;
    const countryGuessForm = game.querySelector("#country-guess-form");
    if (countryGuessForm) {
      const input = countryGuessForm.elements.guess;
      const {catalog, picker} = takeBoard(puzzle);
      let selectedName;
      const list = countryGuessForm.querySelector("#country-suggestions");
      const status = game.querySelector(".guess-status");
      const help = game.querySelector("#guess-help");
      let active = -1;

      function closeSuggestions() {
        list.hidden = true;
        list.innerHTML = "";
        input.setAttribute("aria-expanded", "false");
        input.removeAttribute("aria-activedescendant");
        active = -1;
      }
      function selectSuggestion(option) {
        input.value = decodeURIComponent(option.dataset.countryName);
        selectedName = input.value;
        input.dataset.countryCode = option.dataset.countryCode;
        closeSuggestions();
        input.focus({preventScroll: true});
      }
      function refreshCountryGuess() {
        game.querySelector(".country-board").innerHTML = countryBoardRows(puzzle, round, false).join("");
        status.textContent = round.boardFeedback;
        help.textContent = countryGuessHelp(maxPoints - round.guesses.length);
        closeSuggestions();
        countryGuessForm.reset();
        delete input.dataset.countryCode;
        input.focus({preventScroll: true});
        keepCountryGuessVisible();
      }

      countryGuessForm.onsubmit = event => {
        event.preventDefault();
        const resolution = picker.resolve(input.value, selectedName === input.value);
        selectedName = undefined;
        const entry = resolution.entry;
        if (!entry) {
          analytics.track("picker_submission_rejected", {...questionProperties(puzzle, round), reason: resolution.reason, guesses_used: round.guesses.length});
          input.dispatchEvent(new Event("input", {bubbles: true}));
          status.textContent = resolution.reason === "clarification" ? "Be more specific. No guess used." : resolution.reason === "ambiguous" ? "More than one name matches. Add more of the name. No guess used."
            : puzzle.boardCandidates ? `Choose one of the ${entities} listed for this round. No guess used.` : list.children.length ? "Choose a name from the list. No guess used." : "We couldn’t find that name. Try another spelling. No guess used.";
          input.focus({preventScroll: true});
          return;
        }
        input.value = entry.name;
        if (!entityGame) input.dataset.countryCode = entry.code;
        const value = input.value;
        const code = entityGame ? null : input.dataset.countryCode || countryCodeForName(value);
        const canonicalGuess = entityGame ? footballGuess(value, entry, catalog) : canonicalCountry(value);
        if (canonicalGuess === null) {
          analytics.track("picker_submission_rejected", {...questionProperties(puzzle, round), reason: "ambiguous", guesses_used: round.guesses.length});
          status.textContent = "More than one player has that last name. Choose a full name.";
          input.focus({preventScroll: true});
          return;
        }
        const guess = code ? `iso:${code}` : canonicalGuess;
        if (!guess) return;
        if (round.guesses.includes(guess)) {
          analytics.track("picker_submission_rejected", {...questionProperties(puzzle, round), reason: "duplicate", guesses_used: round.guesses.length});
          round.boardFeedback = `You already tried that ${entity}. It didn’t use a guess.`;
          refreshCountryGuess();
          return;
        }
        const matchesRow = row => (code && countryCodeFromFlag(row[0]) === code) || (entityGame ? footballGuessKey(row[1]) : canonicalCountry(row[1])) === canonicalGuess;
        const hitIndex = entry.menuOnly ? -1 : puzzle.rows.findIndex(matchesRow);
        const onBoard = hitIndex >= 0 && hitIndex < puzzle.boardLimit;
        round.socialGuesses ||= [];
        round.socialGuesses.push(hitIndex >= 0 ? hitIndex : `miss-${round.guesses.length}`);
        round.guesses.push(guess);
        if (window.GoFigureQuestionAnalytics) analytics.track("question_attempted", {
          ...questionProperties(puzzle, round),
          ...window.GoFigureQuestionAnalytics.attemptProperties({puzzle, round, questionNumber: state.index + 1, kind: "board", attemptNumber: round.guesses.length, correct: onBoard})
        });
        if (onBoard) {
          round.hits ||= [];
          round.hits.push(hitIndex);
          round.boardFeedback = countryHitFeedback(puzzle, hitIndex, round.hits.length);
          if (boardAssistsEnabled || boardContextEnabled) round.lastMissFeedback = "";
        } else {
          const fallback = hitIndex >= puzzle.boardLimit ? `Just outside the top ${puzzle.boardLimit}.` : "Not on the board.";
          round.boardFeedback = (boardAssistsEnabled || boardContextEnabled) && window.GoFigureBoardAssistConfig?.rankFeedback !== false
            ? boardAssists.missFeedback(puzzle.assistData, code, puzzle.boardLimit, fallback) : fallback;
          if (boardAssistsEnabled || boardContextEnabled) round.lastMissFeedback = round.boardFeedback;
        }
        if (round.guesses.length >= maxPoints) {
          finishCountryBoard(puzzle, round, "Out of guesses", onBoard);
        } else {
          save();
          refreshCountryGuess();
          playHaptic(onBoard ? "correct" : "wrong");
        }
        if (onBoard) {
          game.classList.remove("country-miss-flash");
          game.querySelectorAll(".country-board > li")[hitIndex]?.classList.add("country-hit-flash");
        }
        else flashCountryMiss();
      };

      countryGuessForm.querySelector('button[type="submit"]').addEventListener("mousedown", event => {
        if (document.activeElement === input) event.preventDefault();
      });
      input.addEventListener("focus", () => requestAnimationFrame(keepCountryGuessVisible));
      input.addEventListener("input", () => {
        delete input.dataset.countryCode;
        selectedName = undefined;
        const matches = picker.suggest(input.value);
        list.innerHTML = matches.map((country, index) => `<li id="country-suggestion-${index}" role="option" aria-selected="false" data-country-suggestion="${index}" data-country-code="${country.code}" data-country-name="${encodeURIComponent(country.name)}"><span aria-hidden="true">${country.flag}</span> ${country.name}</li>`).join("");
        list.hidden = matches.length === 0;
        input.setAttribute("aria-expanded", String(matches.length > 0));
        input.removeAttribute("aria-activedescendant");
        active = -1;
        list.scrollTop = 0;
        placeCountrySuggestions();
      });
      input.addEventListener("keydown", event => {
        if (event.key === "Escape" && !list.hidden) {
          event.preventDefault();
          closeSuggestions();
          return;
        }
        const options = [...list.children];
        if (list.hidden || !options.length) return;
        if (event.key === "ArrowDown" || event.key === "ArrowUp") {
          event.preventDefault();
          const step = event.key === "ArrowDown" ? 1 : -1;
          active = active < 0 ? (step > 0 ? 0 : options.length - 1) : (active + step + options.length) % options.length;
          options.forEach((option, index) => option.setAttribute("aria-selected", String(index === active)));
          const selected = options[active];
          input.setAttribute("aria-activedescendant", selected.id);
          if (selected.offsetTop < list.scrollTop) list.scrollTop = selected.offsetTop;
          const selectedBottom = selected.offsetTop + selected.offsetHeight;
          if (selectedBottom > list.scrollTop + list.clientHeight) list.scrollTop = selectedBottom - list.clientHeight;
        } else if (event.key === "Enter" && active >= 0) {
          event.preventDefault();
          selectSuggestion(options[active]);
          countryGuessForm.requestSubmit();
        }
      });
      // Keep focus on the field for taps while letting a swipe scroll the list.
      list.addEventListener("mousedown", event => event.preventDefault());
      list.addEventListener("click", event => {
        const option = event.target.closest("[data-country-suggestion]");
        if (option) {
          selectSuggestion(option);
          countryGuessForm.requestSubmit();
        }
      });
      input.addEventListener("blur", closeSuggestions);
    }
    function answerChoice(selection, answer, odd = false) {
      if (!scoring.submitChoice({round, roundIndex: state.index, selection, answer, scoringVersion: scoringVersion()})) return;
      if (window.GoFigureQuestionAnalytics) analytics.track("question_attempted", {
        ...questionProperties(puzzle, round),
        ...window.GoFigureQuestionAnalytics.attemptProperties({puzzle, round, questionNumber: state.index + 1, kind: "choice", attemptNumber: round.choiceAttempts.length, correct: round.solved, optionIndex: round.options.indexOf(selection)})
      });
      if (odd) round.selected = selection;
      else round.selectedAnswer = selection;
      if (round.score === null) {
        save();
        show("retry");
        return;
      }
      if (odd) round.pairReport = puzzle.comparisonResult || (puzzle.oddRule ? `${puzzle.oddOut.country} is the exception: ${puzzle.oddOut.value}.` : puzzle.oddThreshold ? `${puzzle.oddOut.country} had the fewest ${puzzle.answer.toLowerCase()}.` : round.solved
        ? `${puzzle.oddOut.country} is outside the top five for this category.`
        : `${puzzle.oddOut.country} is the only choice outside the top five for this category.`);
      trackQuestionCompleted(puzzle, round);
      save();
      show("reveal");
    }
    for (const button of game.querySelectorAll("[data-odd-choice]")) button.onclick = () =>
      answerChoice(round.options[Number(button.dataset.oddChoice)], "odd-out", true);
    for (const button of game.querySelectorAll("[data-choice]")) button.onclick = () =>
      answerChoice(round.options[Number(button.dataset.choice)], puzzle.answer);
    if(ranking) bindRanking(game,round,()=>{save();show();},()=>{
      const result=rankingScore(round.order,rankingIndices(puzzle));
      round.score=result.points;round.solved=result.right===result.pairs;
      round.rankingScoring="pairs";
      round.outcome=round.solved ? "Correct" : result.right ? "Partial credit" : "Incorrect";
      round.pairReport=`${result.right} of ${result.pairs} pairs in the right order.`;
      round.submittedOrder=[...round.order];
      round.correctOrder=rankingIndices(puzzle);
      round.expanded=true;
      trackQuestionCompleted(puzzle, round);
      save();show("reveal");
    });
    if(form && !countryBoard) form.onsubmit = event => {
      event.preventDefault();
      const guess = normalizeGuess(form.elements.guess.value);
      if (guess === "give up") {
        giveUp();
        return;
      }
      // A saved miss can become valid after the answer rubric is updated.
      const result = guess ? judge(puzzle, guess) : null;
      if (!guess || (round.guesses.includes(guess) && result !== "Correct")) {
        feedback = guess ? "You already tried that." : "Enter a guess to continue.";
        game.querySelector('[role="status"]').textContent = feedback;
        form.elements.guess.select();
        return;
      } else {
        analytics.track("guess_evaluated", {
          ...questionProperties(puzzle, round),
          attempt_number: round.guesses.length + 1,
          result: result.toLowerCase()
        });
        if (result === "Correct") {
          round.solved = true;
          round.score = scoreFreeForm(state.index,round.converted,round.guesses.length);
        } else {
          round.guesses.push(guess);
          feedback = result;
        }
      }
      const correct = round.solved;
      if (correct) trackQuestionCompleted(puzzle, round);
      save();
      show(round.score === null ? "input" : "reveal");
      if (!correct) playHaptic("wrong");
    };
  }
  if (focus === "reveal") {
    playHaptic(answerHaptic || resultKind);
    if (countryBoard) revealCountryBoard();
    if (animateScore) animatePoints(game.querySelector("[data-score-counter]"), round.score);
  }
  if (focus === "heading") focusScreenStart("h2");
  if (focus === "input") game.querySelector("input").focus();
  if (focus === "choices") game.querySelector("[data-choice]")?.focus();
  if (focus === "retry") {
    game.querySelector('.choice-status')?.focus({preventScroll: true});
    flashCountryMiss();
    playHaptic("wrong");
  }
  if (focus === "reveal") focusScreenStart(".result-heading");
}
analytics.track("app_opened", { edition, saved_game: state !== null, referral_source: shareReferral ? "scorecard" : null });
const instructionsDialog = document.querySelector("#how-to-play-dialog");
const instructionsButton = document.querySelector("#how-to-play-open");
const sharedInstructionsKey = "gofigure-how-to-play-seen-v1";
function rememberInstructions() {
  try { localStorage.setItem(sharedInstructionsKey, "seen"); localStorage.setItem(`gofigure-how-to-play-seen-v1-${questionStyle}`, "seen"); } catch {}
}
instructionsDialog.addEventListener("submit", rememberInstructions);
instructionsDialog.addEventListener("cancel", rememberInstructions);
instructionsDialog.addEventListener("close", () => { rememberInstructions(); startWelcomeMotion(); });
document.querySelector("#how-to-play-content").innerHTML = howToPlayContent();
instructionsButton.addEventListener("click", () => {
  if (!instructionsDialog.open) instructionsDialog.showModal();
});
let firstVisit = true;
try {
  firstVisit = localStorage.getItem(sharedInstructionsKey) !== "seen" && !["country-games", "football", "pop-culture", "baseball"].some(style => localStorage.getItem(`gofigure-how-to-play-seen-v1-${style}`) === "seen");
  if (!firstVisit) localStorage.setItem(sharedInstructionsKey, "seen");
} catch {}
const account=window.GoFigureSocial?.user;
const knownPlayer=()=>window.GoFigureFormatNote?.hasPlayed()===true;
function showFirstInstructions(){
  // Do not interrupt someone who has already started or opened another dialog.
  if(state||!document.querySelector('.welcome #start')||document.querySelector('dialog[open]'))return;
  try{instructionsDialog.showModal();}catch{}
}
let checkAccountInstructions=false;
if(firstVisit){
  if(!reviewMode&&knownPlayer()){firstVisit=false;rememberInstructions();}
  else if(!reviewMode&&window.GoFigureSocial?.identityUncertain)firstVisit=false;
  else if(!reviewMode&&account&&window.GoFigureSocial?.syncHistory)checkAccountInstructions=true;
  else{try{instructionsDialog.showModal();}catch{}}
}

const officialRecord=account&&gameDate?(window.GoFigureSocial.results?.[gameId+':'+gameDate]||Object.values(window.GoFigureHistory?.read(gameStorage).records||{}).find(r=>r.release===gameId+':'+gameDate&&r.edition===edition)):null;
const waitingForSavedScore=!reviewMode&&!!officialRecord&&(!state||state.index!==5||!state.socialAccepted||state.rounds.reduce((sum,r)=>sum+(r.score||0),0)!==officialRecord.score);
if(waitingForSavedScore){roundTrack.hidden=true;progress.textContent='';game.innerHTML='<section class="score-restore" aria-busy="true"><p role="status">Loading your saved score…</p></section>';}else show();
if(checkAccountInstructions){
  // Reuse account history sync; never block rendering or assume a failed lookup
  // means this returning player is new. Help remains available from the header.
  Promise.resolve().then(()=>window.GoFigureSocial.syncHistory()).then(()=>{
    if(window.GoFigureSocial.user?.id!==account.id)return;
    if(knownPlayer()){rememberInstructions();return;}
    showFirstInstructions();
  }).catch(()=>{});
}
const initialSocialState=JSON.stringify(state);
if(!reviewMode && account){
  const restoreAccountScore=async()=>{try {
    const accepted=await window.GoFigureSocial.review(gameId);
    if(accepted?.transcript && JSON.stringify(state)===initialSocialState){
      window.GoFigureSocial.recordActivity?.('score-revisit',{game:gameId,date:gameDate});
      if(accepted.contentHash && accepted.contentHash!==await window.GoFigureSocial.fingerprint(payload,gameId)){
        cloudAlreadyCompleted=true;game.innerHTML=`<section class="welcome"><h2>Today’s game is complete</h2><p>Your saved score: ${Number(accepted.points)}/15.</p><p>This puzzle was updated after you played. Your original score stays saved.</p><a href="/friends/">View your scores →</a></section>`;return;
      }
      const remote=fresh();remote.index=5;
      accepted.transcript.rounds.forEach((answer,i)=>{
        const round=remote.rounds[i],puzzle=puzzles[i];round.score=accepted.roundPoints[i];round.solved=round.score===scoring.maxPointsForRound(i,2);round.outcome=answer.gaveUp?"Gave up":round.solved?"Correct":round.score?"Partial credit":"Incorrect";
        if(i<3){round.choiceAttempts=answer.attempts;round.selected=answer.attempts.at(-1);round.selectedAnswer=answer.attempts.at(-1);if(i===2)round.options=[...answer.attempts,...round.options.filter(x=>!answer.attempts.includes(x))];}
        else if(i===3){round.order=answer.gaveUp?round.order:answer.order;round.submittedOrder=round.order;round.correctOrder=rankingIndices(puzzle);round.rankingScoring="pairs";const result=rankingScore(round.order,round.correctOrder);round.pairReport=`${result.right} of ${result.pairs} pairs in the right order.`;}
        else {round.socialGuesses=answer.guesses;round.guesses=answer.guesses.map((x,j)=>Number.isInteger(x)?entityGame?footballGuessKey(puzzle.rows[x][1]):canonicalCountry(puzzle.rows[x][1]):`miss-${j}`);round.hits=answer.guesses.filter(x=>Number.isInteger(x)&&x<puzzle.boardLimit);}
      });
      state=remote;state.socialAccepted=true;try{gameStorage.setItem(storageKey,JSON.stringify(state));}catch{}cloudSubmission=Promise.resolve();show();
    }else if(waitingForSavedScore)show();
  }catch{if(waitingForSavedScore){game.innerHTML='<section class="score-restore"><p role="status">Couldn’t load your saved score.</p><button type="button" class="primary" id="retry-saved-score">Try again</button></section>';game.querySelector('button').onclick=()=>{game.innerHTML='<section class="score-restore" aria-busy="true"><p role="status">Loading your saved score…</p></section>';window.GoFigureSocialGameReady=restoreAccountScore();};}}};
  window.GoFigureSocialGameReady=restoreAccountScore();
}

})().catch(error => console.error("Go Figure could not start:", error));
