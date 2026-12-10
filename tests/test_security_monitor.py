import importlib.util,pathlib,unittest
from unittest.mock import patch
from types import SimpleNamespace
spec=importlib.util.spec_from_file_location('security_monitor',pathlib.Path(__file__).resolve().parents[1]/'scripts/security_monitor.py');monitor=importlib.util.module_from_spec(spec);spec.loader.exec_module(monitor)
class SecurityMonitorTests(unittest.TestCase):
 def test_public_git_head_is_exact_and_never_uses_an_api_or_stale_fallback(self):
  result=SimpleNamespace(returncode=0,stdout='a'*40+'\trefs/heads/main\n')
  with patch.object(monitor.subprocess,'run',return_value=result)as run:
   self.assertEqual(monitor.repository_head(),'a'*40);self.assertIn('credential.helper=',run.call_args.args[0]);self.assertEqual(run.call_args.kwargs['env']['GIT_TERMINAL_PROMPT'],'0')
  for result in [SimpleNamespace(returncode=1,stdout=''),SimpleNamespace(returncode=0,stdout='invalid\trefs/heads/main'),SimpleNamespace(returncode=0,stdout='a'*40+'\trefs/heads/other')]:
   with patch.object(monitor.subprocess,'run',return_value=result):self.assertRaisesRegex(RuntimeError,'HEAD_UNAVAILABLE',monitor.repository_head)
 def test_sources_and_environments_share_one_claim_with_environment_details(self):
  f={'package':'ws','advisory':'GHSA-fixture','versions':['8.23.0'],'severity':'high','sources':['npm','github-authoritative'],'patched':'8.23.2'}
  reports={k:{'full':{'findings':[f]}}for k in ['repository','website','news-worker']}
  state,alerts=monitor.transition({},reports,[]);self.assertEqual(len(alerts),1);key,finding=alerts[0];self.assertEqual(finding['environments'],['news-worker','repository','website'])
  state['alerts'][key]={'delivery':'ACCEPTED','environments':finding['environments']}
  self.assertEqual(monitor.transition(state,reports,[])[1],[])
 def test_legacy_ambiguous_operator_claim_migrates_without_resend(self):
  f={'package':'ws','advisory':'GHSA-fixture','versions':['8.23.0'],'severity':'high'}
  old={'alerts':{'website|ws|GHSA-fixture|high|8.23.0':{'delivery':'UNKNOWN_REQUIRES_REVIEW'}}}
  state,alerts=monitor.transition(old,{'website':{'full':{'findings':[f]}}},[]);self.assertEqual(alerts,[]);self.assertEqual(len(state['alerts']),1);self.assertEqual(next(iter(state['alerts'].values()))['delivery'],'UNKNOWN_REQUIRES_REVIEW')
 def test_moderate_remains_reported_without_operator_alert(self):
  f={'package':'fixture','advisory':'GHSA-moderate','versions':['1.0.0'],'severity':'moderate'}
  reports={'repository':{'full':{'findings':[f]}}};self.assertEqual(monitor.transition({},reports,[])[1],[]);self.assertEqual(monitor.grouped_findings(reports)[0]['environments'],['repository'])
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
