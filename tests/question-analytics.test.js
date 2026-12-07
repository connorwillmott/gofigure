const test = require('node:test');
const assert = require('node:assert/strict');
const analytics = require('../dist/question-analytics.js');

const puzzle = {type:'choice',answer:'Internet use',questionNote:'2024 data',options:['Internet use','Urban residents','Electricity use','School enrollment'],rows:[['🇦🇺','Australia',98.0],['🇳🇵','Nepal',55.1]]};
const props = (changes = {}) => analytics.attemptProperties({puzzle,round:{options:puzzle.options},questionNumber:1,kind:'choice',attemptNumber:1,correct:false,optionIndex:0,...changes});

test('content identity ignores object key and choice display order but tracks factual and editorial changes', () => {
  const version = analytics.contentVersion(puzzle);
  assert.equal(version,analytics.contentVersion({rows:puzzle.rows,options:[...puzzle.options].reverse(),questionNote:puzzle.questionNote,answer:puzzle.answer,type:puzzle.type}));
  for (const changed of [
    {...puzzle,answer:'People using the internet'},
    {...puzzle,questionNote:'2023 data'},
    {...puzzle,options:[...puzzle.options.slice(0,3),'Access to clean water']},
    {...puzzle,rows:[['🇦🇺','Australia',97.0],puzzle.rows[1]]},
    {...puzzle,rows:[['🇦🇺','Australia (AUS)',98.0],puzzle.rows[1]]}
  ]) assert.notEqual(version,analytics.contentVersion(changed));
  assert.deepEqual(analytics.questionIdentity(puzzle,1),{question_id:'round-1',content_version:version});
  assert.equal(analytics.questionIdentity({...puzzle,id:'internet-2024'},1).question_id,'internet-2024');
});

test('choice identity survives shuffled display order and repeated attempts retain distinct attempt numbers', () => {
  const first = props();
  const second = props({round:{options:[...puzzle.options].reverse()},optionIndex:3,attemptNumber:2,correct:true,remainingPoints:1});
  assert.equal(first.option_id,second.option_id);
  assert.notEqual(first.option_id,props({optionIndex:1}).option_id);
  assert.equal(first.result,'incorrect');
  assert.equal(second.result,'correct');
  assert.equal(second.attempt_number,2);
  assert.equal(second.points_remaining,1);
});

test('odd-one-out tracks the curated entry independently of its display slot', () => {
  const odd = {...puzzle,type:'odd-one-out',oddOut:{country:'Japan'},rows:[['','Australia',1],['','Nepal',2]]};
  const a = props({puzzle:odd,round:{options:[0,'odd-out',1]},optionIndex:1});
  const b = props({puzzle:odd,round:{options:['odd-out',1,0]},optionIndex:0});
  assert.equal(a.option_id,b.option_id);
  assert.notEqual(a.option_id,props({puzzle:odd,round:{options:[0,'odd-out',1]},optionIndex:0}).option_id);
});

test('board attempts allow only aggregate fields and never transmit submitted text', () => {
  const output = props({kind:'board',round:{guesses:['private typed answer'],selectedAnswer:'private selection'},guess:'private typed answer',selectedPlayer:'private selection',attemptNumber:5,remainingPoints:0});
  assert.deepEqual(Object.keys(output).sort(),['attempt_kind','attempt_number','content_version','points_remaining','question_id','result']);
  assert.equal(output.points_remaining,0);
  assert.doesNotMatch(JSON.stringify(output),/private|selected|guess|Internet use/);
});

test('invalid attempts do not become analytics events; invalid option positions produce no identity', () => {
  for (const changed of [{kind:'free-text'},{attemptNumber:0},{attemptNumber:1.5},{correct:'yes'}]) assert.equal(props(changed),null);
  for (const optionIndex of [-1,99,undefined]) assert.equal(props({optionIndex}).option_id,undefined);
  assert.equal(props({remainingPoints:Infinity}).points_remaining,undefined);
  assert.equal(props({remainingPoints:-1}).points_remaining,undefined);
});
