---
id: AMD-D-40
decision_id: D-40
from_idea: IDEA-WP-04-1
title: "VERIFY-ANSWER: Nigerian mobile prefixes come from libphonenumber metadata"
status: awaiting-lead-engineer
approver: lead-engineer
version_bump: minor
drafted_by: spec-keeper
date: 2026-12-17
approved_on:
applied_in_version:
---

# D-40. VERIFY-ANSWER: Nigerian mobile prefixes come from libphonenumber metadata

**Context.** §7.8 l.2551: "> ⚠️ Verify: the NG mobile prefix ranges against the current NCC numbering plan. Newer ranges such as 0702x, 0704x and 0912x exist; the regex above admits 70x/71x/80x/81x/90x/91x. **Decision:** from Stage 1 the production implementation delegates validation to `libphonenumber-js` ...".

**Decision (answer).** The prefix authority is the libphonenumber-js metadata (`libphonenumber-js/max`, default region NG, accepted types MOBILE or FIXED_LINE_OR_MOBILE). Non-NG numbers are accepted only when written with `+` or `00`. Confirmed fact, checked 2026-12-17 against libphonenumber-js 1.13.19 (bundled Google libphonenumber `PhoneNumberMetadata.xml`, NG territory) by direct probes: 0701x, 0702x, 0704x, 0713x, 080x, 081x, 0901x, 0912x, 0916x → MOBILE; `+234 201 234 567` → invalid; `0800 123 4567` → TOLL_FREE (rejected); `+233 24 123 4567` → MOBILE (GH). The dependency bot keeps the metadata current (§11.8). Residual, narrower marker: cross-check the library's NG ranges against the NCC National Numbering Plan before Stage 2 (owner catalog-orders-engineer).

**Consequences.** No code change (already built; 56 tests incl. the eight §7.8 cases). The hand regex in §7.8 stays as documentation of required behaviour.

**Status.** Proposed. Supersedes: none.

## Exact KATALOG.md edits (applied only after approval)

| Section | Lines | Current text (short) | New text |
|---|---|---|---|
| §7.8 | 2551 | `> ⚠️ Verify: the NG mobile prefix ranges against the current NCC numbering plan...` | "**Answered 2026-12-17 (D-40):** prefix authority = libphonenumber-js metadata (`/max`, region NG, MOBILE or FIXED_LINE_OR_MOBILE); v1.13.19 accepts 0701x, 0702x, 0704x, 0713x, 080x, 081x, 0901x, 0912x, 0916x and rejects landlines and 0800; non-NG numbers only with `+`/`00`. Source: libphonenumber-js 1.13.19 metadata, probed 2026-12-17. > ⚠️ Verify (before Stage 2): the library's NG ranges against the NCC National Numbering Plan." Keep the **Decision** sentence. |

## Approval

- Approver: lead engineer (technical fact)
- Recommended answer: approve.
- Decision:
- Date:
- Notes:
