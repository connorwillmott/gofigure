import copy,sys,unittest
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1];sys.path.insert(0,str(ROOT/'scripts'))
import nature_board_corrections as n
from audit_prepared_120_publication import Store
class NatureCorrections(unittest.TestCase):
 def test_current_outputs_and_archival_adapter_pass(self):
  s=Store(ROOT);self.assertEqual(n.calendar_for_original_audit(s,'dist/nature/schedule.json',s.read('dist/nature/schedule.json'))['releases'][:5],s.read('content/new-games-launch/nature/schedule.json')['releases'])
 def test_past_date_filename_score_identity_cannot_change(self):
  for field,value in [('date','2026-12-13'),('edition','NAT-916'),('file','games/nat-916.json')]:
   s=Store(ROOT);c=s.read('dist/nature/schedule.json');c['releases'][0][field]=value
   with self.subTest(field=field),self.assertRaisesRegex(AssertionError,'lineup changed'):n.calendar_for_original_audit(s,'dist/nature/schedule.json',c)
 def test_future_file_must_be_the_reviewed_revision(self):
  s=Store(ROOT);c=s.read('dist/nature/schedule.json');c['releases'][1]['file']='games/nat-912.json'
  with self.assertRaisesRegex(AssertionError,'lineup changed'):n.calendar_for_original_audit(s,'dist/nature/schedule.json',c)
 def test_old_payload_changes_fail(self):
  m=n.read_file(n.MANIFEST);p=m['revisions'][0]['oldFile'];raw=n.bytes_file(p)+b' '
  with self.assertRaisesRegex(AssertionError,'Old Nature payload changed'):n.validate(raw=lambda path:raw if path==p else n.bytes_file(path))
 def test_new_source_changes_fail(self):
  m=n.read_file(n.MANIFEST);p=m['revisions'][0]['source']
  with self.assertRaisesRegex(AssertionError,'source review changed'):n.validate(raw=lambda path:b'{}' if path==p else n.bytes_file(path))
 def test_only_future_correction_can_be_admitted(self):
  m=n.read_file(n.MANIFEST);m['revisions'][0]['date']='2026-12-14'
  with self.assertRaisesRegex(AssertionError,'future Fruit Bowl'):n.validate(read=lambda path:m if path==n.MANIFEST else n.read_file(path))
 def test_new_day_cannot_leave_a_gap(self):
  m=n.read_file(n.MANIFEST);m['additions'][0]['date']='2026-12-20'
  with self.assertRaisesRegex(AssertionError,'not consecutive'):n.validate(read=lambda path:m if path==n.MANIFEST else n.read_file(path))
 def test_changed_new_public_payload_fails(self):
  path='dist/nature/games/nat-916.json';s=Store(ROOT,{path:n.bytes_file(path)+b' '})
  with self.assertRaisesRegex(AssertionError,'published correction differs'):n.calendar_for_original_audit(s,'dist/nature/schedule.json',s.read('dist/nature/schedule.json'))
if __name__=='__main__':unittest.main()
