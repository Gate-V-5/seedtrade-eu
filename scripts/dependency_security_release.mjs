// Public build identity only; no findings, credentials or private configuration.
import {mkdirSync,writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {validateLock} from './dependency_security.mjs';
// Stable through price/editorial releases: existing exact-runtime verification
// must not see an unrelated marker change on every publishing commit.
const revision=execFileSync('git',['log','-1','--format=%H','--','package.json','package-lock.json'],{encoding:'utf8'}).trim();
if(!/^[a-f0-9]{40}$/.test(revision))throw Error('EXACT_RELEASE_REVISION_REQUIRED');
mkdirSync('dist/data',{recursive:true});
writeFileSync('dist/data/dependency-security-release.json',JSON.stringify({format:'seedtrade-dependency-release-v1',revision,lockSha256:validateLock('.').lockSha256})+'\n');
