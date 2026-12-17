---
id: {{id}}
title: "{{title}}"
origin_role: {{origin_role}}
work_package: {{work_package}}
type: {{type}}
spec_refs: "{{spec_refs}}"
status: submitted
verdict:
outcome:
date: {{date}}
reviewed_by:
---

# {{id}} - {{title}}

<!-- type is one of: gap | conflict | improvement | verify-answer | scope | risk
     status flows: submitted -> in-review -> reviewed (verdict set) ; parked for NEEDS-VERIFY
     verdict is one of: ALIGNED | AMENDMENT | VERIFY-ANSWER | NEEDS-VERIFY | REJECTED | DUPLICATE (set by spec-keeper only) -->

## Problem

What is missing, contradictory, risky or better? Quote the spec with section and line numbers
(e.g. "§13.9 line 5582: ...integration test against real Postgres, including the concurrent case").

## Proposal

What exactly should change or be done. One idea per file.

## Impact on spec

- Sections/lines that would change:
- Founder decision (§0.2) touched? yes/no
- Naming contract (§0.9 / §7.2) touched? yes/no
- Money, message budget (§5.3) or security (§10) touched? yes/no
- Stage (§4 / §14.3):

## Evidence

Sources for any external fact (first-party, dated). Required for verify-answer.

## What I did meanwhile

The most spec-conforming choice taken while this waits, and where the `// GATE: {{id}}` comment is.

## Recommendation

Proposer's suggested verdict and next step. (The spec-keeper decides.)
