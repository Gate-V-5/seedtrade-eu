// Public build identity only; no findings, credentials or private configuration.
import {mkdirSync,writeFileSync,readFileSync} from 'node:fs';
import {validateLock} from './dependency_security.mjs';
// A shallow managed checkout treats its tip as the dependency history root.
// Bind explicitly to the reviewed dependency source instead of Git depth.
const source=JSON.parse(readFileSync('config/dependency-security-source.json'));
const lockSha256=validateLock('.').lockSha256;
if(source.lockSha256!==lockSha256)throw Error('DEPENDENCY_SOURCE_REVIEW_REQUIRED');
const revision=source.revision;
if(!/^[a-f0-9]{40}$/.test(revision))throw Error('EXACT_RELEASE_REVISION_REQUIRED');
mkdirSync('dist/data',{recursive:true});
writeFileSync('dist/data/dependency-security-release.json',JSON.stringify({format:'seedtrade-dependency-release-v1',revision,lockSha256})+'\n');
