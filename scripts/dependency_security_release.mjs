// Public build identity only; no findings, credentials or private configuration.
import {mkdirSync,writeFileSync,existsSync,readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {validateLock} from './dependency_security.mjs';
// Stable through price/editorial releases: existing exact-runtime verification
// must not see an unrelated marker change on every publishing commit.
const lockSha256=validateLock('.').lockSha256;
let revision;
if(existsSync('.git'))revision=execFileSync('git',['log','-1','--format=%H','--','package.json','package-lock.json'],{encoding:'utf8'}).trim();
else{
 // Existing private editorial handoff builds intentionally omit .git.
 const source=JSON.parse(readFileSync('config/dependency-security-source.json'));
 if(source.lockSha256!==lockSha256)throw Error('NON_GIT_DEPENDENCY_SOURCE_REVIEW_REQUIRED');
 revision=source.revision;
}
if(!/^[a-f0-9]{40}$/.test(revision))throw Error('EXACT_RELEASE_REVISION_REQUIRED');
mkdirSync('dist/data',{recursive:true});
writeFileSync('dist/data/dependency-security-release.json',JSON.stringify({format:'seedtrade-dependency-release-v1',revision,lockSha256})+'\n');
