// A date and edition keep their identity. The corrected file replaces only
// that row, while historical validators still verify the original payload.
const assert = require('node:assert/strict');
const original = require('../content/nfl-complete-seasons/original.json');
const {entries} = require('../content/nfl-complete-seasons/changes.json');
const byDate = new Map(entries.map(entry => [entry.date, entry]));
function replace(row) {
  const entry = byDate.get(row.date);
  if (!entry) return row;
  assert.equal(row.id, entry.id);
  const {themeLabel, ...rest} = row;
  return {...rest, file:entry.file};
}
function previous(path, calendar) {
  if (path !== 'dist/nfl/schedule.json' || !calendar.releases.some(r=>r.file?.startsWith('complete-seasons/'))) return calendar;
  const remaining = new Map(original.map(row=>[row.date, row]));
  const releases = calendar.releases.map(row=>{
    const old = remaining.get(row.date);
    if (!old) return row;
    assert.deepEqual(row,replace(old),'Changed corrected NFL release on '+row.date);
    remaining.delete(row.date);
    return old;
  });
  assert.equal(remaining.size,0,'Missing corrected NFL date');
  return {...calendar,releases};
}
module.exports = {byDate, previous, replace};
