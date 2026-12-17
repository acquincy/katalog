---
review_of: IDEA-WP-0X-n
reviewer: spec-keeper
date: YYYY-MM-DD
verdict: ALIGNED | AMENDMENT | VERIFY-ANSWER | NEEDS-VERIFY | REJECTED | DUPLICATE
outcome: <link to WP / amendment / original idea / blocked item>
approver_needed: none | founder | lead-engineer | founder+lead-engineer
---

# Review of IDEA-WP-0X-n - <title>

## Summary

One paragraph: what the idea asks for and the verdict in plain words.

## Spec lines read

| Section | Lines | What it says (paraphrase, short) |
|---|---|---|
| §x.y | nnnn-nnnn | |

## Checklist (governance/README.md §4)

| # | Check | Result (pass / fail / n/a + reason) | Citation |
|---|---|---|---|
| 1 | Founder decisions §0.2 | | |
| 2 | Superseded decisions / principles | | |
| 3 | Naming contract §0.9 / §7.2 | | |
| 4 | Owning section §0.6 | | |
| 5 | Money as kobo / LLM never decides money | | |
| 6 | Phones E.164 without plus via identity | | |
| 7 | Idempotency keys §7.6 | | |
| 8 | Module boundaries §13.3 | | |
| 9 | Stage fit §4 / §14.3 | | |
| 10 | Message cost §5.3 / template category | | |
| 11 | WhatsApp facts §5 / ⚠️ Verify reliance | | |
| 12 | Security / compliance §10 | | |
| 13 | Reliability invariants §12.3 | | |
| 14 | Scale path §11 | | |
| 15 | Testability without Docker §13.7 | | |
| 16 | Evidence quality | | |

## Reasoning

Why this verdict. For REJECTED: the exact section and line it conflicts with. For NEEDS-VERIFY: the fact,
who checks it, and which WP is blocked. Missing evidence counts against the idea.

## Outcome actions

- [ ] Idea file moved to `governance/reviewed/` with verdict + outcome set
- [ ] BACKLOG / WP updated (ALIGNED) or amendment drafted (AMENDMENT / VERIFY-ANSWER)
- [ ] `node tools/gate.mjs register` run
