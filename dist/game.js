(async function startGoFigure() {
const catalog = await window.GoFigureCatalog;
const {manifest,edition,gameDate,payload,demo:demoPuzzle,shareReferral} = catalog;
const reviewMode = new URLSearchParams(location.search).get("review") === "1";
if (!payload) return;
const questionStyle = "country-games";
const basePuzzles = payload.questions;
const puzzles = [
  basePuzzles[0],
  basePuzzles[1],
  {...payload.countryGames.oddOneOut,type:"odd-one-out"},
  basePuzzles[4],
  {...basePuzzles[3],type:"country-board",boardLimit:Math.min(7,basePuzzles[3].rows.length)}
];
const storageKey = "go-figure-country-v5-" + edition;
const previousCountryStorageKeys = ["go-figure-country-v4-","go-figure-country-v3-","go-figure-country-v2-","go-figure-country-v1-"].map(prefix=>prefix+edition);
const POINTS_BY_ROUND = [1,2,3,4,5];
const MAX_GAME_POINTS = POINTS_BY_ROUND.reduce((sum,points)=>sum+points,0);
const maxPointsForRound = index => POINTS_BY_ROUND[index] || 0;
const roundPoints = round => Number.isFinite(round.score) ? round.score : 0;
const demoStorageKey = "go-figure-demo-seen-v1";
history.replaceState(null, "", `?game=${edition}${reviewMode ? "&review=1" : ""}`);
const game = document.querySelector("#game");
const progress = document.querySelector("#progress");
const roundTrack = document.querySelector("#round-track");
const restart = document.querySelector("#restart");
const restartDialog = document.querySelector("#restart-dialog");
const practiceIntro = document.querySelector("#practice-intro");
const analytics = reviewMode ? {track() {}} : (window.GoFigureAnalytics || {track() {}});
const questionProperties = (puzzle, round) => ({
  edition,
  question_number: state.index + 1,
  question_type: puzzle.type,
  difficulty: puzzle.level,
  answer_mode: round.converted ? "converted_choice" : puzzle.type === "choice" ? "multiple_choice" : puzzle.type === "ranking" ? "ranking" : puzzle.type === "country-board" ? "country_board" : puzzle.type === "odd-one-out" ? "odd_one_out" : "free_form",
  question_style: questionStyle,
  referral_source: state?.referralSource || (shareReferral ? "scorecard" : null)
});
function trackQuestionCompleted(puzzle, round) {
  const attempts = puzzle.type === "country-board" ? round.guesses.length
    : puzzle.type === "odd-one-out" ? (round.selected === undefined ? 0 : 1)
    : puzzle.type === "free" && !round.converted
      ? round.guesses.length + (round.solved ? 1 : 0)
      : round.solved || puzzle.type === "choice" || round.converted || puzzle.type === "ranking" ? 1 : round.guesses.length;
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
const fresh = () => ({ version: 5, index: 0, rounds: puzzles.map(startRound) });
function restore() {
  let previousKey=null;
  try {
    let raw=localStorage.getItem(storageKey);
    if(!raw) for(const oldKey of previousCountryStorageKeys) {
      raw=localStorage.getItem(oldKey);
      if(raw) {previousKey=oldKey;break;}
    }
    const saved = JSON.parse(raw);
    if (saved && Number.isInteger(saved.index) && saved.index >= 0 && saved.index <= puzzles.length && Array.isArray(saved.rounds) && saved.rounds.length === puzzles.length && saved.rounds.every(round => Array.isArray(round.guesses) && [null, 0, 1, 2, 3, 4, 5].includes(round.score))) {
      const needsScoringMigration = saved.version !== 5;
      if (!saved.version) {
        for (const round of saved.rounds) {
          round.solved = round.score > 0;
          if (round.solved) round.score += 2;
        }
        saved.version = 2;
      }
      for (const round of saved.rounds) delete round.hintsUsed;
      for (const round of saved.rounds) if(round.outcome==="Gave up" && round.score===null) round.score=0;
      saved.version = 5;
      if(previousKey===`go-figure-country-v3-${edition}`) {
        [saved.rounds[3],saved.rounds[4]]=[saved.rounds[4],saved.rounds[3]];
        if(saved.index===4) saved.index=3;
        saved.analyticsCompleted=false;
        try { localStorage.setItem(storageKey,JSON.stringify(saved)); } catch {}
      } else if(previousKey===`go-figure-country-v2-${edition}` || previousKey===`go-figure-country-v1-${edition}`) {
        saved.rounds=[...saved.rounds.slice(0,2),...puzzles.slice(2).map(startRound)];
        saved.index=Math.min(saved.index,2);
        saved.analyticsCompleted=false;
      }
      if(needsScoringMigration || previousKey) {
        for(const [index,round] of saved.rounds.entries()) {
          if(round.score===null) continue;
          const wasGivenUp=round.outcome==="Gave up";
          if(index<3) {
            round.score=round.solved?maxPointsForRound(index):0;
            if(!wasGivenUp) round.outcome=round.solved?"Correct":"Incorrect";
          } else if(index===3) {
            const submitted=round.submittedOrder||round.order;
            const correct=rankingIndices(puzzles[3]);
            const right=Array.isArray(submitted)?submitted.reduce((count,rowIndex,position)=>count+(rowIndex===correct[position]?1:0),0):0;
            round.score=wasGivenUp?0:right;
            round.solved=round.score===maxPointsForRound(index);
            if(!wasGivenUp) round.outcome=round.solved?"Correct":round.score?"Partial credit":"Incorrect";
            round.pairReport=`${round.score} of ${correct.length} countries in the right position.`;
          } else {
            round.score=Math.min(maxPointsForRound(index),Array.isArray(round.hits)?round.hits.length:round.score);
            round.solved=round.score===maxPointsForRound(index);
            if(!wasGivenUp) round.outcome=round.solved?"Five hits":round.score?"Partial credit":"Incorrect";
            round.pairReport=`You found ${round.score} of ${puzzles[index].boardLimit} countries on the board.`;
          }
        }
        try { localStorage.setItem(storageKey,JSON.stringify(saved)); } catch {}
      }
      return saved;
    }
  } catch {}
  return null;
}
let state = restore();
if (state && shareReferral && state.referralSource !== "scorecard") {
  state.referralSource = "scorecard";
  save();
}
let feedback = "";
let demoAnswered = false;
let demoCorrect = false;
let demoExpanded = false;
function hasSeenDemo() {
  try { return localStorage.getItem(demoStorageKey) === "1"; } catch { return true; }
}
function markDemoSeen() {
  try { localStorage.setItem(demoStorageKey, "1"); } catch {}
}
function startDailyGame() {
  markDemoSeen();
  state = fresh();
  state.startedAt = Date.now();
  state.referralSource = shareReferral ? "scorecard" : null;
  analytics.track("game_started", { edition, question_count: puzzles.length, question_style: questionStyle, referral_source: state.referralSource });
  save();
  show("heading");
}
function skipPracticeIntro() {
  if (practiceIntro.open) practiceIntro.close();
  markDemoSeen();
  show("heading");
}
document.querySelector("#try-practice").onclick = () => {
  practiceIntro.close();
  markDemoSeen();
  showPracticeDemo("heading");
};
document.querySelector("#skip-practice-intro").onclick = skipPracticeIntro;
practiceIntro.addEventListener("cancel", event => {
  event.preventDefault();
  skipPracticeIntro();
});
function showPracticeDemo(focus) {
  const sampleRows = demoPuzzle.rows.map(([flag, country, value], index) =>
    `<li class="row"${index >= 5 && !demoExpanded ? " hidden" : ""}><span class="rank">${index + 1}</span><span class="country">${flag ? `<span class="flag" aria-hidden="true">${flag}</span> ` : ""}${displayCountryName(country)}</span><span class="value">${value}</span></li>`
  ).join("");
  const choices = [demoPuzzle.answer, "Tea leaf production", "Cocoa bean production", "Sugarcane production"];
  const question = `<section class="practice"><p class="message">Quick practice · no points</p><div class="round"><h2 tabindex="-1">Guess the metric</h2><span class="level">Sample</span></div><ol class="board" id="practice-ranking" aria-label="Ranked countries">${sampleRows}</ol>${demoPuzzle.rows.length > 5 ? `<button type="button" class="text-button" id="expand-demo" aria-expanded="${demoExpanded}" aria-controls="practice-ranking">${demoExpanded ? "Show fewer countries" : `Show ${demoPuzzle.rows.length - 5} more countries`}</button>` : ""}<div class="choices">${choices.map((choice, index) => `<button type="button" data-demo-choice="${index}">${choice}</button>`).join("")}</div><button type="button" class="text-button" id="skip-demo">Skip practice</button></section>`;
  const reveal = `<section class="reveal${demoCorrect ? " is-correct" : ""}" tabindex="-1"><h2>${demoPuzzle.answer}</h2><p class="outcome">${demoCorrect ? "Correct" : "Not quite"} · practice only</p><p>${demoPuzzle.detail}</p><a href="${demoPuzzle.source}" target="_blank" rel="noopener noreferrer">${demoPuzzle.attribution}</a></section><div class="controls"><button type="button" class="primary" id="begin-daily">Start today’s puzzle</button></div>`;
  game.innerHTML = demoAnswered ? reveal : question;
  if (demoAnswered) {
    game.querySelector("#begin-daily").onclick = startDailyGame;
    if (focus) game.querySelector(".reveal").focus();
    return;
  }
  game.querySelectorAll("[data-demo-choice]").forEach(button => button.onclick = () => {
    demoCorrect = Number(button.dataset.demoChoice) === 0;
    demoAnswered = true;
    showPracticeDemo("reveal");
  });
  const expandDemo = game.querySelector("#expand-demo");
  if (expandDemo) expandDemo.onclick = () => {
    demoExpanded = !demoExpanded;
    for (const row of game.querySelectorAll("#practice-ranking .row:nth-child(n+6)")) row.hidden = !demoExpanded;
    expandDemo.setAttribute("aria-expanded", String(demoExpanded));
    expandDemo.textContent = demoExpanded ? "Show fewer countries" : `Show ${demoPuzzle.rows.length - 5} more countries`;
  };
  game.querySelector("#skip-demo").onclick = () => { markDemoSeen(); show("heading"); };
  if (focus) game.querySelector(".round h2").focus();
}
restart.onclick = () => { restartDialog.returnValue = ""; restartDialog.showModal(); };
restartDialog.addEventListener("close", () => {
  if (restartDialog.returnValue !== "restart") return;
  analytics.track("game_restarted", { edition, question_style: questionStyle, question_reached: state ? Math.min(state.index + 1, puzzles.length) : 0 });
  state = null;
  feedback = "";
  save();
  show("heading");
});
const normalize = value => value.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[’']/g, "").replace(/[^a-z0-9]+/g, " ").trim().replace(/^(the |most )/, "");
const countryAliases = {
  us:"united states",usa:"united states",america:"united states", "united states of america":"united states",
  uk:"united kingdom",britain:"united kingdom", "great britain":"united kingdom",
  "china mainland":"china","mainland china":"china","peoples republic of china":"china","people republic of china":"china",
  czechia:"czech republic","nauru":"naoero","kyrgyz republic":"kyrgyzstan","slovak republic":"slovakia",
  "micronesia federated states":"micronesia","federated states of micronesia":"micronesia",
  "china prc":"china","prc china":"china",
  turkey:"turkiye", turkiye:"turkiye", "turkey turkiye":"turkiye", "viet nam":"vietnam", "korea south":"south korea", "republic of korea":"south korea",
  drc:"dr congo", congo:"dr congo", "congo kinshasa":"dr congo", "democratic republic of congo":"dr congo", "democratic republic of the congo":"dr congo",
  "congo the democratic republic of the":"dr congo", "congo democratic republic":"dr congo", "dr congo congo kinshasa":"dr congo",
  "congo brazzaville":"republic of the congo", "congo rep":"republic of the congo", "republic of the congo congo brazzaville":"republic of the congo",
  "cote d ivoire":"ivory coast", "cote divoire":"ivory coast", "ivory coast cote d ivoire":"ivory coast", "ivory coast cote divoire":"ivory coast",
  "cape verde cabo verde":"cape verde", "cabo verde":"cape verde",
  "palestine":"west bank and gaza", "palestinian territories":"west bank and gaza", "palestine west bank and gaza":"west bank and gaza",
  "russian federation":"russia", "somalia fed rep":"somalia",
  "korea democratic peoples republic":"north korea", "korea the democratic peoples republic of":"north korea", "democratic peoples republic of korea":"north korea",
  "iran islamic republic of":"iran", "lao peoples democratic republic":"laos", "brunei darussalam":"brunei",
  "moldova republic of":"moldova", "syrian arab republic":"syria", "tanzania united republic of":"tanzania",
  "venezuela bolivarian republic of":"venezuela", "bolivia plurinational state of":"bolivia"
};
function canonicalCountry(value) {
  const key=normalize(String(value || ""));
  return countryAliases[key] || key;
}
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
      round.score=hits.size;
      round.solved=round.score===5;
      if(round.outcome!=="Gave up") round.outcome=round.solved?"Five hits":round.score?"Partial credit":"Incorrect";
      round.pairReport=`You found ${round.score} of ${puzzles[4].boardLimit} countries on the board.`;
    }
    if(restoredHit>=0 && round.score===null) round.boardFeedback=`On the board: #${restoredHit+1}. ${hits.size} found · ${Math.max(0,5-round.guesses.length)} guesses left.`;
    save();
  }
}
reconcileCountryBoardGuesses();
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
function countrySuggestions(query) {
  const q=normalize(query);
  if(!q) return [];
  const aliases=Object.entries(countryAliases);
  return countryCatalog.map(country=>{
    const key=canonicalCountry(country.name);
    const terms=[normalize(country.name),...aliases.filter(([,target])=>target===key).map(([alias])=>alias)];
    let score=Infinity;
    for(const term of terms) {
      if(term.startsWith(q)) score=Math.min(score,0);
      else if(term.split(" ").some(word=>word.startsWith(q))) score=Math.min(score,1);
      else if(term.includes(q)) score=Math.min(score,2);
      else if(q.length>=3) {
        const distance=Math.min(...term.split(" ").map(word=>editDistance(q,word)),editDistance(q,term));
        const allowance=q.length>=7?2:1;
        if(distance<=allowance) score=Math.min(score,3+distance);
      }
    }
    return {country,score};
  }).filter(item=>Number.isFinite(item.score)).sort((a,b)=>a.score-b.score||a.country.name.localeCompare(b.country.name)).slice(0,8).map(item=>item.country);
}
function countryBoardView(puzzle,round,finished) {
  const hits=new Set(round.hits || []);
  const visibleLimit=finished && round.boardExpanded ? puzzle.rows.length : puzzle.boardLimit;
  const entries=puzzle.rows.slice(0,visibleLimit);
  return `<section class="question-context"><p class="context-lead">Top ${puzzle.boardLimit} by</p><h3>${puzzle.answer}</h3></section><ol class="board country-board" aria-label="Top ${puzzle.boardLimit} countries">${entries.map(([flag,country,value],index)=>{
    const known=finished || hits.has(index);
    return `<li class="row country-answer${hits.has(index)?" is-hit":""}"><span class="rank">${index+1}</span><span class="country">${known?`${flag?`<span class="flag" aria-hidden="true">${flag}</span> `:""}${displayCountryName(country)}`:"········"}</span><span class="value">${known?formatFigure(puzzle,value,true):""}</span></li>`;
  }).join("")}</ol>${finished && puzzle.rows.length>puzzle.boardLimit?`<button type="button" class="text-button" id="expand-board" aria-expanded="${!!round.boardExpanded}">${round.boardExpanded?"Show the scored board":`Show ${puzzle.rows.length-puzzle.boardLimit} more countries`}</button>`:""}`;
}
function oddOneOutView(puzzle,round,finished) {
  const choices=`<ol class="odd-choices" aria-label="Choose the country outside the top five">${round.options.map((option,index)=>{
    const odd=option==="odd-out";
    const [flag,country]=odd?[puzzle.oddOut.flag,puzzle.oddOut.country]:puzzle.rows[option];
    const selected=round.selected===option;
    const stateClass=finished?(odd?" is-answer":selected?" is-miss":" is-muted"):"";
    return `<li><button type="button" data-odd-choice="${index}" class="odd-choice${stateClass}" ${finished?"disabled":""}><span class="odd-choice-letter" aria-hidden="true">${String.fromCharCode(65+index)}</span><span class="flag" aria-hidden="true">${flag||""}</span><span class="odd-choice-country">${displayCountryName(country)}</span></button></li>`;
  }).join("")}</ol>`;
  if(!finished) return `<section class="question-context"><p class="context-lead">Four countries rank in the top five for</p><h3>${puzzle.answer}</h3><p class="message">Choose the one outside that group.</p></section>${choices}`;
  const ordered=[...puzzle.rows.slice(0,5),[puzzle.oddOut.flag,puzzle.oddOut.country,puzzle.oddOut.value,puzzle.oddOut.rank]]
    .map((row,index)=>({row,rank:row[3]??index+1}))
    .sort((a,b)=>a.rank-b.rank);
  return `<section class="question-context"><p class="context-lead">Four countries rank in the top five for</p><h3>${puzzle.answer}</h3><p class="message">Choose the one outside that group.</p></section>${choices}<section class="odd-order"><h3>Actual order</h3><p class="message">Highest to lowest, including the country outside the top five.</p><ol class="board">${ordered.map(({row,rank})=>`<li class="row"><span class="rank">${rank}</span><span class="country">${row[0]?`<span class="flag" aria-hidden="true">${row[0]}</span> `:""}${displayCountryName(row[1])}</span><span class="value">${formatFigure(puzzle,row[2],true)}</span></li>`).join("")}</ol></section>`;
}
function finishCountryBoard(puzzle,round,outcome) {
  round.score=(round.hits || []).length;
  round.solved=round.score===5;
  round.outcome=round.solved?"Five hits":outcome==="Gave up"?"Gave up":round.score?"Partial credit":"Incorrect";
  round.pairReport=`You found ${round.score} of ${puzzle.boardLimit} countries on the board.`;
  trackQuestionCompleted(puzzle,round);
  save();show("reveal");if(round.solved)celebrateCorrect();
}
function rankingComparison(puzzle, round) {
  const submitted = round.submittedOrder || round.order;
  const correct = round.correctOrder || rankingIndices(puzzle);
  const column = (label, order, comparison) => `<section class="ranking-column"><h3>${label}</h3><ol>${order.map((rowIndex, position) => {
    const [flag, country, value] = puzzle.rows[rowIndex];
    const correctPosition = correct.indexOf(rowIndex);
    const isRight = correctPosition === position;
    const result = comparison ? (isRight ? "Right position" : `Belongs at ${correctPosition + 1}`) : "";
    return `<li class="ranking-result ${comparison ? (isRight ? "right" : "moved") : ""}"><span class="rank">${position + 1}</span><span class="country">${flag ? `<span class="flag" aria-hidden="true">${flag}</span> ` : ""}${displayCountryName(country)}</span><span class="value">${formatFigure(puzzle, value, true)}</span>${result ? `<span class="position-result"><span class="position-mark" aria-hidden="true">${isRight ? "✓" : "×"}</span> ${result}</span>` : ""}</li>`;
  }).join("")}</ol></section>`;
  return `<div class="ranking-comparison" style="--positions: ${correct.length}" aria-label="Your submitted ranking compared with the correct ranking">${column("Your order", submitted, true)}${column("Correct order", correct, false)}</div>`;
}
function save() {
  try { localStorage.setItem(storageKey, JSON.stringify(state)); } catch {}
}
function celebrateCorrect() {
  try {
    if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") navigator.vibrate(24);
  } catch {}
}
function animatePoints(counter, points) {
  const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  if (!counter || !points || reducedMotion) {
    if (counter) counter.textContent = String(points);
    return;
  }
  const started = performance.now();
  const duration = 620;
  function tick(now) {
    const progress = Math.min(1, (now - started) / duration);
    const eased = 1 - Math.pow(1 - progress, 3);
    counter.textContent = String(Math.round(points * eased));
    if (progress < 1) requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
}
function playResultWash(kind) {
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
  const body = document.body;
  for (const tone of ["correct", "wrong", "partial"]) body.classList.remove(`result-wash-${tone}`);
  void body.offsetWidth;
  const className = `result-wash-${kind}`;
  const animationName = `paper-wash-${kind}`;
  const clear = event => {
    if (event.target !== body || event.animationName !== animationName) return;
    body.classList.remove(className);
    body.removeEventListener("animationend", clear);
  };
  body.addEventListener("animationend", clear);
  body.classList.add(className);
}
function show(focus) {
  restart.hidden = state === null;
  roundTrack.hidden = state === null;
  if (state === null) {
    progress.textContent = "";
    if (!hasSeenDemo()) {
      game.innerHTML = "";
      if (!practiceIntro.open) {
        practiceIntro.showModal();
        if (focus) practiceIntro.querySelector("h2").focus();
      }
      return;
    }
    game.innerHTML = `
      <section class="welcome">
        <h2 tabindex="-1">How to play</h2>
        <p>Five rounds · up to ${MAX_GAME_POINTS} points.</p>
        <ol><li><strong>Round 1 · Choose the statistic.</strong> Read the country figures and choose what they measure. The answer is final and worth up to 1 point.</li>
        <li><strong>Round 2 · Choose the statistic.</strong> Read the country figures and choose what they measure. The answer is final and worth up to 2 points.</li>
        <li><strong>Round 3 · Odd one out.</strong> Four countries are in the category’s top five; one is outside it. Choose the outsider for 3 points.</li>
        <li><strong>Round 4 · Rank the countries.</strong> Put four countries from highest to lowest. Earn 1 point for each country in the correct position, up to 4.</li>
        <li><strong>Round 5 · Find countries.</strong> Guess countries on the hidden Top ${Math.min(7,puzzles[4].rows.length)} board. You get five guesses total and earn 1 point for each country you find there, up to 5.</li>
        </ol>
        <button class="primary" id="start">Start puzzle</button>
      </section>`;
    game.querySelector("#start").onclick = startDailyGame;
    if (focus) game.querySelector("h2").focus();
    return;
  }
  const { index, rounds } = state;
  const puzzle = puzzles[index];
  for (const [step, segment] of [...roundTrack.children].entries()) {
    segment.classList.toggle("played", step < index || rounds[step]?.score != null);
    segment.classList.toggle("current", step === index);
  }
  progress.textContent = puzzle ? `Round ${index + 1} of ${puzzles.length}` : "Puzzle complete";
  if (!puzzle) {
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
    const squares = rounds.map(round => round.solved ? "🟩" : round.score ? "🟨" : "⬜").join(" ");
    game.innerHTML = `
      <section class="results"><h2 tabindex="-1">${total} / ${MAX_GAME_POINTS}</h2>
      <p class="summary">${rounds.filter(round => round.solved).length} of 5 questions solved</p>
      <ol>${puzzles.map((item, i) => `<li class="result-row"><span>${item.answer}</span><strong>${rounds[i].outcome || (rounds[i].solved ? "Solved" : "Gave up")} · ${roundPoints(rounds[i])}/${maxPointsForRound(i)}</strong></li>`).join("")}</ol>
      <div class="controls"><button type="button" class="primary" id="copy">Copy scorecard</button></div>
      <p class="message" role="status" id="copy-status"></p><textarea class="share" id="share-text" aria-label="Scorecard text" readonly hidden></textarea></section>`;
    game.querySelector("#copy").onclick = async () => {
      const shareUrl = new URL(location.href);
      shareUrl.searchParams.set("ref", "scorecard");
      const scheduledDate = manifest.releaseSchedule?.find(item => item.edition === edition)?.date;
      const scorecardDate = edition === "playtest" ? null : gameDate || scheduledDate;
      const gameLabel = scorecardDate
        ? new Intl.DateTimeFormat(undefined, { timeZone: "UTC", year: "numeric", month: "short", day: "numeric" }).format(new Date(`${scorecardDate}T00:00:00Z`))
        : edition;
      const share = `Go Figure · ${gameLabel}\n${squares} ${total}/${MAX_GAME_POINTS}\n${shareUrl}`;
      analytics.track("scorecard_share_clicked", { edition, total_points: total });
      try {
        await navigator.clipboard.writeText(share);
        game.querySelector("#copy-status").textContent = "Scorecard copied.";
      } catch {
        const field = game.querySelector("#share-text");
        field.hidden = false;
        field.value = share;
        field.select();
        game.querySelector("#copy-status").textContent = "Scorecard ready to copy.";
      }
    };
    if (focus) game.querySelector("h2").focus();
    return;
  }
  const round = rounds[index];
  if (!round.analyticsStartedAt) {
    round.analyticsStartedAt = Date.now();
    save();
    analytics.track("question_started", questionProperties(puzzle, round));
  }
  const finished = round.score !== null;
  const maxPoints = maxPointsForRound(index);
  const remaining = Math.max(0, maxPoints - round.guesses.length);
  const ranking = puzzle.type === "ranking";
  const countryBoard = puzzle.type === "country-board";
  const oddOneOut = puzzle.type === "odd-one-out";
  const choice = puzzle.type === "choice" || round.converted === true;
  const showUnits = finished || !choice;
  const order = ranking ? rankingIndices(puzzle) : [];
  const lastGuess = round.guesses.at(-1);
  const feedbackGuide = {
    Hot: "Very close; try a more precise description.",
    Warm: "Related topic, but a different measure.",
    Cold: "Try a different topic."
  }[feedback];
  const guessStatus = countryBoard ? (round.boardFeedback || `${remaining} guesses left · one point for each country on the board`)
    : feedback ? `${feedback} · ${feedbackGuide} · ${round.guesses.length <= 5 ? "−1 point" : "No points left to lose"} · ${remaining ? `${remaining} scoring ${remaining === 1 ? "guess" : "guesses"} left` : "keep guessing for a zero-point solve"}`
    : lastGuess ? judge(puzzle, lastGuess) : "";
  const resultKind = round.solved ? "correct" : round.score > 0 ? "partial" : round.outcome === "Gave up" ? "revealed" : "wrong";
  const resultLabel = round.solved ? (countryBoard ? "Five hits" : "Correct") : round.score > 0 ? "Partial credit" : round.outcome === "Gave up" ? "Answer revealed" : countryBoard ? "No countries found" : "Not quite";
  const questionNote = puzzle.questionNote ? `<p class="message question-note">${puzzle.questionNote}</p>` : "";
  const questionTitle = ranking ? "Rank the countries" : countryBoard ? "Find countries" : oddOneOut ? "Pick the odd one out" : "Guess the metric";
  const questionContent = ranking
    ? finished ? rankingComparison(puzzle, round) : rankingView(puzzle,round)
    : countryBoard ? countryBoardView(puzzle,round,finished)
    : oddOneOut ? oddOneOutView(puzzle,round,finished)
    : `<ol id="ranking" class="board" aria-label="Ranked countries">${puzzle.rows.map(([flag, country, value, rank], i) =>
      `<li class="row"${i >= 5 && !round.expanded ? " hidden" : ""}><span class="rank">${rank ?? i + 1}</span><span class="country">${flag ? `<span class="flag" aria-hidden="true">${flag}</span> ` : ""}${displayCountryName(country)}</span><span class="value">${formatFigure(puzzle, value, finished, showUnits)}</span></li>`
    ).join("")}</ol>
    ${puzzle.rows.length > 5 ? `<button type="button" class="text-button" id="expand" aria-expanded="${!!round.expanded}" aria-controls="ranking">${round.expanded ? "Show fewer countries" : "Show " + (puzzle.rows.length - 5) + " more countries"}</button>` : ""}`;
  game.innerHTML = `
    <div class="round"><h2 tabindex="-1">${questionTitle}</h2></div>
    ${questionNote}
    ${questionContent}
    ${finished ? `
      <section class="reveal is-${resultKind}${focus === "reveal" ? " is-fresh" : ""}" tabindex="-1" aria-labelledby="answer"><div class="result-heading"><p class="outcome" role="status" aria-label="${resultLabel}. ${round.score} of ${maxPoints} points earned.">${resultLabel}</p><p class="points-earned" aria-label="${round.score} of ${maxPoints} points earned"><span aria-hidden="true">${round.score ? "+" : ""}</span><span aria-hidden="true" data-score-counter>${round.score && focus === "reveal" ? "0" : round.score}</span><span aria-hidden="true"> / ${maxPoints} points</span><span class="sr-only">${round.score} of ${maxPoints} points earned</span></p></div>
      <h2 id="answer">${puzzle.answer}</h2>
      <p>${round.pairReport || ""}</p><p>${puzzle.year} · ${puzzle.detail.replace(/^2022 · /,"")}</p><a href="${puzzle.source}" target="_blank" rel="noopener noreferrer">${puzzle.attribution}</a></section>
      <div class="controls"><button class="primary" id="next">${index === puzzles.length - 1 ? "See score" : "Next round"}</button></div>`
    : `
      ${ranking ? "" : countryBoard ? `<form id="country-guess-form"><div class="country-autocomplete"><input aria-label="Guess a country" aria-describedby="guess-help" aria-autocomplete="list" aria-controls="country-suggestions" aria-expanded="false" role="combobox" name="country" placeholder="Guess a country" maxlength="80" autocomplete="off" required><ul id="country-suggestions" class="country-suggestions" role="listbox" aria-label="Country suggestions" hidden></ul></div><button class="primary">Guess</button></form><p class="message guess-status" role="status">${guessStatus}</p><p class="message" id="guess-help">${remaining} guesses left · one point for each country found.</p>` : oddOneOut ? "" : choice ? `${round.converted ? `<p class="message">Choice mode · up to ${Math.min(2,maxPoints)} ${Math.min(2,maxPoints)===1?"point":"points"} for this question.</p>` : ""}${choiceView(round)}` : `<form><input aria-label="Your guess" aria-describedby="guess-help" name="guess" placeholder="Type your guess" maxlength="120" autocomplete="off" required><button class="primary">Guess</button></form>
      <p class="message guess-status${feedback ? " is-wrong" : ""}" role="status">${guessStatus}</p>
      <p class="message" id="guess-help">${feedback ? "Try another way to describe it." : remaining ? `${remaining} scoring ${remaining === 1 ? "guess" : "guesses"} left` : "Keep guessing for a zero-point solve"}.</p>`}
      ${puzzle.type==="free" && !choice ? `<button class="text-button" id="convert" type="button">Switch to choices · max ${Math.min(2,maxPoints)} ${Math.min(2,maxPoints)===1?"point":"points"}</button>` : ""}
      <button class="text-button" id="give-up" type="button">Give up</button>`
    }`;
  const expand = game.querySelector("#expand");
  const expandBoard = game.querySelector("#expand-board");
  if (expandBoard) expandBoard.onclick = () => {
    round.boardExpanded = !round.boardExpanded;
    save();
    show();
  };
  if (expand) expand.onclick = () => {
    round.expanded = !round.expanded;
    if (round.expanded) analytics.track("ranking_list_expanded", questionProperties(puzzle, round));
    for (const row of game.querySelectorAll(".row:nth-child(n+6)")) row.hidden = !round.expanded;
    expand.setAttribute("aria-expanded", String(round.expanded));
    expand.textContent = round.expanded ? "Show fewer countries" : "Show " + (puzzle.rows.length - 5) + " more countries";
    save();
  };
  if (finished) {
    game.querySelector("#next").onclick = () => { state.index++; feedback = ""; save(); show("heading"); };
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
    const countryGuessForm=game.querySelector("#country-guess-form");
    if(countryGuessForm) countryGuessForm.onsubmit=event=>{
      event.preventDefault();
      const input=countryGuessForm.elements.country;
      const value=input.value;
      const code=input.dataset.countryCode || countryCodeForName(value);
      const guess=code?`iso:${code}`:canonicalCountry(value);
      if(!guess) return;
      if(round.guesses.includes(guess)) {
        round.boardFeedback="You already tried that country. It didn’t use a guess.";
        show("input");
        return;
      }
      round.guesses.push(guess);
      const boardRows=puzzle.rows.slice(0,puzzle.boardLimit);
      const canonicalGuess=canonicalCountry(value);
      const matchesRow=row=>(code && countryCodeFromFlag(row[0])===code) || canonicalCountry(row[1])===canonicalGuess;
      const hitIndex=boardRows.findIndex(matchesRow);
      if(hitIndex>=0) {
        round.hits ||= [];
        round.hits.push(hitIndex);
        round.boardFeedback=`On the board: #${hitIndex+1}. ${round.hits.length} found · ${Math.max(0,5-round.guesses.length)} guesses left.`;
      } else {
        const outsideIndex=puzzle.rows.findIndex(matchesRow);
        round.boardFeedback=outsideIndex>=puzzle.boardLimit
          ? `Just outside the Top ${puzzle.boardLimit}. ${Math.max(0,5-round.guesses.length)} guesses left.`
          : `Not on the board. ${Math.max(0,5-round.guesses.length)} guesses left.`;
      }
      if(round.guesses.length>=5) finishCountryBoard(puzzle,round,"Out of guesses");
      else {save();show("input");}
    };
    if(countryGuessForm) {
      const input=countryGuessForm.elements.country;
      const list=countryGuessForm.querySelector("#country-suggestions");
      let active=-1;
      const closeSuggestions=()=>{list.hidden=true;list.innerHTML="";input.setAttribute("aria-expanded","false");input.removeAttribute("aria-activedescendant");active=-1;};
      const updateSuggestions=()=>{
        const matches=countrySuggestions(input.value);
        list.innerHTML=matches.map((country,index)=>`<li id="country-suggestion-${index}" role="option" aria-selected="false" data-country-suggestion="${index}" data-country-code="${country.code}" data-country-name="${encodeURIComponent(country.name)}"><span aria-hidden="true">${country.flag}</span> ${country.name}</li>`).join("");
        list.hidden=matches.length===0;
        input.setAttribute("aria-expanded",String(matches.length>0));
        input.removeAttribute("aria-activedescendant");
        active=-1;
      };
      const selectSuggestion=option=>{input.value=decodeURIComponent(option.dataset.countryName);input.dataset.countryCode=option.dataset.countryCode;closeSuggestions();input.focus();};
      input.addEventListener("input",()=>{delete input.dataset.countryCode;updateSuggestions();});
      input.addEventListener("keydown",event=>{
        const options=[...list.querySelectorAll("[role=option]")];
        if(event.key==="Escape"){closeSuggestions();return;}
        if(list.hidden||!options.length)return;
        if(event.key==="ArrowDown"||event.key==="ArrowUp") {
          event.preventDefault();
          active=(active+(event.key==="ArrowDown"?1:-1)+options.length)%options.length;
          options.forEach((option,index)=>option.setAttribute("aria-selected",String(index===active)));
          input.setAttribute("aria-activedescendant",options[active].id);
        } else if(event.key==="Enter"&&active>=0) {
          event.preventDefault();selectSuggestion(options[active]);
        }
      });
      list.addEventListener("pointerdown",event=>{
        const option=event.target.closest("[data-country-suggestion]");
        if(!option)return;
        event.preventDefault();selectSuggestion(option);
      });
      input.addEventListener("blur",()=>setTimeout(closeSuggestions,120));
    }
    for(const button of game.querySelectorAll("[data-odd-choice]")) button.onclick=()=>{
      const selected=round.options[Number(button.dataset.oddChoice)];
      round.selected=selected;
      round.solved=selected==="odd-out";
      round.score=round.solved?maxPointsForRound(state.index):0;
      round.outcome=round.solved?"Correct":"Incorrect";
      round.pairReport=round.solved
        ? `${puzzle.oddOut.country} is outside the top five for this category.`
        : `${puzzle.oddOut.country} is the only choice outside the top five for this category.`;
      trackQuestionCompleted(puzzle,round);
      save();show("reveal");if(round.solved)celebrateCorrect();
    };
    for(const button of game.querySelectorAll("[data-choice]")) button.onclick=()=>{
      round.solved=round.options[Number(button.dataset.choice)]===puzzle.answer;
      round.score=round.solved ? (round.converted ? Math.min(2,maxPoints,remaining) : maxPoints) : 0;
      round.outcome=round.solved ? (round.converted ? "Correct with choices" : "Correct") : "Incorrect";
      trackQuestionCompleted(puzzle, round);
      save();show("reveal");if(round.solved) celebrateCorrect();
    };
    if(ranking) bindRanking(game,round,()=>{save();show();},()=>{
      const result=rankingScore(round.order,rankingIndices(puzzle));
      round.score=result.points;round.solved=result.right===result.positions;
      round.outcome=round.solved ? "Correct" : result.right ? "Partial credit" : "Incorrect";
      round.pairReport=`${result.right} of ${result.positions} countries in the right position.`;
      round.submittedOrder=[...round.order];
      round.correctOrder=rankingIndices(puzzle);
      round.expanded=true;
      trackQuestionCompleted(puzzle, round);
      save();show("reveal");if(round.solved) celebrateCorrect();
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
          round.score = remaining;
        } else {
          round.guesses.push(guess);
          feedback = result;
        }
      }
      const correct = round.solved;
      if (correct) trackQuestionCompleted(puzzle, round);
      save();
      show(round.score === null ? "input" : "reveal");
      if (correct) celebrateCorrect();
    };
  }
  if (focus === "reveal") {
    animatePoints(game.querySelector("[data-score-counter]"), round.score);
    if (resultKind !== "revealed") playResultWash(resultKind);
  }
  if (focus === "heading") game.querySelector("h2").focus();
  if (focus === "input") game.querySelector("input").focus();
  if (focus === "choices") game.querySelector("[data-choice]")?.focus();
  if (focus === "reveal") game.querySelector(".reveal").focus();
}
analytics.track("app_opened", { edition, saved_game: state !== null, referral_source: shareReferral ? "scorecard" : null });
show();

})().catch(error => console.error("Go Figure could not start:", error));
