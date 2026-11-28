const playtest = [
  {
    level: "Easy", answer: "Total population",
    rows: [["🇮🇳","India","1.4B"],["🇨🇳","China","1.4B"],["🇺🇸","United States","340M"],["🇮🇩","Indonesia","278M"],["🇵🇰","Pakistan","240M"],["🇳🇬","Nigeria","224M"]],
    aliases: ["population","total population","population size","most populous countries","number of people","people","inhabitants","population by country","country population","countries by population", "how many people live there", "population count"],
    hot: ["population density", "population growth", "population change", "adult population", "working age population", "registered voters"],
    warm: ["birth rate", "fertility rate", "urban population", "median age", "life expectancy", "gdp", "labor force", "immigration rate", "household size", "urbanization", "families"],
    detail: "Population estimates for 2023, rounded. India was slightly ahead of China even though both round to 1.4 billion.",
    source: "https://population.un.org/wpp/", attribution: "UN World Population Prospects"
  },
  {
    level: "Medium", answer: "Men’s FIFA World Cup titles",
    rows: [["🇧🇷","Brazil","5"],["🇩🇪","Germany","4"],["🇮🇹","Italy","4",2],["🇦🇷","Argentina","3"],["🇫🇷","France","2"],["🇺🇾","Uruguay","2",5]],
    aliases: ["world cup","fifa world cup","world cup wins","world cups won","world cup titles","fifa world cup titles","fifa world cup wins","mens world cup","mens world cup titles","mens fifa world cup titles","soccer world cup wins","number of world cup wins","world cup trophies","world cup winners", "mens soccer world cup championships", "football world cups won", "men's fifa world cup championships", "fifa men's world cup titles", "number of men's world cup titles", "world cup championships won by men", "men's football world cup wins", "men's soccer world cup titles",
      "times a country won the mens world cup",
      "times a national team won the fifa world cup",
      "mens national soccer world championships",
      "how often they won the football world cup",
      "how many world cups the mens teams have won",
      "how many times they have been world cup champions",
      "how many fifa world cup trophies their mens team has",
      "world cup trophies lifted by the mens national team",
      "fifa titles won in the mens world cup",
      "mens senior football world cup winners by titles",
      "mens soccer world champion titles",
      "times crowned mens world champions in football",
      "count of mens fifa world cup trophies",
      "mens world cup tournament wins",
      "finals won in the mens fifa world cup"
    ],
    hot: ["world cup appearances", "world cup goals", "world cup matches won", "world cup finals", "world cup finals reached", "world cup goals scored", "womens world cup titles", "world cup final wins", "men's world cup runner up finishes", "world cup tournament wins", "fifa world cup championships"],
    warm: ["fifa rankings", "soccer rankings", "olympic medals", "euro titles", "soccer", "football", "super bowl wins", "superbowl wins", "super bowl titles", "super bowl championships", "nfl championships", "champions league wins", "olympic gold medals", "continental soccer championships", "sports", "international football tournaments", "national soccer teams", "football rankings"],
    detail: "Men’s tournament titles through 2022. Uruguay won the inaugural tournament in 1930 and won again in 1950.",
    source: "https://www.fifa.com/en/tournaments/mens/worldcup/articles/teams-most-wins-titles-trophies", attribution: "FIFA"
  },
  {
    level: "Medium", answer: "Number of countries sharing a land border",
    rows: [["🇨🇳","China","14"],["🇷🇺","Russia","14",1],["🇧🇷","Brazil","10"],["🇫🇷","France","10",3],["🇨🇩","DR Congo","9"],["🇩🇪","Germany","9",5]],
    aliases: ["borders","land borders","number of borders","number of land borders","bordering countries","neighboring countries","neighbouring countries","number of neighboring countries","number of neighbouring countries","land neighbors","land neighbours","countries they share borders with","countries sharing a land border","number of countries sharing a land border","countries bordered", "number of land neighbors", "countries sharing borders", "how many countries border it by land", "how many land neighbors it has", "number of countries it borders", "countries it shares a land boundary with", "number of neighboring nations by land", "count of countries sharing its land borders",
      "land neighbour count",
      "land neighbor count",
      "number of adjoining countries",
      "number of contiguous countries",
      "count of countries directly bordering it",
      "count of countries with a shared land boundary",
      "foreign countries bordering it on land",
      "how many other countries touch it by land",
      "how many countries it physically borders",
      "how many different countries it shares a land border with",
      "how many land borders with other countries it has",
      "how many neighbouring states share a land boundary",
      "number of sovereign countries on its land borders",
      "number of countries connected to it by a land border",
      "count of international neighbors by land"
    ],
    hot: ["border length", "longest border", "number of borders including maritime borders", "length of land borders", "border crossings", "maritime neighbors", "neighbors", "number of land neighbors", "contiguous neighbors", "countries with a shared land boundary", "bordering nations", "land boundary count"],
    warm: ["time zones", "land area", "coastline length", "number of bordering oceans", "number of time zones", "coastline length", "land area", "maps", "geography", "island countries", "international borders", "country size", "mountain ranges"],
    detail: "France borders Brazil and Suriname via French Guiana. The displayed counts follow the source’s border conventions.",
    source: "https://x.com/stats_feed/status/2125663999752646658", attribution: "World of Statistics"
  },
  {
    level: "Hard", answer: "Daily cups of coffee per person",
    rows: [["🇱🇺","Luxembourg","5.3"],["🇫🇮","Finland","3.8"],["🇸🇪","Sweden","2.6"],["🇳🇴","Norway","2.6"],["🇩🇰","Denmark","2.0"],["🇦🇹","Austria","2.0"],["🇧🇷","Brazil","1.6",12]],
    aliases: ["coffee","coffee consumption","coffee drinking","cups of coffee","cups of coffee per day","coffee per capita","coffee consumption per capita","daily coffee consumption","daily cups of coffee per person","coffee drunk per person", "coffee intake", "cups of coffee drunk per person", "daily cups per person", "cups per person per day", "cups of coffee per capita per day", "average daily coffee cups per person", "how many cups of coffee people drink per day", "coffee cups consumed per person each day", "daily coffee intake per person",
      "average cups of coffee per person per day",
      "average coffee consumption per person per day",
      "coffee cups drunk daily per capita",
      "coffee cups per head each day",
      "cups of coffee per resident per day",
      "cups of coffee per day for the average person",
      "coffee consumed daily in cups per person",
      "average number of coffees drunk each day",
      "daily coffees per person",
      "how many coffees people have a day",
      "how many cups of coffee the average person drinks daily",
      "how much coffee one person drinks in a day",
      "cups of coffee a person drinks on a typical day",
      "average cups of coffee drunk by one person every day",
      "per person coffee consumption in cups per day"
    ],
    hot: ["coffee production", "coffee exports", "coffee imports", "coffee sales", "coffee grown", "coffee beans", "coffee shops", "coffee sold", "coffee per household", "coffee bean imports", "coffee consumption per person", "coffee cups per day", "coffee consumption by capita", "daily caffeine from coffee"],
    warm: ["tea", "tea consumption", "beer consumption", "alcohol consumption", "caffeine consumption", "caffeine", "beverage consumption", "energy drink consumption", "tea drunk per person", "cafes per capita", "cafes", "drinks", "hot drink consumption", "coffee culture", "beverage preferences", "milk consumption"],
    detail: "These are Cafely’s 2025 estimates of daily coffee consumption across the countries it compared.",
    source: "https://cafely.com/blogs/research/which-country-consumes-the-most-coffee", attribution: "Cafely, 2025"
  },
  {
    level: "Difficult", answer: "Number of three-star Michelin restaurants",
    rows: [["🇫🇷","France","31"],["🇯🇵","Japan","20"],["🇪🇸","Spain","16"],["🇺🇸","United States","16",3],["🇮🇹","Italy","15"],["🇩🇪","Germany","12"]],
    aliases: ["3 star michelin restaurants","three star michelin restaurants","michelin three star restaurants","michelin 3 star restaurants","number of three star michelin restaurants","three michelin stars","3 michelin stars","restaurants with three michelin stars","restaurants with 3 michelin stars", "restaurants awarded three michelin stars", "michelin restaurants with three stars"],
    hot: ["michelin stars", "michelin restaurants", "michelin starred restaurants", "michelin star restaurants", "most michelin stars", "michelin", "two star michelin restaurants", "two star restaurants", "michelin star count", "michelin stars per capita"],
    warm: ["fine dining", "number of restaurants", "restaurants", "best restaurants", "restaurant awards", "fine dining spending", "celebrity chefs", "restaurant reservations", "food", "chefs"],
    detail: "Counts from the rankings compiled from 2025–2026 Michelin Guide editions. The source groups Monaco with France.",
    source: "https://twiscan.com/en/x/stats_feed", attribution: "World of Statistics, via Michelin Guide"
  }
];

