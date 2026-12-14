function displayCountryName(name) {
  const key=String(name || "").normalize("NFKD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
  if(key==="west bank and gaza" || key==="palestine") return "Palestine";
  if(key==="viet nam" || key==="vietnam") return "Vietnam";
  return name;
}
// Reference the published, dated observations and their matching editorial clues.
const schedules = [
  ['1.1','1.2','1.3','1.4','3.3'],
  ['2.1','2.2','2.3','2.4','2.5'],
  ['3.1','3.2','P.2','3.4','6.3'],
  ['4.1','4.2','4.3','4.4','4.5'],
  ['5.1','5.2','5.3','5.4','5.5'],
  ['6.1','6.2','P.4','6.4','1.5'],
  ['7.1','7.2','P.3','7.4','7.3']
];
// A separate, source-backed ranked metric for each edition's odd-one-out round.
// Each reference has a full country list so the outsider has a real rank and value.
const oddOutSchedules = {
  'RF-001':'2.1',
  'RF-002':'1.4',
  'RF-003':'3.3',
  'RF-004':'3.4',
  'RF-005':'1.1',
  'RF-006':'4.5',
  'RF-007':'2.5',
  'playtest':'6.1'
};
const alternatives = {
  '1.1':['Urban population','Mobile cellular subscriptions','Annual CO₂ emissions'],
  '1.2':['Agricultural land area','Exports of goods and services','Forest area'],
  '1.3':['Income per worker','Median age','Share of people aged 65 or older'],
  '1.4':['Exports of goods and services','Mobile cellular subscriptions','Total population'],
  '2.1':['Agricultural land area','Renewable internal freshwater resources','Urban population'],
  '2.2':['Forest area','Urban population','Exports of goods and services'],
  '2.3':['Income per worker','Median age','Life expectancy at birth'],
  '2.4':['Rice production','Mobile cellular subscriptions','Exports of goods and services'],
  '3.1':['Exports of goods and services','Government expenditure','Electricity consumption'],
  '3.2':['Total population','Gross domestic product','Rice production'],
  'P.2':['Men’s World Cup final appearances','Olympic gold medals','Number of countries sharing a land border'],
  '3.4':['International tourist arrivals','Total population','Mobile cellular subscriptions'],
  '4.1':['Urban population density','GDP per capita','Internet use per 100 people'],
  '4.2':['Wheat production','Urban population','Mobile cellular subscriptions'],
  '4.3':['Annual birth rate','Child mortality rate','Share of people aged 65 or older'],
  '4.4':['Imports of goods and services','Gross domestic product','Electricity consumption'],
  '5.1':['Total population','Mobile cellular subscriptions','Annual CO₂ emissions'],
  '5.2':['Agricultural land area','Total population','Gross domestic product'],
  '5.3':['Median age','Life expectancy at birth','GDP per capita'],
  '5.4':['Container port traffic','Total population','Rice production'],
  '6.1':['Total population','Agricultural land area','Gross domestic product'],
  '6.2':['Renewable internal freshwater resources','Total population','Gross domestic product'],
  'P.4':['Daily cups of tea per person','Mobile cellular subscriptions','Urban population'],
  '6.4':['Exports of goods and services','GDP per capita','Mobile cellular subscriptions'],
  '7.1':['Total population','Mobile cellular subscriptions','Gross domestic product'],
  '7.2':['Total population','Mobile cellular subscriptions','Exports of goods and services'],
  'P.3':['Number of official languages','Number of overseas territories','Number of neighboring capitals within 500 km'],
  '7.4':['Total fertility rate','Child mortality rate','Share of people aged 65 or older'],
  'P.1':['Urban population','Mobile cellular subscriptions','Annual CO₂ emissions'],
  'P.5':['Two-star Michelin restaurants','Michelin-rated hotels','Restaurants with one Michelin star']
};
// Keep units visible beside the numbers so players can make informed guesses.
// Agricultural output stays in metric tons: familiar across crops, without
// giving away an answer through a crop-specific unit such as bushels.
const displayUnits = {
  'Total population': {suffix:' people'},
  'Coffee bean production': {suffix:' metric tons'},
  'Life expectancy at birth': {suffix:' years'},
  'Container port traffic': {suffix:' TEU'},
  'Personal remittances received': {prefix:'US$'},
  'Land area': {suffix:' km²'},
  'Cocoa bean production': {suffix:' metric tons'},
  'GDP per capita': {prefix:'US$',suffix:'/person'},
  'Farmed fish and seafood production': {suffix:' metric tons'},
  'Resident patent applications': {suffix:' applications'},
  'Gross domestic product': {prefix:'US$'},
  'Banana production': {suffix:' metric tons'},
  'Forest area': {suffix:' km²'},
  'Air passengers carried by registered airlines': {suffix:' passengers'},
  'Cereal yield per hectare': {suffix:' kg/ha'},
  'Population density': {suffix:' people/km²'},
  'Rice production': {suffix:' metric tons'},
  'Total fertility rate': {suffix:' births/woman', hideInQuestion:true},
  'Exports of goods and services': {prefix:'US$'},
  'Renewable internal freshwater resources': {suffix:' billion m³'},
  'Urban population': {suffix:' people'},
  'Wheat production': {suffix:' metric tons'},
  'Share of people aged 65 or older': {suffix:'%'},
  'Wild fish and seafood catch': {suffix:' metric tons'},
  'Total reserves including gold': {prefix:'US$'},
  'Maize production': {suffix:' metric tons'},
  'Agricultural land area': {suffix:' km²'},
  'Mobile cellular subscriptions': {suffix:' subscriptions'},
  'High-technology exports': {prefix:'US$'},
  'Old-age dependency ratio': {suffix:'% of working-age population'},
  'Potato production': {suffix:' metric tons'},
  'Sugarcane production': {suffix:' metric tons'},
  'Departures by registered airlines': {suffix:' departures'},
  'Annual births per thousand people': {suffix:' births/1,000 people'},
  'Irrigated share of agricultural land': {suffix:'%'},
  'Men’s FIFA World Cup titles': {suffix:' titles'},
  'Number of countries sharing a land border': {suffix:' countries'},
  'Daily cups of coffee per person': {suffix:' cups/person/day'},
  'Number of three-star Michelin restaurants': {suffix:' restaurants'}
};
const countryRegions = {
  'India':'IN','China':'CN','United States':'US','Indonesia':'ID','Pakistan':'PK',
  'Nigeria':'NG','Brazil':'BR','Bangladesh':'BD','Russia':'RU','Mexico':'MX',
  'Vietnam':'VN','Colombia':'CO','Ethiopia':'ET','Uganda':'UG','Peru':'PE',
  'Honduras':'HN','Central African Republic':'CF','Monaco':'MC','San Marino':'SM',
  'Liechtenstein':'LI','Andorra':'AD','Japan':'JP','Singapore':'SG','South Korea':'KR',
  'Malaysia':'MY','United Arab Emirates':'AE','Spain':'ES','Philippines':'PH',
  'France':'FR','Canada':'CA','Australia':'AU','Argentina':'AR','Kazakhstan':'KZ',
  'Algeria':'DZ','Ivory Coast':'CI','Ghana':'GH','Ecuador':'EC','Cameroon':'CM',
  'Dominican Republic':'DO','Luxembourg':'LU','Norway':'NO','Ireland':'IE',
  'Germany':'DE','United Kingdom':'GB','Türkiye':'TR','Italy':'IT','Angola':'AO',
  'Guatemala':'GT','Tanzania':'TZ','DR Congo':'CD','Oman':'OM',
  'St. Vincent and the Grenadines':'VC','Kuwait':'KW','Qatar':'QA','Bahrain':'BH',
  'Maldives':'MV','Malta':'MT','Thailand':'TH','Myanmar':'MM','Cambodia':'KH',
  'Somalia, Fed. Rep.':'SO','Chad':'TD','Niger':'NE','Ukraine':'UA','Portugal':'PT',
  'Finland':'FI','Switzerland':'CH','South Africa':'ZA','Egypt':'EG'
};
function countryFlag(country) {
  const code = countryRegions[country];
  return code ? String.fromCodePoint(...[...code].map(letter => 127397 + letter.charCodeAt(0))) : '';
}
function formatFigure(puzzle, value, revealed = false, includeUnit = true) {
  const raw = String(value);
  const match = /^(\d+)(\.\d+)?([KMBT]?)$/.exec(raw);
  let consistentValue = raw;
  if (match && !match[2]) {
    const suffix = match[3];
    const hasDecimals = puzzle.rows.some(row => new RegExp(`^\\d+\\.\\d+${suffix}$`).test(String(row[2])));
    if (hasDecimals) consistentValue = `${match[1]}.0${suffix}`;
  }
  const unit = puzzle.unitFormat || displayUnits[puzzle.answer];
  const hideUnit = unit?.hideInQuestion && !revealed;
  return `${includeUnit ? unit?.prefix ?? '' : ''}${consistentValue}${includeUnit && !hideUnit ? unit?.suffix ?? '' : ''}`;
}
function curate(ref, index, banks, legacy) {
  const [day, slot] = ref.split('.');
  const id = day === 'P' ? 'playtest' : 'RF-' + day.padStart(3,'0');
  const source = (day === 'P' ? legacy : banks[id])[Number(slot)-1];
  const rows = source.rows.map(([flag, country, ...figure]) => [countryFlag(country) || flag, country, ...figure]);
  const year = day === 'P' ? [2023,2022,2026,2025,'2025–26'][Number(slot)-1] : 2022;
  return {...source, rows, year, type:['choice','choice','free','free','ranking'][index],
    level:['Easy','Moderate','Easy','Medium','Expert'][index],
    options:[source.answer,...(alternatives[ref] || [])]};
}
function shuffled(items) {
  const copy = [...items];
  for(let i=copy.length-1;i>0;i--) {
    const j=Math.floor(Math.random()*(i+1));
    [copy[i],copy[j]]=[copy[j],copy[i]];
  }
  return copy;
}
function rankingIndices(puzzle) {
  if (puzzle.order) return puzzle.order;
  const distinct = puzzle.rows.map((row,i)=>i).filter((i,_,all)=>!all.slice(0,i).some(j=>puzzle.rows[j][2]===puzzle.rows[i][2]));
  return [distinct[0],distinct[1],distinct[Math.floor(distinct.length/2)],distinct.at(-1)].filter((v,i,a)=>a.indexOf(v)===i);
}
function startRound(puzzle) {
  const round = {guesses:[],score:null,options:shuffled(puzzle.options)};
  if(puzzle.type==='country-board') round.hits=[];
  if(puzzle.type==='odd-one-out') {
    const exactChoices=!!puzzle.oddRule || !!puzzle.comparisonPrompt;
    const omitted=exactChoices ? -1 : Math.floor(Math.random()*5);
    const count=exactChoices ? puzzle.rows.length : 5;
    round.options=shuffled([...Array.from({length:count},(_,index)=>index).filter(index=>index!==omitted),'odd-out']);
  }
  if(puzzle.type==='ranking') {
    const correct=rankingIndices(puzzle);
    round.order=shuffled(correct);
    if(round.order.every((v,i)=>v===correct[i])) round.order.push(round.order.shift());
  }
  return round;
}
function rankingScore(order, correctOrder) {
  const ranks=new Map(correctOrder.map((row,index)=>[row,index]));
  let right=0;
  for(let i=0;i<order.length;i++) {
    for(let j=i+1;j<order.length;j++) {
      if(ranks.get(order[i])<ranks.get(order[j])) right++;
    }
  }
  const pairs=correctOrder.length*(correctOrder.length-1)/2;
  return {points:pairs ? Math.round(4*right/pairs) : 0,right,pairs};
}
function choiceView(round) {
  return '<div class="choices">'+round.options.map((o,i)=>`<button type="button" data-choice="${i}"${round.choiceAttempts?.includes(o) ? ' disabled class="is-eliminated"' : ''}>${o}</button>`).join('')+'</div>';
}
function teamMarks(teams) {
  if (!teams?.length) return "";
  return `<span class="team-marks">${teams.map(({name, logo}) =>
    `<img src="${logo}" alt="${name}" title="${name}" width="24" height="24" referrerpolicy="no-referrer">`
  ).join("")}</span>`;
}
function footballBoardUsesTeamHints(edition, theme) {
  // Edition IDs stay fixed when the release queue moves. Most boards should
  // test the stat, rather than identify a team's starter from its logo.
  const specialistBoards = {
    'NFL-007': 'Field-goal leaders',
    'NFL-017': 'Hall of Fame class',
    'NFL-018': 'Historical Super Bowl MVPs',
    'NFL-027': 'Interception leaders',
    'NFL-031': 'Kick-return leaders'
  };
  return theme.startsWith('Draft Night') || Object.hasOwn(specialistBoards, edition);
}
function entryMark(puzzle, name, flag) {
  return teamMarks(puzzle.teamsByPlayer?.[name]) ||
    (flag ? `<span class="flag" aria-hidden="true">${flag}</span> ` : "");
}
function rankingView(puzzle, round, questionNote = puzzle.questionNote) {
  const rows = round.order.map((rowIndex, position) => {
    const [flag, name] = puzzle.rows[rowIndex];
    const country = displayCountryName(name);
    return `<li class="sort-row" data-pos="${position}" data-item="${rowIndex}">
      <span class="drag-handle" aria-hidden="true">⠿</span>
      <span class="rank">${position + 1}</span>
      <span class="country">${entryMark(puzzle, name, flag)}${country}</span>
      <button type="button" aria-label="Move ${country} up" data-step="-1" ${position === 0 ? "disabled" : ""}>↑</button>
      <button type="button" aria-label="Move ${country} down" data-step="1" ${position === round.order.length - 1 ? "disabled" : ""}>↓</button>
    </li>`;
  }).join("");
  return `<section class="question-context">
    <h3>${puzzle.rankingTitle || puzzle.answer}</h3>
    ${puzzle.contextPeriod ? `<p class="message question-period">${puzzle.contextPeriod} ${String(puzzle.contextPeriod).includes("–") ? "average" : "data"}</p>` : ""}
    ${questionNote ? `<p class="message context-note">${questionNote}</p>` : ""}
    <p class="message" id="ranking-help">Drag the handles or use the arrows.</p></section>
    <ol class="board sort-list" aria-describedby="ranking-help">${rows}</ol>
    <div class="controls"><button type="button" class="primary" id="commit">Submit ranking</button>
      <button type="button" class="text-button" id="give-up">Give up</button></div>`;
}
function bindRanking(container,round,refresh,submit) {
  const list=container.querySelector('.sort-list');
  const rows=()=>[...list.querySelectorAll('[data-item]')];
  const reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let drag=null,scrollFrame=0;
  const snapshot=()=>new Map(rows().map(row=>[row.dataset.item,row.getBoundingClientRect().top]));
  function animatePositions(before,exclude) {
    const current=[...container.querySelectorAll('.sort-row')];
    for(const row of current)row.getAnimations().forEach(animation=>animation.cancel());
    if(reduced)return;
    for(const row of current){
      if(row===exclude||!before.has(row.dataset.item))continue;
      const distance=before.get(row.dataset.item)-row.getBoundingClientRect().top;
      if(Math.abs(distance)>.5)row.animate([{transform:`translateY(${distance}px)`},{transform:'translateY(0)'}],{duration:260,easing:'cubic-bezier(.2,.85,.25,1.08)'});
    }
  }
  function move(from,to) {
    if(drag||!Number.isInteger(from)||from<0||to<0||from>=round.order.length||to>=round.order.length)return;
    const before=snapshot();round.order.splice(to,0,round.order.splice(from,1)[0]);refresh();animatePositions(before);
    container.querySelector(`[data-pos="${to}"] button:not(:disabled)`)?.focus({preventScroll:true});
  }
  function layoutTop(row) {
    const rect=row.getBoundingClientRect(),transform=getComputedStyle(row).transform;
    return rect.top-(transform==='none'?0:new DOMMatrixReadOnly(transform).m42);
  }
  function updateDrag() {
    if(!drag?.active||!list.isConnected)return;
    const others=rows().filter(row=>row!==drag.row);
    const next=others.find(row=>drag.y<layoutTop(row)+row.getBoundingClientRect().height/2)||null;
    if(drag.row.nextElementSibling!==next){
      const before=snapshot();list.insertBefore(drag.row,next);animatePositions(before,drag.row);
      rows().forEach((row,index)=>{row.dataset.pos=index;row.querySelector('.rank').textContent=index+1;for(const button of row.querySelectorAll('[data-step]'))button.disabled=index+Number(button.dataset.step)<0||index+Number(button.dataset.step)>=round.order.length;});
    }
    const top=layoutTop(drag.row);drag.dy=drag.y-drag.offset-top;drag.row.style.transform=`translate3d(0,${drag.dy}px,0)`;
  }
  function autoScroll() {
    if(!drag?.active||!list.isConnected)return;
    const top=window.visualViewport?.offsetTop||0,bottom=top+(window.visualViewport?.height||innerHeight);
    const distance=drag.y<top+48?-Math.min(8,(top+48-drag.y)/4):drag.y>bottom-48?Math.min(8,(drag.y-bottom+48)/4):0;
    if(distance){window.scrollBy(0,distance);updateDrag();}
    scrollFrame=requestAnimationFrame(autoScroll);
  }
  list.addEventListener('pointerdown',event=>{
    const handle=event.target.closest('.drag-handle');if(drag||!handle||(event.pointerType==='mouse'&&event.button!==0))return;
    const row=handle.closest('[data-item]');event.preventDefault();list.setPointerCapture(event.pointerId);
    drag={pointerId:event.pointerId,row,startY:event.clientY,y:event.clientY,offset:event.clientY-row.getBoundingClientRect().top,dy:0,active:false};
  });
  list.addEventListener('pointermove',event=>{
    if(!drag||drag.pointerId!==event.pointerId)return;drag.y=event.clientY;
    if(!drag.active&&Math.abs(drag.y-drag.startY)<5)return;
    if(!drag.active){drag.active=true;drag.row.getAnimations().forEach(animation=>animation.cancel());drag.row.classList.add('is-dragging');scrollFrame=requestAnimationFrame(autoScroll);}
    updateDrag();
  });
  function finish(event,commit) {
    if(!drag||drag.pointerId!==event.pointerId)return;
    const current=drag,before=snapshot();drag=null;cancelAnimationFrame(scrollFrame);
    if(list.hasPointerCapture(event.pointerId))list.releasePointerCapture(event.pointerId);
    if(current.active){current.row.classList.remove('is-dragging');current.row.style.transform='';if(commit)round.order=rows().map(row=>Number(row.dataset.item));refresh();animatePositions(before);}
  }
  list.addEventListener('pointerup',event=>finish(event,true));list.addEventListener('pointercancel',event=>finish(event,false));list.addEventListener('lostpointercapture',event=>{if(event.target===list)finish(event,false);});
  for(const row of rows()){const pos=Number(row.dataset.pos);for(const button of row.querySelectorAll('[data-step]'))button.onclick=()=>move(pos,pos+Number(button.dataset.step));}
  container.querySelector('#commit').onclick=()=>{if(!drag)submit();};
}

// The server uses these exact scoring helpers when accepting a finished game.
if(typeof module==='object'&&module.exports)module.exports={rankingIndices,rankingScore};
