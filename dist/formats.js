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
const alternatives = {
  '1.1':['Urban population','Working-age population','Mobile phone subscriptions'],
  '1.2':['Tea leaf production','Cocoa bean production','Sugarcane production'],
  '1.3':['Median age','Healthy life expectancy','Life expectancy at age 65'],
  '1.4':['Air freight traffic','Merchant fleet capacity','Maritime cargo tonnage'],
  '2.1':['Total forest area','Agricultural land area','Freshwater surface area'],
  '2.2':['Coffee bean production','Cashew nut production','Natural rubber production'],
  '2.3':['Income per worker','Household income per person','Output per hour worked'],
  '2.4':['Wild fish catch','Seafood exports','Marine fishing fleet capacity'],
  '3.1':['Total household spending','Annual exports','Industrial output'],
  '3.2':['Mango production','Pineapple production','Orange production'],
  'P.2':['Men’s World Cup runner-up finishes','Men’s Olympic football titles','Men’s World Cup hostings'],
  '3.4':['International tourist arrivals','Rail passengers carried','Domestic air passengers'],
  '4.1':['Urban population density','Road density','Housing density'],
  '4.2':['Wheat production','Maize production','Soybean production'],
  '4.3':['Average household size','Average children per household','Annual population growth'],
  '4.4':['Imports of goods and services','Exports of manufactured goods','Exports of commercial services'],
  '5.1':['Rural population','Working-age population','Number of internet users'],
  '5.2':['Barley production','Maize production','Rice production'],
  '5.3':['Share of retired workers','Median population age','Share of people aged 75 or older'],
  '5.4':['Farmed seafood output','Seafood exports','Inland fish catch'],
  '6.1':['Soybean production','Wheat production','Rice production'],
  '6.2':['Arable land area','Forest area','Permanent pasture area'],
  'P.4':['Daily cups of tea per person','Daily servings of milk per person','Daily soft drinks per person'],
  '6.4':['Motor vehicle exports','Industrial machinery exports','Consumer electronics exports'],
  '7.1':['Cassava production','Sweet potato production','Sugar beet production'],
  '7.2':['Sugar beet production','Maize production','Coffee bean production'],
  'P.3':['Number of official languages','Number of overseas territories','Number of neighboring capitals within 500 km'],
  '7.4':['Annual deaths per thousand people','Annual migrants per thousand people','Annual marriages per thousand people'],
  'P.1':['Urban population','Total workforce','Mobile phone subscriptions'],
  'P.5':['Two-star Michelin restaurants','Michelin-rated hotels','Restaurants with one Michelin star']
};
function curate(ref, index, banks, legacy) {
  const [day, slot] = ref.split('.');
  const id = day === 'P' ? 'playtest' : 'RF-' + day.padStart(3,'0');
  const source = (day === 'P' ? legacy : banks[id])[Number(slot)-1];
  const year = day === 'P' ? [2023,2022,2026,2025,'2025–26'][Number(slot)-1] : 2022;
  return {...source, year, type:['choice','choice','free','free','ranking'][index],
    level:['Easy','Moderate','Challenging','Hard','Expert'][index],
    clues:hints[id][Number(slot)-1], options:[source.answer,...(alternatives[ref] || [])]};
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
  const distinct = puzzle.rows.map((row,i)=>i).filter((i,_,all)=>!all.slice(0,i).some(j=>puzzle.rows[j][2]===puzzle.rows[i][2]));
  return [distinct[0],distinct[1],distinct[Math.floor(distinct.length/2)],distinct.at(-1)].filter((v,i,a)=>a.indexOf(v)===i);
}
function startRound(puzzle) {
  const round = {guesses:[],score:null,options:shuffled(puzzle.options)};
  if(puzzle.type==='ranking') {
    const correct=rankingIndices(puzzle);
    round.order=shuffled(correct);
    if(round.order.every((v,i)=>v===correct[i])) round.order.push(round.order.shift());
  }
  return round;
}
function pairScore(order) {
  let right=0, pairs=0;
  for(let i=0;i<order.length;i++) for(let j=i+1;j<order.length;j++) {
    pairs++; if(order[i]<order[j]) right++;
  }
  return {points:Math.round(5*right/pairs),right,pairs};
}
function choiceView(round) {
  return '<div class="choices">'+round.options.map((o,i)=>`<button type="button" data-choice="${i}">${o}</button>`).join('')+'</div>';
}
function rankingView(puzzle,round) {
  return '<p>Arrange highest to lowest.</p><ol class="board sort-list">'+round.order.map((v,i)=>`<li class="sort-row" draggable="true" data-pos="${i}"><span>${i+1}. <strong>${puzzle.rows[v][1]}</strong></span><button aria-label="Move ${puzzle.rows[v][1]} up" data-step="-1" ${i===0?'disabled':''}>↑</button><button aria-label="Move ${puzzle.rows[v][1]} down" data-step="1" ${i===round.order.length-1?'disabled':''}>↓</button></li>`).join('')+'</ol><button class="primary" id="commit">Submit ranking</button>';
}
function bindRanking(container,round,refresh,submit) {
  function move(from,to) {
    if(!Number.isInteger(from)||from<0||to<0||from>=round.order.length||to>=round.order.length)return;
    round.order.splice(to,0,round.order.splice(from,1)[0]); refresh();
    container.querySelector(`[data-pos="${to}"] button:not(:disabled)`)?.focus();
  }
  for(const row of container.querySelectorAll('[data-pos]')) {
    const pos=Number(row.dataset.pos);
    row.ondragstart=e=>e.dataTransfer.setData('text/plain',String(pos));
    row.ondragover=e=>e.preventDefault();
    row.ondrop=e=>{e.preventDefault();const raw=e.dataTransfer.getData('text/plain');if(/^\d+$/.test(raw))move(Number(raw),pos);};
    for(const button of row.querySelectorAll('[data-step]')) button.onclick=()=>move(pos,pos+Number(button.dataset.step));
  }
  container.querySelector('#commit').onclick=submit;
}
