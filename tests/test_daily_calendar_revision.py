import copy,sys,unittest
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'scripts'))
import daily_calendar_revision as r
class DailyCalendarRevision(unittest.TestCase):
 def setUp(self):self.path='dist/nfl/schedule.json';self.before,self.after=r.expected(self.path)
 def test_exact_revision_preserves_past_records_payload_and_day_identity(self):
  r.validate(self.path,r.read_file(self.path));self.assertEqual(r.transform(self.path,self.before),self.after);self.assertEqual(r.historical(self.path,self.after),self.before)
  self.assertEqual([x for x in self.before['releases']if x['date']<'2026-12-16'],[x for x in self.after['releases']if x['date']<'2026-12-16'])
  original={x['id']:x for x in self.before['releases']}
  for row in self.after['releases']:
   for key in ['file','day','themeLabel']:self.assertEqual(row.get(key),original[row['id']].get(key))
 def test_all_five_calendars_pass_and_existing_dates_ids_are_preserved(self):
  for path in r.policy()['calendars']:
   before,after=r.expected(path);r.validate(path,r.read_file(path));self.assertEqual([x['date']for x in before['releases']],[x['date']for x in after['releases']]);self.assertEqual(sorted(x.get('edition',x.get('id'))for x in before['releases']),sorted(x.get('edition',x.get('id'))for x in after['releases']))
 def test_future_unapproved_swap_and_past_mutations_fail(self):
  for index in [0,20]:
   for key,value in [('file','other.json'),('date','2026-12-01'),('id','NFL-999')]:
    current=copy.deepcopy(self.after);current['releases'][index][key]=value
    with self.subTest(index=index,key=key),self.assertRaises(AssertionError):r.validate(self.path,current)
  current=copy.deepcopy(self.after);current['releases'][20],current['releases'][21]=current['releases'][21],current['releases'][20]
  with self.assertRaises(AssertionError):r.validate(self.path,current)
 def test_reverting_the_approved_order_is_rejected_by_release_gate(self):
  with self.assertRaises(AssertionError):r.validate(self.path,self.before)
 def test_receipt_cannot_move_past_dates_or_drop_edition_slots(self):
  for moves in [{'2026-12-15':'2026-12-16','2026-12-16':'2026-12-15'},{'2026-12-18':'2026-12-22'}]:
   policy=copy.deepcopy(r.policy());policy['calendars'][self.path]['moves']=moves
   with self.assertRaises(AssertionError):r.expected(self.path,lambda p:policy if p==r.PLAN else r.read_file(p))
 def test_archive_and_metadata_tampering_fail(self):
  policy=copy.deepcopy(r.policy());policy['calendars'][self.path]['before']['status']='draft'
  with self.assertRaises(AssertionError):r.expected(self.path,lambda p:policy if p==r.PLAN else r.read_file(p))
  current=copy.deepcopy(self.after);current['timeZone']='UTC'
  with self.assertRaises(AssertionError):r.validate(self.path,current)
 def test_later_append_remains_possible_without_reopening_frozen_prefix(self):
  current=copy.deepcopy(self.after);current['releases'].append({'id':'NFL-NEW','date':str(r.date.fromisoformat(current['releases'][-1]['date'])+r.timedelta(days=1)),'file':'new.json'});r.validate(self.path,current)
  current['releases'][-1]['date']='2099-01-01'
  with self.assertRaises(AssertionError):r.validate(self.path,current)
if __name__=='__main__':unittest.main()
