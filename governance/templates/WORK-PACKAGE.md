---
id: WP-0X
title: "<title>"
week: <1-6>
owner_group: <G1..G8>
owner_agent: <agent name>
support: <other agents>
spec_refs: "<§x.y (lines), ...>"
status: planned   # planned | in-progress | in-review | done | blocked
depends_on: []
audit_report:
---

# WP-0X - <title>

## Goal

One or two sentences, tied to the week's goal in §14.3.

## Scope (in)

- 

## Out of scope

- 

## Spec references (read these ranges)

| Section | Lines | Why |
|---|---|---|

## Acceptance criteria

Each criterion must be checkable by the spec-auditor with evidence (test name, command output, demo).

- [ ] 

## Definition of done (§13.9, applicable items)

- [ ] Unit tests for new logic; rejected transitions tested
- [ ] Contract test + recorded fixture for each new inbound payload type
- [ ] Money/stock paths have an integration test (PGlite; real Postgres variant skips cleanly when unreachable)
- [ ] Idempotency key identified for every write touching money, stock or outbound messages
- [ ] Amounts in `_kobo` integers; phones through the identity normaliser
- [ ] Messages via `notify.send()`; copy in `/copy` passes length tests
- [ ] Behind a per-shop feature flag where it is new behaviour
- [ ] No secrets, PINs, full account numbers or unmasked phones in logs
- [ ] Module boundaries respected (index.ts only; owner writes its tables)
- [ ] spec-auditor report in `governance/reports/AUDIT-WP-0X.md` = CONFORMS / CONFORMS-WITH-NOTES

## Gate ideas raised

| Idea | Status |
|---|---|

## Log

- YYYY-MM-DD - created
