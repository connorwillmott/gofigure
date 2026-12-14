"""Mutations prove that an editorial reorder never unlocks played data."""
import copy,importlib.util,sys,unittest
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1];sys.path.insert(0,str(ROOT/'scripts'))
import sports_calendar_revision as s
class SportsCalendarRevision(unittest.TestCase):
 def read_with(self,changes):
  # Exercise semantic guards independently of the frozen review-receipt guard.
  if s.POLICY in changes:
   lock=s.read_file('content/sports-recency/publication-lock.json');lock['originalPlanSHA256']=s.digest(changes[s.POLICY]);changes={**changes,'content/sports-recency/publication-lock.json':lock}
  return lambda path:copy.deepcopy(changes[path])if path in changes else s.read_file(path)
 def test_unsanctioned_policy_edit_fails_its_frozen_receipt(self):
  p=s.read_file(s.POLICY);p['sports']['mlb']['futureIds'].reverse()
  read=lambda path:p if path==s.POLICY else s.read_file(path)
  with self.assertRaisesRegex(AssertionError,'Established sports audience revision changed'):s.expected_revision('mlb',read)
 def test_both_exact_current_calendars_pass(self):
  for sport in ['nfl','mlb']:self.assertEqual(s.validate_current(sport,s.read_file(f'dist/{sport}/schedule.json')),s.expected_revision(sport))
 def test_cutoff_cannot_be_moved_to_rewrite_past_games(self):
  p=s.read_file(s.POLICY);p['effectiveFrom']='2026-12-01'
  with self.assertRaisesRegex(AssertionError,'cutoff'):s.expected_revision('mlb',self.read_with({s.POLICY:p}))
 def test_original_approval_archive_cannot_be_redefined(self):
  a=s.read_file(s.ARCHIVE);a['mlb']['releases'][0]['id']='MLB-009'
  with self.assertRaisesRegex(AssertionError,'Archived'):s.expected_revision('mlb',self.read_with({s.ARCHIVE:a}))
 def test_a_played_edition_cannot_be_reused_as_new_future_content(self):
  p=s.read_file(s.POLICY);p['sports']['mlb']['futureIds'][0]='MLB-001'
  with self.assertRaisesRegex(AssertionError,'Already played'):s.expected_revision('mlb',self.read_with({s.POLICY:p}))
 def test_unreviewed_future_identity_is_rejected(self):
  p=s.read_file(s.POLICY);p['sports']['mlb']['futureIds'][0]='MLB-999'
  with self.assertRaisesRegex(AssertionError,'unreviewed'):s.expected_revision('mlb',self.read_with({s.POLICY:p}))
 def test_missing_exception_recognition_is_rejected(self):
  p=s.read_file(s.POLICY);p['sports']['mlb']['exceptions']['MLB-033']['familiarBoardAnswers']=['Albert Pujols']
  with self.assertRaisesRegex(AssertionError,'recognition'):s.expected_revision('mlb',self.read_with({s.POLICY:p}))
 def test_false_familiar_answers_are_rejected(self):
  p=s.read_file(s.POLICY);p['sports']['mlb']['exceptions']['MLB-033']['familiarBoardAnswers'][0]='Babe Ruth'
  with self.assertRaisesRegex(AssertionError,'outside board'):s.expected_revision('mlb',self.read_with({s.POLICY:p}))
 def test_historical_exceptions_cannot_be_clustered(self):
  p=s.read_file(s.POLICY);q=p['sports']['nfl']['futureIds'];q.remove('NFL-050');q.insert(q.index('NFL-017')+1,'NFL-050')
  with self.assertRaisesRegex(AssertionError,'too close'):s.expected_revision('nfl',self.read_with({s.POLICY:p}))
 def test_current_calendar_past_identity_or_date_mutations_fail(self):
  for field,value in [('id','MLB-999'),('date','2026-12-05'),('file','day-2.json')]:
   c=s.expected_revision('mlb');c['releases'][0][field]=value
   with self.subTest(field=field),self.assertRaisesRegex(AssertionError,'lineup changed'):s.validate_current('mlb',c)
 def test_unapproved_append_gap_and_old_season_fail(self):
  last=s.date.fromisoformat(s.expected_revision('mlb')['releases'][-1]['date'])
  for day in [str(last+s.timedelta(days=1)),str(last+s.timedelta(days=2))]:
   c=s.expected_revision('mlb');record=copy.deepcopy(s.legacy_calendar('mlb')['releases'][17]);record['date']=day;c['releases'].append(record)
   with self.subTest(day=day),self.assertRaises(AssertionError):s.validate_current('mlb',c)
 def test_original_immutable_payload_hash_check_still_catches_changes(self):
  from audit_prepared_120_publication import Store,validate_protected,encoded
  store=Store(ROOT);path='dist/mlb/day-1.json';p=store.read(path);p['questions'][0]['rows'][0][2]='999'
  with self.assertRaisesRegex(AssertionError,'Protected payloads changed'):validate_protected(Store(ROOT,{path:encoded(p)}))
if __name__=='__main__':unittest.main()
