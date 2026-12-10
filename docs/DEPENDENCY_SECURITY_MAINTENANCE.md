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

An advisory-service outage is an error, not a clean scan. Every build requires
both npm and supplementary authoritative advisory checks to succeed. The earlier
72-hour outage fallback is removed; failed required checks stop the build.
A successful release should
refresh the baseline with `node scripts/dependency_security.mjs scan .
config/dependency-security-baseline.json` after review. No script upgrades packages.

The existing VPS systemd scheduler runs `seedtrade-security.timer` daily at
09:40 Europe/Vilnius (persistent missed-run catch-up). Its oneshot service scans:

- Current repository main manifest and lockfile, pinned to its retrieved commit.
- Website dependency source pinned by the deployed public build identity and
  normalized lock hash at `/data/dependency-security-release.json`.
- Actual current API manifest/lockfile, checking that its active process uses
  that release directory.

The website marker contains only a public repository commit and lock digest.
Its HTTP response must carry the same digest from the responding Node process;
startup verifies its resolved Nodemailer version against the lock. Installed
versions must also be checked at each release. The marker uses the last dependency-file commit, so unchanged price and
editorial updates preserve existing deterministic runtime verification. Daily
website source scanning supplements the existing Hostinger installed-package
scanner; it does not claim a refreshed Hostinger result or OS process-list access.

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

## Supplementary authoritative advisories (2026-12-10)

Every scan now combines npm with published GitHub maintainer Security Advisories.
Package/version repository metadata comes from the public npm registry. Direct,
transitive and platform-specific resolved lock entries are checked; runtime scans
also include installed nested and orphan packages. npm's bundled semver engine
evaluates ranges, including maintainer comma-separated release branches. Versions
outside supported parseable ranges are never silently marked clean.

Repository main is identified by its exact public Git reference with credential
helpers disabled, independently of the GitHub REST API quota. An unavailable or
ambiguous reference fails the repository scan without a stale fallback.
GitHub API pagination is exhausted. If the unauthenticated API rate limit is
reached, the same maintainer's public HTML advisory list and detail pages are
checked with exhaustive pagination and mandatory identity/range/severity fields.
Unknown HTML, unconfirmed empty lists, invalid responses and failed required
requests fail the scan. Packages without a GitHub repository use the public
GitHub global npm advisory endpoint; inaccessible required coverage is an error.
No credentials, paid services or additional platform are introduced.

Successful public responses may be shared for at most one hour. Reports include
the oldest source timestamp, package coverage and any verified HTML fallback.
Errors are never cached as clean data; expired evidence cannot rescue a failed
refresh. The existing job uses its private state directory for this cache and
retains the original 20-minute service budget and daily schedule.

Findings merge by package and GHSA across sources. The report retains individual
environments and a grouped summary; a single durable operator claim covers the
same finding across environments. Compatible legacy claims migrate without
resending, including ambiguous delivery claims. Existing moderate/low reporting,
high/critical alerts, escalation, resolution/reintroduction and three consecutive
failure policy remain. A partial failed run explicitly sets countsComplete=false
and SCANNER_ERROR and cannot be described as zero vulnerabilities.

The production scheduler checks the existing repository, website identity, API
process inventory and configured News source. The operator's Windows workspace
uses the same combined checker during maintenance; no new workstation scheduler
or remote access is installed. Future News handoff sources carry both checker
modules, the pinned lock, dependency source binding and reviewed baseline.
