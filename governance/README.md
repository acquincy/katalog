# The Katalog Review Gate

Every idea from any agent or human passes through **one gate** and is judged against **one document**:
`KATALOG.md`. Agents implement the spec; they do not redesign it. Good ideas are welcome - they just travel
through this gate, get a verdict, and (when they change the spec) wait for the right approver.

The gate has two halves:

- **IDEA gate** - anything that might change, clarify or challenge KATALOG.md.
- **BUILD gate** - every work package (WP) before it can be called done.

The **spec-keeper** (G1) chairs the IDEA gate. The **spec-auditor** (G1) runs the BUILD gate's conformance
review. The **founder** is the final authority on product, money and policy (§0.2, §0.7).

---

## 1. IDEA gate

```text
 ┌──────────────────────────────┐
 │ IDEA  (any agent or human)   │  gap · conflict · improvement · verify-answer · scope · risk
 └──────────────┬───────────────┘
                │ node tools/gate.mjs new ...   (status: submitted)
                ▼
 ┌──────────────────────────────┐
 │ governance/inbox/IDEA-*.md   │  author keeps building the most spec-conforming option,
 └──────────────┬───────────────┘  code marked  // GATE: IDEA-WP-0X-n
                │ spec-keeper picks it up      (status: in-review)
                ▼
 ┌──────────────────────────────────────────────────────────┐
 │ spec-keeper review against KATALOG.md                    │
 │  checklist §4 below · cites section + line for every claim│
 │  writes governance/reviewed/REVIEW-<idea-id>.md          │
 └──────────────┬───────────────────────────────────────────┘
                │ verdict
   ┌────────────┼──────────────┬──────────────┬─────────────┬─────────────┐
   ▼            ▼              ▼              ▼             ▼             ▼
 ALIGNED     AMENDMENT     VERIFY-ANSWER   NEEDS-VERIFY   REJECTED     DUPLICATE
   │            │              │              │             │             │
   ▼            ▼              ▼              ▼             ▼             ▼
 backlog WP  draft D-26+    amendment that  parked; owner  closed; cites  closed; links
 created or  in amendments/ replaces the    of the fact   the section/   the original
 updated     status:        ⚠️ marker with  named; the    decision it    idea
             awaiting-      fact+source+    blocked WP    conflicts with
             founder        date            noted
                │              │
                ▼              ▼
        founder (product/money/policy) or lead engineer (technical) approves?
                │ yes                                 │ no
                ▼                                     ▼
        KATALOG.md edited in one change,        amendment status: declined;
        version bumped (§0.7.3), decision       idea outcome recorded
        log entry added, REGISTER updated
```

After the verdict, the idea file moves from `inbox/` to `reviewed/` with `status: reviewed`, `verdict:` and
`outcome:` filled in. Then run `node tools/gate.mjs register`.

### 1.1 Filing an idea

```bash
node tools/gate.mjs new --title "PGlite cannot prove the concurrent stock case" \
  --by qa-engineer --wp WP-01 --type conflict --refs "§13.7,§13.9"
```

- File name: `IDEA-<WP>-<n>-<short-slug>.md` (use `WP-00` for ideas not tied to a package).
- Types: `gap` (the spec is silent), `conflict` (two parts of the spec, or spec vs reality, disagree),
  `improvement` (a better way), `verify-answer` (evidence for a ⚠️ Verify), `scope` (add/remove/move a feature
  between stages), `risk` (a new risk for §15).
- One idea per file. Quote the spec line(s) with section and line numbers. State what you did in the meantime.

### 1.2 Verdicts and outcomes

| Verdict | Meaning | Outcome | Who closes it |
|---|---|---|---|
| **ALIGNED** | Already consistent with KATALOG.md (often: the spec already says it, or it is an implementation detail within the spec) | A backlog WP is created or updated in `BACKLOG.md` / `work/`; if it is an engineering-only choice, an ADR in `docs/adr/` | spec-keeper |
| **AMENDMENT** | A good idea that changes the spec | Draft decision-log entry **D-26+** in `governance/amendments/AMD-D-<nn>-<slug>.md`, `status: awaiting-founder` (or `awaiting-lead-engineer` if purely technical). Only after approval is KATALOG.md edited and versioned per §0.7 | approver |
| **VERIFY-ANSWER** | Answers a `> ⚠️ Verify:` with a first-party, dated source | Amendment that replaces the marker with the fact, the date checked and the source; plus a D-entry if the answer changes a design | approver |
| **NEEDS-VERIFY** | Cannot be judged until an unconfirmed fact is checked | Parked; the fact, the owner who checks it and the blocked WP are named | spec-keeper re-reviews |
| **REJECTED** | Conflicts with a founder decision (§0.2), a product principle (§1.6), the naming contract (§0.9), a coding rule (§13.6) or stage scope (§4/§14) | Closed; the review **must cite the section and line** it conflicts with | spec-keeper |
| **DUPLICATE** | Same as an existing idea | Closed with a link to the original | spec-keeper |

Rules for the spec-keeper:

- **Default to scepticism.** If the idea does not cite the spec, or the evidence is missing, the verdict is
  NEEDS-VERIFY or REJECTED - never ALIGNED by assumption.
- A verdict that would change a §0.2 founder decision is always AMENDMENT → founder, and is a **major** version bump.
- The spec-keeper **drafts** amendments but never approves them and never edits KATALOG.md before approval.
- Rejected ideas that reopen D-04, D-07 or D-09 (web storefront, email confirmation, browser login) cite §0.2 and §2.

### 1.3 Who may approve what (§0.7)

