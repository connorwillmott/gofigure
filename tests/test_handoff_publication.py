import copy,sys,unittest
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'scripts'))
import handoff_publication as h
class AppendGuard(unittest.TestCase):
 def setUp(self):
  self.original=h.plan
  self.base={'status':'approved','releases':[{'date':'2026-12-18','edition':'OLD'}]}
  self.record={'game':'history','release':{'date':'2026-12-19','edition':'NEW'}}
  self.fixture={'baselineCalendars':{'history':self.base},'editions':[self.record]}
  h.plan=lambda:self.fixture
 def tearDown(self):h.plan=self.original
 def test_append_and_idempotence(self):
  result=h.extend_calendar('history',copy.deepcopy(self.base));self.assertEqual(len(result['releases']),2);self.assertEqual(h.extend_calendar('history',result),result);self.assertEqual(len(self.base['releases']),1)
 def test_reject_past_reassignment(self):
  current=copy.deepcopy(self.base);current['releases'][0]['edition']='OTHER'
  with self.assertRaisesRegex(AssertionError,'established date'):h.extend_calendar('history',current)
 def test_reject_gap(self):
  self.record['release']['date']='2026-12-20'
  with self.assertRaisesRegex(AssertionError,'date gap'):h.extend_calendar('history',self.base)
 def test_reject_changed_metadata(self):
  current=copy.deepcopy(self.base);current['status']='draft'
  with self.assertRaisesRegex(AssertionError,'metadata'):h.extend_calendar('history',current)
if __name__=='__main__':unittest.main()
