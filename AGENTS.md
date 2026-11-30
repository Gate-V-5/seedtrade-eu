# SEEDTRADE.EU repository instructions

## Accepted stage preservation

Stage 5 is **COMPLETE, DEPLOYED, OWNER ACCEPTED and FROZEN**, effective 2026-11-19.
Approved production/Git revision: `298d8d68aaed34d84a7cb575c1a46a1269f2871b`.
Acceptance evidence: `tmp/stage5-insights-v1/STAGE5_BASELINE.json` and
`tmp/stage5-insights-v1/release-lf-v2/EXECUTION_RECEIPT.json`.

Preserve all implemented and owner-approved Stage 5 functionality, content,
design and integrations without modification unless the owner explicitly
authorizes a change. The same rule applies to all previously owner-approved
stages. Keep existing workflows within their already authorized scope; acceptance
does not broaden that scope. Stage 6 is not authorized and must not begin without
an explicit owner instruction.

## KAINA - validate, update and publish

When a user message starts with KAINA, read docs/KAINA.md and execute the permanent
workflow. It accepts one-line and multiline messages. Save the full original
message as UTF-8 in tmp/kaina-input.txt, then run:

    py -X utf8 scripts/kaina.py --input tmp/kaina-input.txt --apply

This one command validates the request, records history, publishes requested price
data through the existing managed Hostinger process, and verifies the public card.
Do not manually edit code, prepare a separate deployment, or ask for routine
approval. This is repository instruction routing, not an application slash command.

- INITIAL CODE INSTALLATION: deployed and verified on 2026-11-18 at revision
  7304d3ee781efc8fa53a242153fdaafb86d5eecb. productionInstallation is INSTALLED;
  see tmp/kaina-unified-v1/activation/EXECUTION_RECEIPT.json. Routine valid KAINA
  price changes use the standing authorization without another approval request.
- Missing units, ambiguous names, invalid ranges or incompatible evidence must be
  rejected precisely, without publishing a partial batch or guessing values.
- Preserve history and independent evidence. Keep all price inputs in their real
  currency/unit; seed-count prices cannot be converted to mass without evidence.
- Never use --local-only for a routine live request. That flag is for explicitly
  local implementation/review tasks and isolated tests.
- The script performs focused checks and price-only deployment with close-first
  rollback. Do not add full-site audits or browser matrices for routine updates.
- Never report LIVE from local data, a preview, a successful push or a build alone.
  The script must verify the actual seedtrade.eu primary price and restore the
  original schedules before success.
- On success, respond in at most three lines using the script's public summary:
  KAINA UPDATED - crop; price/range and midpoint; LIVE - exact public URL.
- On failure, report the actual blocker and rollback status briefly. Do not ask
  for duplicate routine authorization or claim successful unpublished changes.
- Never publish unrelated pending prices/features or modify Member, Admin, MFA,
  legal records, accounts, permissions, company review or Marketplace flags.
- No marketing messages, new infrastructure or Stage5 work is authorized.
- Stage only explicit workflow files; preserve unrelated working-tree changes.

For other tasks, retain the user's current scope and production boundaries.

## Permanent delivery rule

Preserve previously verified working infrastructure and approved decisions. Do
not reopen completed Dropbox recovery, Hostinger hosting, MFA or other
established components without concrete new evidence of a failure, changed
requirement or material risk.

Before declaring a release blocker, identify the exact affected production
workflow, evidence of impact, and why existing controls are insufficient.
Distinguish technical failures from documentation gaps and current processing
from hypothetical future flows. Reuse existing provider terms and previously
verified evidence.

Resolve actual issues within the current work package, without repeated general
audits or speculative compliance requirements. Do not invent facts, override a
genuine legal obligation, weaken security, or falsely mark an unresolved
requirement as approved.

Prioritize the approved Marketplace V1 production release and preserve Stage
1–5, Brokerage Terms V3, historical data and rollback. This rule does not itself
expand deployment authorization or approve an unresolved requirement.

## Permanent dependency security maintenance

- Before production deployment, preserve lockfiles, use reproducible locked
  installation, validate the resolved inventory and run the existing security
  gate (`npm run build` invokes it). Compare production and full-tree findings
  with the known baseline; newly introduced high/critical production findings
  require remediation or explicit, documented owner acceptance and mitigation.
- Keep the daily VPS `seedtrade-security.timer` active. It checks repository,
  deployed website and running API dependencies, records scan errors separately,
  and sends deduplicated significant-finding/repeated-failure alerts only to the
  authorized operator. Investigate confirmed high/critical findings promptly.
- Select minimal compatible patched versions. Never use forced uncontrolled
  upgrades or unattended production dependency updates. Preserve lock integrity
  and run focused affected-workflow compatibility/security regression checks.
- Reuse verified backups and close-first rollback; verify the actual deployed
  runtime and perform a fresh security check after deployment. Preserve existing
  publishing schedules, SMTP, approved functionality and historical data.
- Distinguish advisory findings from reachable application exposure, and runtime
  from development/build dependencies. Never label a scanner error clean or
  claim zero vulnerabilities/Hostinger clearance without current scan evidence.
- Reopen completed components only on concrete evidence. Reuse existing tools
  and infrastructure without unnecessary costs or approval procedures. See
  `docs/DEPENDENCY_SECURITY_MAINTENANCE.md` for operation and recovery.
