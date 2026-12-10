"""Daily read-only repository/deployment audits. Runs on the existing VPS scheduler."""
from pathlib import Path
import argparse,datetime,hashlib,json,os,re,subprocess,tempfile,urllib.request

REPO='Gate-V-5/seedtrade-eu'
NODE='/opt/seedtrade-staging/runtime/node-v22.23.4/bin/node'
NPM='/opt/seedtrade-staging/runtime/node-v22.23.4/lib/node_modules/npm/bin/npm-cli.js'
HERE=Path(__file__).resolve().parent
RANK={'info':0,'low':1,'moderate':2,'high':3,'critical':4}
def fetch(url):
 req=urllib.request.Request(url,headers={'User-Agent':'SeedTrade-Security-Maintenance','Cache-Control':'no-cache','Accept':'application/json'})
 with urllib.request.urlopen(req,timeout=30) as response:return response.read(8*1024*1024)
def website_identity():
 req=urllib.request.Request('https://seedtrade.eu/data/dependency-security-release.json',headers={'User-Agent':'SeedTrade-Security-Maintenance','Cache-Control':'no-cache'})
 with urllib.request.urlopen(req,timeout=30) as response:
  identity=json.loads(response.read(4096))
  if response.headers.get('X-SeedTrade-Dependency-Release')!=identity.get('lockSha256'):raise ValueError('WEBSITE_PROCESS_LOCK_MISMATCH')
  return identity
def digest(raw):return hashlib.sha256(raw.replace(b'\r\n',b'\n')).hexdigest()

def repository_head():
 # Public Git refs have an independent transport from the quota-limited API.
 # Never consult credentials or infer a head from stale deployment evidence.
 q=subprocess.run(['git','-c','credential.helper=','ls-remote','--exit-code','--refs',f'https://github.com/{REPO}.git','refs/heads/main'],env={**os.environ,'GIT_TERMINAL_PROMPT':'0'},capture_output=True,text=True,timeout=30)
 lines=q.stdout.strip().splitlines()
 if q.returncode or len(lines)!=1 or not re.fullmatch(r'[0-9a-f]{40}\s+refs/heads/main',lines[0]):raise RuntimeError('PUBLIC_REPOSITORY_HEAD_UNAVAILABLE')
 return lines[0].split()[0]
def write(path,value):
 temp=path.with_suffix('.tmp');temp.write_text(json.dumps(value,indent=2)+'\n',encoding='utf8');temp.chmod(0o600);temp.replace(path)
def alert_key(context,f):return '|'.join([context,f['package'],f['advisory'],f['severity'],','.join(f['versions'])])
def grouped_findings(reports):
 groups={}
 for context,report in reports.items():
  for f in report['full']['findings']:
   key=(f['package'],f['advisory'],f['severity']);g=groups.setdefault(key,{**f,'versions':[],'environments':[],'sources':[]})
   g['versions']=sorted(set(g['versions']+f['versions']));g['environments']=sorted(set(g['environments']+[context]));g['sources']=sorted(set(g['sources']+f.get('sources',['npm'])))
 return list(groups.values())
def transition(previous,reports,errors):
 failures=previous.get('failures',0)+1 if errors else 0
 seen=previous.get('alerts',{});active={alert_key('advisory',f):f for f in grouped_findings(reports) if RANK.get(f['severity'],0)>=3}
 # Migrate matching legacy environment-specific claims without resending mail.
 migrated={}
 for key,f in active.items():
  claims=[v for k,v in seen.items() if k.split('|')[1:]==key.split('|')[1:]]
  if key in seen:claims.append(seen[key])
  if claims:
   claim=next((v for v in claims if v.get('delivery') in ['PENDING','UNKNOWN_REQUIRES_REVIEW']),claims[0]);migrated[key]={**claim,'environments':f['environments']}
 keep=dict(seen) if errors else {}
 keep.update(migrated);alerts=[(key,f) for key,f in active.items() if key not in migrated]
 if failures>=3:
  key='monitor|repeated-failure'
  if key not in seen:alerts.append((key,{'failure':True}))
  else:keep[key]=seen[key]
 return {'failures':failures,'alerts':keep},alerts

def scan(root,inventory=False):
 env={**os.environ,'SEEDTRADE_NPM_CLI':NPM,'SEEDTRADE_ADVISORY_CACHE':'/var/lib/seedtrade-security/advisory-cache','PATH':str(Path(NODE).parent)+':'+os.environ.get('PATH','')}
 q=subprocess.run([NODE,str(HERE/'dependency_security.mjs'),'runtime' if inventory else 'scan',str(root)],env=env,capture_output=True,text=True,timeout=210)
 if q.returncode:raise RuntimeError('DEPENDENCY_SCAN_FAILED:'+q.stderr.strip()[-1000:])
 report=json.loads(q.stdout)
 if report.get('status')!='SCANNED':raise RuntimeError('SCAN_NOT_SUCCESSFUL')
 return report
def source_scan(revision,expected_hash=None):
 if not isinstance(revision,str) or len(revision)!=40 or any(c not in '0123456789abcdef' for c in revision):raise ValueError('INVALID_SOURCE_REVISION')
 with tempfile.TemporaryDirectory(prefix='seedtrade-security-') as name:
  root=Path(name)
  for file in ['package.json','package-lock.json']:(root/file).write_bytes(fetch(f'https://raw.githubusercontent.com/{REPO}/{revision}/{file}'))
  if expected_hash and digest((root/'package-lock.json').read_bytes())!=expected_hash:raise ValueError('DEPLOYED_LOCK_IDENTITY_MISMATCH')
  report=scan(root);report['revision']=revision;return report