| Change | Approver | Version bump |
|---|---|---|
| A §0.2 founder decision changes | **Founder** | major |
| Product scope, journeys, copy that changes meaning, pricing/fees (§14.8), money flow, provider choice, policy/compliance, anything a seller or customer would notice | **Founder** | minor |
| Technical-only (library, index, internal API, test tooling, infra choice) that does not change behaviour, names or money | **Lead engineer** (ADR in `docs/adr/`) | minor, or none if ADR-only |
| Answer to a ⚠️ Verify that changes no design | Lead engineer (technical fact) or founder (commercial/legal fact) | minor |
| Naming contract (§0.9) or §7.2 DDL names | Founder **and** lead engineer | minor |

No agent is an approver. Agents file and draft; humans approve.

---

## 2. BUILD gate (work packages)

```text
 plan ──────────► build ──────────────► conformance review ─────────────► done
 WP file filled    code + tests;         spec-auditor: conformance          BACKLOG + WP status: done;
 (scope, refs,     ideas filed for       checklist + tests green +          REGISTER rebuilt
 acceptance)       anything off-spec     §13.9 DoD; report in
                                         governance/reports/AUDIT-WP-0X.md
                       ▲                         │ NON-CONFORMING
                       └─────────────────────────┘ (blocking findings listed)
```

| Step | Owner | Exit criterion |
|---|---|---|
| **plan** | owning engineer | `governance/work/WP-0X.md` has scope, spec refs (with line ranges), acceptance criteria, out-of-scope list; spec-keeper agrees the refs are right |
| **build** | owning engineer | Code and tests written; every deviation has an IDEA filed and a `GATE:` comment; status `in-progress` |
| **conformance review** | spec-auditor | Ran the tests and they pass (output in the report); names, money, phones, idempotency, boundaries, copy, events checked against cited sections; every acceptance criterion has evidence |
| **done** | spec-auditor sets `done`; founder for demo-bearing WPs | Verdict CONFORMS; open ideas are not blocking; the week's demo (§14.3) is shown where applicable |

Verdicts: **CONFORMS**, **CONFORMS-WITH-NOTES** (non-blocking findings filed as ideas), **NON-CONFORMING**
(blocking; back to build). Missing evidence is NON-CONFORMING.

---

## 3. Folder map

| Path | What |
|---|---|
| `governance/inbox/` | Submitted ideas awaiting review |
| `governance/reviewed/` | Ideas with a verdict, plus `REVIEW-<idea>.md` files |
| `governance/amendments/` | Drafted decision-log entries and ⚠️ answers awaiting approval |
| `governance/reports/` | spec-auditor conformance reports `AUDIT-WP-0X.md` |
| `governance/work/` | One file per active work package |
| `governance/templates/` | IDEA, WORK-PACKAGE, REVIEW, AMENDMENT |
| `governance/REGISTER.md` | Generated ledger of every idea (`node tools/gate.mjs register`) |
| `governance/BACKLOG.md` | All work packages and founder tasks |
| `docs/adr/` | Engineering-only decisions (§0.7.2) |

---

## 4. The spec-keeper review checklist

Apply every line; write "n/a" with a reason rather than skipping. A single hard fail (H) means REJECTED
unless the idea is explicitly proposing an AMENDMENT of that very rule.

| # | Check | Source | H? |
|---|---|---|---|
| 1 | Does it contradict a **founder decision**? (WhatsApp-only, no email, no login, pictures+qty no links, deep links, confirm-before-pay, per-order account via webhook, never hold funds, official API only) | §0.2, §2 | H |
| 2 | Does it reopen a superseded decision (D-04, D-07, D-09) or a product principle (PR-x)? | §2, §1.6 | H |
| 3 | **Naming contract**: tables, columns, enums, states, events, codes exactly as §0.9 / §7.2? | §0.9, §7.2 | H |
| 4 | **Owning section** identified (§0.6)? Does the idea contradict the owner, or only a non-owning mention? | §0.6 | |
| 5 | Money as integer kobo, fees in basis points, LLM never decides money? | §13.6 r1, r16; §9 | H |
| 6 | Phones E.164 without plus via `modules/identity` only; BSUID-without-phone handled? | §13.6 r2; §7.8 | H |
| 7 | Idempotency key named for every write touching money, stock or messages? | §7.6; §13.6 r3 | H |
| 8 | Module boundaries respected (index.ts only; owner writes its tables; notify-only sender; payments-only provider calls; outbox for reactions)? | §13.3; §6.5 | H |
| 9 | **Stage fit**: is it Stage 1 scope? Does it pass the §4.1 test (more paid orders for the first 100 sellers this week, or protects the number/money)? Is it on the §14.3 "deliberately not in six weeks" list? | §4, §14.3 | |
| 10 | **Message cost / budget**: does it add a paid message to a core journey or change the per-order budget? Template category risk (UTILITY → MARKETING)? | §5.3, §8.7, D-21 | |
| 11 | **WhatsApp facts**: does it rely on a §5.1 fact, a ⚠️ Verify, or a limit (buttons ≤3, titles ≤20, 24h window, pair rate)? | §5 | |
| 12 | **Security/compliance**: PIN-guarded action? threat in §10.4? NDPA data map/retention? Commerce Policy category gating? AI-provider terms? CBN "never hold funds"? | §10 | |
| 13 | **Reliability**: does it break an invariant in §12.3 or need a new one, an alert or a runbook? | §12.3-§12.7 | |
| 14 | **Scale path**: does it work at Stage 1 and not block the Stage 2-4 path (cells, `shop_id` routing, per-number buckets)? | §11 | |
| 15 | **Testability**: can it be covered by unit/contract/integration/scenario tests without Docker (PGlite, in-memory adapters)? | §13.7 | |
| 16 | **Evidence**: are external facts backed by a first-party, dated source? | §0.8 | |

The review records: verdict, checklist results, cited lines, the outcome link, and - for AMENDMENT - who must approve.