const editionIds = Object.keys(editions);
const pacificDate = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/Los_Angeles", year: "numeric", month: "2-digit", day: "2-digit"
}).format(new Date());
const startDate = Date.UTC(2026, 10, 27);
const day = Math.floor((Date.parse(pacificDate + "T00:00:00Z") - startDate) / 86400000);
const query = new URLSearchParams(location.search);
const requested = query.get("game");
const shareReferral = query.get("ref") === "scorecard";
const defaultId = editionIds[Math.min(6, Math.max(0, day))];
const edition = requested === "playtest" || editionIds.includes(requested) ? requested : defaultId;
const schedule = edition === "playtest" ? ["P.1","P.2","P.3","P.4","P.5"] : schedules[editionIds.indexOf(edition)];
const puzzles = schedule.map((ref,index)=>curate(ref,index,editions,playtest));
const storageKey = "go-figure-mixed-v1-" + edition;
const demoStorageKey = "go-figure-demo-seen-v1";
const demoPuzzle = curate("1.2", 1, editions, playtest);
const picker = document.querySelector("#edition");
for (const id of [...editionIds, "playtest"]) {
  picker.add(new Option(id === "playtest" ? "Original playtest" : id, id, false, id === edition));
}
picker.onchange = () => { location.search = "?game=" + picker.value; };
history.replaceState(null, "", "?game=" + edition);
const game = document.querySelector("#game");
const progress = document.querySelector("#progress");
const roundTrack = document.querySelector("#round-track");
const restart = document.querySelector("#restart");
const restartDialog = document.querySelector("#restart-dialog");
const practiceIntro = document.querySelector("#practice-intro");
const analytics = window.GoFigureAnalytics || {track() {}};
const questionProperties = (puzzle, round) => ({
  edition,
  question_number: state.index + 1,
  question_type: puzzle.type,
  difficulty: puzzle.level,
  answer_mode: round.converted ? "converted_choice" : puzzle.type === "choice" ? "multiple_choice" : puzzle.type === "ranking" ? "ranking" : "free_form",
  referral_source: state?.referralSource || (shareReferral ? "scorecard" : null)
});
function trackQuestionCompleted(puzzle, round) {
  const attempts = puzzle.type === "free" && !round.converted
    ? round.guesses.length + (round.solved ? 1 : 0)
    : round.solved || puzzle.type === "choice" || round.converted || puzzle.type === "ranking" ? 1 : round.guesses.length;
  analytics.track("question_completed", {
    ...questionProperties(puzzle, round),
    outcome: round.solved ? "correct" : round.outcome === "Partial credit" ? "partial_credit" : round.outcome === "Gave up" ? "gave_up" : "incorrect",
    solved: !!round.solved,
    points: round.score,
    attempts,
    duration_seconds: round.analyticsStartedAt ? Math.round((Date.now() - round.analyticsStartedAt) / 1000) : null
  });
}
const fresh = () => ({ version: 3, index: 0, rounds: puzzles.map(startRound) });
function restore() {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    if (saved && Number.isInteger(saved.index) && saved.index >= 0 && saved.index <= puzzles.length && saved.rounds.length === puzzles.length && saved.rounds.every(round => Array.isArray(round.guesses) && [null, 0, 1, 2, 3, 4, 5].includes(round.score))) {
      if (!saved.version) {
        for (const round of saved.rounds) {
          round.solved = round.score > 0;
          if (round.solved) round.score += 2;
        }
        saved.version = 2;
      }
      for (const round of saved.rounds) delete round.hintsUsed;
      saved.version = 3;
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
  analytics.track("game_started", { edition, question_count: puzzles.length, referral_source: state.referralSource });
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
    `<li class="row"${index >= 5 && !demoExpanded ? " hidden" : ""}><span class="rank">${index + 1}</span><span class="country">${flag ? `<span class="flag" aria-hidden="true">${flag}</span> ` : ""}${country}</span><span class="value">${value}</span></li>`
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
  analytics.track("game_restarted", { edition, question_reached: state ? Math.min(state.index + 1, puzzles.length) : 0 });
  state = null;
  feedback = "";
  save();
  show("heading");
});
const normalize = value => value.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[’']/g, "").replace(/[^a-z0-9]+/g, " ").trim().replace(/^(the |most )/, "");
function rankingComparison(puzzle, round) {
  const submitted = round.submittedOrder || round.order;
  const correct = round.correctOrder || rankingIndices(puzzle);
  const column = (label, order, comparison) => `<section class="ranking-column"><h3>${label}</h3><ol>${order.map((rowIndex, position) => {
    const [flag, country, value] = puzzle.rows[rowIndex];
    const correctPosition = correct.indexOf(rowIndex);
    const isRight = correctPosition === position;
    const result = comparison ? (isRight ? "Right position" : `Belongs at ${correctPosition + 1}`) : "";
    return `<li class="ranking-result ${comparison ? (isRight ? "right" : "moved") : ""}"><span class="rank">${position + 1}</span><span class="country">${flag ? `<span class="flag" aria-hidden="true">${flag}</span> ` : ""}${country}</span><span class="value">${formatFigure(puzzle, value, true)}</span>${result ? `<span class="position-result"><span class="position-mark" aria-hidden="true">${isRight ? "✓" : "×"}</span> ${result}</span>` : ""}</li>`;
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
        <p>Five questions, 25 possible points.</p>
        <ol><li>Choose the metric in the first two rounds. Each choice is final.</li>
        <li>Type your guesses in rounds three and four. Each miss costs one point. You can switch to choices for up to 2 points.</li>
        <li>Finish by ordering countries from highest to lowest. Each correctly ordered pair counts.</li>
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
    const total = rounds.reduce((sum, round) => sum + round.score, 0);
    if (!state.analyticsCompleted) {
      state.analyticsCompleted = true;
      save();
      analytics.track("game_completed", {
        edition,
        question_count: rounds.length,
        questions_solved: rounds.filter(round => round.solved).length,
        total_points: total,
        referral_source: state.referralSource || null,
        duration_seconds: state.startedAt ? Math.round((Date.now() - state.startedAt) / 1000) : null
      });
    }
    const squares = rounds.map(round => round.solved ? "🟩" : round.score ? "🟨" : "⬜").join(" ");
    game.innerHTML = `
      <section class="results"><h2 tabindex="-1">${total} / 25</h2>
      <p class="summary">${rounds.filter(round => round.solved).length} of 5 questions solved</p>
      <ol>${puzzles.map((item, i) => `<li class="result-row"><span>${item.answer}</span><strong>${rounds[i].outcome || (rounds[i].solved ? "Solved" : "Gave up")} · ${rounds[i].score}/5</strong></li>`).join("")}</ol>
      <div class="controls"><button type="button" class="primary" id="copy">Copy scorecard</button></div>
      <p class="message" role="status" id="copy-status"></p><textarea class="share" id="share-text" aria-label="Scorecard text" readonly hidden></textarea></section>`;
    game.querySelector("#copy").onclick = async () => {
      const shareUrl = new URL(location.href);
      shareUrl.searchParams.set("ref", "scorecard");
      const share = `Go Figure · ${edition}\n${squares} ${total}/25\n${shareUrl}`;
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
  const remaining = Math.max(0, 5 - round.guesses.length);
  const ranking = puzzle.type === "ranking";
  const choice = puzzle.type === "choice" || round.converted === true;
  const showUnits = finished || !choice;
  const order = ranking ? rankingIndices(puzzle) : [];
  const lastGuess = round.guesses.at(-1);
  const feedbackGuide = {
    Hot: "Very close; try a more precise description.",
    Warm: "Related topic, but a different measure.",
    Cold: "Try a different topic."
  }[feedback];
  const guessStatus = feedback
    ? `${feedback} · ${feedbackGuide} · ${round.guesses.length <= 5 ? "−1 point" : "No points left to lose"} · ${remaining ? `${remaining} scoring ${remaining === 1 ? "guess" : "guesses"} left` : "keep guessing for a zero-point solve"}`
    : lastGuess ? judge(puzzle, lastGuess) : "";
  const resultKind = round.solved ? "correct" : round.score > 0 ? "partial" : round.outcome === "Gave up" ? "revealed" : "wrong";
  const resultLabel = round.solved ? "Correct" : round.score > 0 ? "Partial credit" : round.outcome === "Gave up" ? "Answer revealed" : "Not quite";
  game.innerHTML = `
    <div class="round"><h2 tabindex="-1">${ranking ? puzzle.answer : "Guess the metric"}</h2></div>
    ${ranking && finished ? rankingComparison(puzzle, round) : ranking ? rankingView(puzzle,round) : `<ol id="ranking" class="board" aria-label="Ranked countries">${puzzle.rows.map(([flag, country, value, rank], i) =>
      `<li class="row"${i >= 5 && !round.expanded ? " hidden" : ""}><span class="rank">${rank ?? i + 1}</span><span class="country">${flag ? `<span class="flag" aria-hidden="true">${flag}</span> ` : ""}${country}</span><span class="value">${formatFigure(puzzle, value, finished, showUnits)}</span></li>`
    ).join("")}</ol>
    ${puzzle.rows.length > 5 ? `<button type="button" class="text-button" id="expand" aria-expanded="${!!round.expanded}" aria-controls="ranking">${round.expanded ? "Show fewer countries" : "Show " + (puzzle.rows.length - 5) + " more countries"}</button>` : ""}`}
    ${finished ? `
      <section class="reveal is-${resultKind}${focus === "reveal" ? " is-fresh" : ""}" tabindex="-1" aria-labelledby="answer"><div class="result-heading"><p class="outcome" role="status" aria-label="${resultLabel}. ${round.score} of 5 points earned.">${resultLabel}</p><p class="points-earned" aria-label="${round.score} of 5 points earned"><span aria-hidden="true">${round.score ? "+" : ""}</span><span aria-hidden="true" data-score-counter>${round.score && focus === "reveal" ? "0" : round.score}</span><span aria-hidden="true"> / 5 points</span><span class="sr-only">${round.score} of 5 points earned</span></p></div>
      <h2 id="answer">${puzzle.answer}</h2>
      <p>${round.pairReport || ""}</p><p>${puzzle.year} · ${puzzle.detail.replace(/^2022 · /,"")}</p><a href="${puzzle.source}" target="_blank" rel="noopener noreferrer">${puzzle.attribution}</a></section>
      <div class="controls"><button class="primary" id="next">${index === puzzles.length - 1 ? "See score" : "Next round"}</button></div>`
    : `
      ${ranking ? "" : choice ? `${round.converted ? `<p class="message">Choice mode · up to 2 points for this question.</p>` : ""}${choiceView(round)}` : `<form><input aria-label="Your guess" aria-describedby="guess-help" name="guess" placeholder="Type your guess" maxlength="120" autocomplete="off" required><button class="primary">Guess</button></form>
      <p class="message guess-status${feedback ? " is-wrong" : ""}" role="status">${guessStatus}</p>
      <p class="message" id="guess-help">${feedback ? "Try another way to describe it." : remaining ? `${remaining} scoring ${remaining === 1 ? "guess" : "guesses"} left` : "Keep guessing for a zero-point solve"}.</p>`}
      ${puzzle.type==="free" && !choice ? `<button class="text-button" id="convert" type="button">Switch to choices · max 2 points</button>` : ""}
      <button class="text-button" id="give-up" type="button">Give up</button>`
    }`;
  const expand = game.querySelector("#expand");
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
      analytics.track("choice_conversion_used", { ...questionProperties(puzzle, round), points_cap: 2, prior_wrong_guesses: round.guesses.length });
      save();
      show("choices");
    };
    function giveUp() {
      round.solved = false;
      round.score = 0;
      round.outcome = "Gave up";
      trackQuestionCompleted(puzzle, round);
      save();
      show("reveal");
    }
    game.querySelector("#give-up").onclick = giveUp;
    for(const button of game.querySelectorAll("[data-choice]")) button.onclick=()=>{
      round.solved=round.options[Number(button.dataset.choice)]===puzzle.answer;
      round.score=round.solved ? (round.converted ? Math.min(2, remaining) : remaining) : 0;
      round.outcome=round.solved ? (round.converted ? "Correct with choices" : "Correct") : "Incorrect";
      trackQuestionCompleted(puzzle, round);
      save();show("reveal");if(round.solved) celebrateCorrect();
    };
    if(ranking) bindRanking(game,round,()=>{save();show();},()=>{
      const result=pairScore(round.order);
      round.score=result.points;round.solved=result.right===result.pairs;
      round.outcome=round.solved ? "Correct" : result.right ? "Partial credit" : "Incorrect";
      round.pairReport=`${result.right} of ${result.pairs} country pairs in the right order.`;
      round.submittedOrder=[...round.order];
      round.correctOrder=rankingIndices(puzzle);
      round.expanded=true;
      trackQuestionCompleted(puzzle, round);
      save();show("reveal");if(round.solved) celebrateCorrect();
    });
    if(form) form.onsubmit = event => {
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
