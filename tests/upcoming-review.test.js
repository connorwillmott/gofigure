const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const root = path.resolve(__dirname, '..');
const read = file => JSON.parse(fs.readFileSync(path.join(root, file), 'utf8'));
const report = read('content/upcoming-review/release-audit.json');

test('released dates and their saved question payloads remain unchanged', () => {
  const country = read('dist/content/manifest.json');
  const countryEntries = new Map([...country.editions, ...country.themeEditions].map(e => [e.id, e]));
  const calendars = {country: country.releaseSchedule, nfl: read('dist/nfl/schedule.json').releases, pop: read('dist/pop/schedule.json').releases};
  for (const game of report.pastGameFilesProtected) {
    const slot = calendars[game.game].find(r => r.date === game.date);
    assert.equal(slot.edition || slot.id, game.edition, `${game.game} ${game.date} changed edition`);
    const actualPath = game.game === 'country' ? 'dist/content/' + countryEntries.get(slot.edition).file : `dist/${game.game}/${slot.file}`;
    assert.equal(actualPath, game.path);
    const hash = crypto.createHash('sha256').update(fs.readFileSync(path.join(root, game.path))).digest('hex');
    assert.equal(hash, game.sha256, `${game.game} ${game.date} changed after players played it`);
  }
});

test('upcoming question data does not duplicate another published or scheduled day', () => {
  const normalized = x => String(x).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const legacy = {'total population':'SP.POP.TOTL',population:'SP.POP.TOTL','land area':'AG.LND.TOTL.K2','forest area':'AG.LND.FRST.K2','container port traffic':'IS.SHP.GOOD.TU','resident patent applications':'IP.PAT.RESD'};
  const m = read('dist/content/manifest.json'), entries = new Map([...m.editions,...m.themeEditions].map(e => [e.id,e]));
  const queues = {country: m.releaseSchedule.map(r => ({...r,file:'dist/content/'+entries.get(r.edition).file})), nfl: read('dist/nfl/schedule.json').releases.map(r => ({...r,file:'dist/nfl/'+r.file})), pop: read('dist/pop/schedule.json').releases.map(r => ({...r,file:'dist/pop/'+r.file}))};
  for (const [kind, queue] of Object.entries(queues)) {
    const seen = new Map();
    for (const slot of queue.filter(r => r.date <= '2026-12-25').sort((a,b) => a.date.localeCompare(b.date))) {
      const g = read(slot.file), q = g.questions;
      const questions = kind === 'country' ? [q[0],q[1],g.countryGames.oddOneOut,q[4],q[3]] : q;
      questions.forEach((q, index) => {
        let rows = q.rows || [];
        rows = index === 4 ? rows.slice(0,q.boardLimit || 7) : index < 2 ? rows.slice(0,5) : rows;
        const figures = rows.map(r => [normalized(r[1]),normalized(r[2])]);
        if (index === 2) figures.push([normalized(q.oddOut.country),normalized(q.oddOut.value)]);
        figures.sort((a,b) => JSON.stringify(a).localeCompare(JSON.stringify(b)));
        const metric = q.indicatorCode || legacy[normalized(q.answer)] || normalized(q.answer);
        const key = JSON.stringify([metric,String(q.year),normalized(q.sourceScope || 'world'),figures.length ? figures : [normalized(q.prompt || ''),normalized(q.answer)]]);
        const previous = seen.get(key);
        if (previous && previous.date !== slot.date && slot.date > report.reviewDate) assert.fail(`${kind} ${slot.date} Q${index+1} repeats ${previous.date} Q${previous.round}`);
        seen.set(key,{date:slot.date,round:index+1});
      });
    }
  }
});

test('every published and upcoming daily can create all five rounds before play starts', () => {
  const vm = require('node:vm');
  const context = vm.createContext({window:{GoFigureText:require('../dist/text.js')}});
  vm.runInContext(fs.readFileSync(path.join(root,'dist/formats.js'),'utf8')+'\nglobalThis.createRound=startRound;',context);
  const m = read('dist/content/manifest.json'), entries = new Map([...m.editions,...m.themeEditions].map(e => [e.id,e]));
  const fixtures = m.releaseSchedule.map(r => ({kind:'country',file:'dist/content/'+entries.get(r.edition).file}));
  for (const kind of ['nfl','pop']) for (const r of read(`dist/${kind}/schedule.json`).releases) fixtures.push({kind,file:`dist/${kind}/`+r.file});
  for (const fixture of fixtures) {
    const g=read(fixture.file),q=g.questions;
    const puzzles=fixture.kind==='country' ? [q[0],q[1],{...g.countryGames.oddOneOut,type:'odd-one-out'},q[4],{...q[3],type:'country-board'}] : q;
    assert.equal(puzzles.length,5);
    assert.doesNotThrow(()=>puzzles.map(q=>context.createRound(q)),fixture.file);
  }
});
