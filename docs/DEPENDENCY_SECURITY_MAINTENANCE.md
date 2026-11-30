# Dependency security maintenance

The existing npm/Hostinger source-build workflow remains in use. `npm run build`
runs `scripts/dependency_security.mjs gate` first: validate manifest/lock agreement,
SHA-512 lock integrity and installed inventory, then query npm for full and
production audits. New high/critical production advisories fail the build against
`config/dependency-security-baseline.json`. Unchanged findings, development-only
findings and moderate/low findings remain visible without an automatic block.
Owner acceptance of a new high/critical production finding requires a concrete
documented reason and mitigation before updating the baseline. Never suppress an
advisory to make the report look clean.

An advisory-service outage is an error, not a clean scan. An identical lock may
use a recorded successful clean production scan for at most 72 hours; changed
locks and older evidence require a successful scan. A successful release should
refresh the baseline with `node scripts/dependency_security.mjs scan .
config/dependency-security-baseline.json` after review. No script upgrades packages.

The existing VPS systemd scheduler runs `seedtrade-security.timer` daily at
09:40 Europe/Vilnius (persistent missed-run catch-up). Its oneshot service scans:

- Current repository main manifest and lockfile, pinned to its retrieved commit.
- Website dependency source pinned by the deployed public build identity and
  normalized lock hash at `/data/dependency-security-release.json`.
- Actual current API manifest/lockfile, checking that its active process uses
  that release directory.
- The dependency lock of the existing news worker's configured source directory.

The API's existing sealed artifact omits a type-only `@types/node` peer and
retains an unused `iconv-lite` 0.6.3. Its loaded mysql2 resolves nested iconv-lite
0.7.3. Those packaging warnings are recorded; the monitor additionally submits
every installed package/version, including nested and unused packages, to npm's
documented bulk advisory endpoint. A failed installed-inventory advisory request
is an error. The existing API code, packages, service and configuration are preserved.

The website marker contains only a public repository commit and lock digest.
Its HTTP response must carry the same digest from the responding Node process;
startup verifies its resolved Nodemailer version against the lock. Installed
versions must also be checked at each release. The marker uses the last dependency-file commit, so unchanged price and
editorial updates preserve existing deterministic runtime verification. Daily
website source scanning supplements the existing Hostinger installed-package
scanner; it does not claim a refreshed Hostinger result or OS process-list access.
Private editorial handoff builds omit `.git`; their release marker uses the
reviewed dependency-source commit/hash in `config/dependency-security-source.json`.
Update that binding when dependency files change; it cannot authorize different locks.

Reports are private under `/var/lib/seedtrade-security/latest.json`; timestamped
history retains the last 90 executions. Severity, package, installed versions,
advisory identifiers and available patch information are recorded for full and
production scopes. Errors and consecutive failed runs remain distinct. The job
never installs packages, runs downloaded application code or changes dependencies,
application records, private settings, flags or editorial schedules.

New high/critical findings (including development dependencies), severity
escalations and three consecutive monitoring failures notify only
`info@seedtrade.eu` through existing production SMTP authentication/TLS. Durable
claims deduplicate identical findings and ambiguous delivery outcomes; inspect
`state.json` for `UNKNOWN_REQUIRES_REVIEW` before retrying an operator alert.
Resolved/reintroduced findings can alert again. Moderate/low findings remain in
the private report. Tests use isolated fixtures; no fabricated production alert
or customer test mail is needed.

Operator commands: `systemctl list-timers seedtrade-security.timer`,
`systemctl start seedtrade-security.service`,
`journalctl -u seedtrade-security.service`, and inspect the private JSON report.
The service has a 20 minute timeout and an exclusive job lock. It reuses the
existing Node/npm distribution and production Nodemailer without extra services
or paid monitoring. SMTP secrets remain in the existing environment file and
process environment; never print them or copy them into reports.

Controlled updates use minimal patched versions, a locked clean install, focused
email/build/rendering/security checks and the existing verified encrypted backup
and close-first rollback. Keep the prior managed release and source tree. Verify
the running versions and scan again after deployment. Preserve API configuration,
database history and original publishing schedules. To remove this monitoring
addition during rollback, disable only `seedtrade-security.timer`, restore its
saved units/current link if previously installed, and retain private reports.
Do not alter the news or COMEXT schedules.