def run(state_dir):
 import fcntl
 state_dir.mkdir(parents=True,exist_ok=True);state_dir.chmod(0o700)
 with (state_dir/'monitor.lock').open('a') as lock:
  fcntl.flock(lock,fcntl.LOCK_EX|fcntl.LOCK_NB)
  previous=json.loads((state_dir/'state.json').read_text()) if (state_dir/'state.json').exists() else {}
  reports={};errors=[]
  for context in ['repository','website','api','news-worker']:
   try:
    if context=='repository':
     head=repository_head();report=source_scan(head)
    elif context=='website':
     identity=website_identity()
     if identity.get('format')!='seedtrade-dependency-release-v1':raise ValueError('DEPLOYED_IDENTITY_INVALID')
     report=source_scan(identity['revision'],identity['lockSha256'])
    elif context=='api':
     root=Path('/opt/seedtrade-production/current/api').resolve(strict=True);report=scan(root,inventory=True);report['release']=root.parent.name
     q=subprocess.run(['systemctl','show','seedtrade-production.service','-p','MainPID','--value'],capture_output=True,text=True,check=True,timeout=10)
     if (Path('/proc')/q.stdout.strip()/'cwd').resolve(strict=True)!=root:raise ValueError('ACTIVE_API_RELEASE_MISMATCH')
    else:
     q=subprocess.run(['systemctl','show','seedtrade-news.service','-p','WorkingDirectory','--value'],capture_output=True,text=True,check=True,timeout=10)
     root=Path(q.stdout.strip()).resolve(strict=True)
     if not root.is_relative_to('/opt/seedtrade-news/releases'):raise ValueError('NEWS_SOURCE_IDENTITY_INVALID')
     report=scan(root);report['release']=root.parent.name
    reports[context]=report
   except Exception as error:errors.append({'context':context,'errorType':type(error).__name__,'error':str(error)[:1200]})
  state,alerts=transition(previous,reports,errors)
  now=datetime.datetime.now(datetime.timezone.utc).isoformat()
  result={'format':'seedtrade-security-monitor-v1','checkedUTC':now,'status':'SCANNER_ERROR' if errors else 'SCANNED','reports':reports,'errors':errors,'consecutiveFailures':state['failures'],'operator':'info@seedtrade.eu','productionDependenciesModified':False,'advisorySources':['npm','github-authoritative'],'findings':grouped_findings(reports),'countsComplete':not errors}
  state.update(checkedUTC=now)
  if alerts:
   lines=['SEEDTRADE.EU security maintenance',now]
   for key,f in alerts:
    if f.get('failure'):lines.append('Monitoring failed at least three consecutive runs. Inspect the private maintenance report and restore advisory/deployment checks; no clean result is claimed.')
    else:lines.append(f"{', '.join(f['environments'])}: {f['package']} {', '.join(f['versions'])}; {f['advisory']}; {f['severity']}; patched: {f['patched'] or 'not reported'}. Select the smallest patched release and run affected-workflow tests before deploying.")
    # Claim durably before SMTP: ambiguous delivery is never blindly repeated.
    state['alerts'][key]={'claimedUTC':now,'delivery':'PENDING','environments':f.get('environments',[])}
   write(state_dir/'state.json',state)
   env={**os.environ}
   # Use the existing running application's effective values. EnvironmentFile
   # quoting belongs to systemd; splitting its source text would corrupt secrets.
   pid=subprocess.check_output(['systemctl','show','seedtrade-production.service','-p','MainPID','--value'],text=True,timeout=10).strip()
   effective=dict(item.split('=',1) for item in (Path('/proc')/pid/'environ').read_bytes().decode().split('\0') if '=' in item)
   for key in ['SMTP_HOST','SMTP_PORT','SMTP_USER','SMTP_PASS','SMTP_FROM']:
    if key in effective:env[key]=effective[key]
   try:
    q=subprocess.run([NODE,str(HERE/'security_notify.mjs')],input=json.dumps({'text':'\n'.join(lines)}),env=env,capture_output=True,text=True,timeout=30)
    accepted=q.returncode==0 and q.stdout.strip()=='OPERATOR_ALERT_ACCEPTED'
   except Exception:accepted=False
   for key,_ in alerts:state['alerts'][key]['delivery']='ACCEPTED' if accepted else 'UNKNOWN_REQUIRES_REVIEW'
   result['notification']='ACCEPTED' if accepted else 'UNKNOWN_REQUIRES_REVIEW'
  else:result['notification']='NO_NEW_ALERT'
  write(state_dir/'state.json',state);write(state_dir/'latest.json',result)
  history=state_dir/'history';history.mkdir(exist_ok=True);write(history/(now.replace(':','-')+'.json'),result)
  for old in sorted(history.glob('*.json'))[:-90]:old.unlink()
  print(json.dumps({'status':result['status'],'checkedUTC':now,'contexts':list(reports),'errors':errors,'notification':result['notification']}))
  return 1 if errors else 0
if __name__=='__main__':
 parser=argparse.ArgumentParser();parser.add_argument('--state-dir',type=Path,default=Path('/var/lib/seedtrade-security'));args=parser.parse_args()
 raise SystemExit(run(args.state_dir))
