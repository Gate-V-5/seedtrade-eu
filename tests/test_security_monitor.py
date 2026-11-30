import importlib.util,pathlib,unittest
spec=importlib.util.spec_from_file_location('security_monitor',pathlib.Path(__file__).resolve().parents[1]/'scripts/security_monitor.py');monitor=importlib.util.module_from_spec(spec);spec.loader.exec_module(monitor)
class SecurityMonitorTests(unittest.TestCase):
 def test_alert_dedup_escalation_resolution_and_reintroduction(self):
  finding={'package':'fixture','advisory':'GHSA-fixture-only','versions':['1.0.0'],'severity':'high'}
  reports={'repository':{'full':{'findings':[finding]}}}
  state,alerts=monitor.transition({},reports,[]);self.assertEqual(len(alerts),1)
  state['alerts'][alerts[0][0]]={'delivery':'ACCEPTED'}
  unchanged,alerts=monitor.transition(state,reports,[]);self.assertEqual(alerts,[])
  escalated={'repository':{'full':{'findings':[{**finding,'severity':'critical'}]}}}
  self.assertEqual(len(monitor.transition(unchanged,escalated,[])[1]),1)
  clean,_=monitor.transition(state,{'repository':{'full':{'findings':[]}}},[])
  self.assertEqual(len(monitor.transition(clean,reports,[])[1]),1)
 def test_repeated_failures_alert_once_and_never_equal_clean(self):
  state={}
  for count in [1,2,3]:
   state,alerts=monitor.transition(state,{},[{'context':'website','errorType':'TimeoutError'}]);self.assertEqual(state['failures'],count);self.assertEqual(len(alerts),int(count==3))
  state['alerts'][alerts[0][0]]={'delivery':'ACCEPTED'}
  state,alerts=monitor.transition(state,{},[{}]);self.assertEqual(alerts,[])
  state,alerts=monitor.transition(state,{},[]);self.assertEqual(state['failures'],0);self.assertNotIn('monitor|repeated-failure',state['alerts'])
 def test_scanner_outage_preserves_existing_alert_claims(self):
  key='website|fixture|GHSA-fixture-only|high|1.0.0';state={'alerts':{key:{'delivery':'UNKNOWN_REQUIRES_REVIEW'}}}
  state,alerts=monitor.transition(state,{},[{'context':'website'}]);self.assertIn(key,state['alerts']);self.assertEqual(alerts,[])
if __name__=='__main__':unittest.main()
