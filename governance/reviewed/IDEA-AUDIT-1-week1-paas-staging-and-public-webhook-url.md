---
id: IDEA-AUDIT-1
title: "Week-1 PaaS (staging + prod) not built; the real-phone demo has no public webhook URL"
origin_role: spec-auditor
work_package: WP-01
type: scope
spec_refs: "§14.3 line 5635, §13.1, §13.8, §13.9 line 5601"
status: reviewed
verdict: ALIGNED
outcome: governance/BACKLOG.md
date: 2026-12-17
reviewed_by: spec-keeper
review_date: 2026-12-17
approver_needed: none
---

# IDEA-AUDIT-1 - Week-1 PaaS (staging + prod) not built; the real-phone demo has no public webhook URL

## Problem

§14.3 line 5635 puts "Repo, CI, PaaS (staging + prod)" in week 1 for Developer A. The week-1 demo is
"Founder messages the dev test number from her phone and gets a button reply." For Meta to deliver that
message, `/webhooks/whatsapp` must be reachable over public HTTPS.

What was built: `infra/Dockerfile` and `.github/workflows/ci.yml`. There is no PaaS blueprint (`render.yaml`
or `fly.toml`), no staging environment and no pre-deploy migration job. `infra/README.md` moves these to
WP-17 and WP-19, but no idea was filed for that move. `governance/work/WP-01.md` also does not list PaaS in
its scope, so the gap sits between the backlog and §14.3.

As a result, the week-1 exit demo can be proven only in the simulator (see
`test/scenarios/week1-demo.production-wiring.test.ts`), not on a real phone.

## Proposal

The spec-keeper should pick one of these:

1. **Add a small WP-01b in week 2.** Create the PaaS blueprint for staging only (web + worker + scheduler,
   managed Postgres 16, Redis 7 `noeviction`, EU region), run migrations before deploy, and set the secrets in
   the PaaS secret store. Prod follows in WP-19.
2. **Accept a dev tunnel for the week-1 demo only.** A cloudflared or ngrok URL would point at `pnpm dev` with
   `WA_TRANSPORT=cloud` and the Meta test number. Record that the demo ran without staging, and keep
   §13.9 line 5601 ("staging with a real phone") as a week-2 exit item.

## Impact on spec

- Sections/lines that would change: none if option 1 is taken. Option 2 needs a note against §14.3 week 1.
- Founder decision (§0.2) touched? no
- Naming contract (§0.9 / §7.2) touched? no
- Money, message budget (§5.3) or security (§10) touched? Option 2 exposes a developer machine through a
  tunnel. Signature checks still apply, but the tunnel must not run with production secrets.
- Stage (§4 / §14.3): Stage 0 / week 1-2.

## Evidence

- `infra/README.md` lines 3-5 (deferral text).
- No `render.yaml` or `fly.toml` exists in the repo.
- A real `pnpm dev` run (pglite:// + memory:// + sim) answered "hi" with [Menu][My orders][Help]. The spec-auditor ran it on 2026-12-17.

## What I did meanwhile

I added `test/scenarios/week1-demo.production-wiring.test.ts`, which proves the demo path through the production
wiring (`registerHandlers` + `buildApp`). I also confirmed the path by hand with `pnpm dev` and `pnpm sim chat`. No
infra was created, and there is no GATE comment because no code depends on this choice.

## Recommendation

AMENDMENT is not needed. Take option 1 (a staging blueprint in week 2) and allow option 2 once for the
founder's real-phone demo. The founder still has to supply the Meta test number (FT-03) and a system-user
token.

---

## Spec-keeper review (Review Gate, 2026-12-17)

**Verdict:** ALIGNED · **Status:** reviewed · **Approver needed:** none · **Outcome:** governance/BACKLOG.md · **Reviewer:** spec-keeper (G1)

### Summary

§14.3 puts "PaaS (staging + prod)" in week 1, but only a Dockerfile and CI were built and `infra/README.md` moved the rest to WP-17/WP-19 without a gate idea, so the week-1 real-phone demo has no public webhook URL. Verdict: **ALIGNED** - the spec already says what to do; the work is late, not in question. Take option 1 (new **WP-01b**, week 2: staging blueprint on the PaaS, managed Postgres 16, Redis 7 `noeviction`, EU Frankfurt, pre-deploy migrations, secrets in the PaaS store). Option 2 (a dev tunnel) is allowed **once** for the founder's real-phone demo, under the conditions below; tunnels for dev webhooks are already an established pattern in §13.4 (Paystack test webhook to `https://<your-tunnel>/...`, l.5244).

### Spec lines read

| Section | Lines | What it says |
|---|---|---|
| §14.3 | 5635 | Week 1: Repo, CI, PaaS (staging + prod); demo on a real phone |
| §13.1 | 5089-5094 | PaaS hosting, EU (Frankfurt), ⚠️ on regions and Redis `noeviction` |
| §13.4 | 5191, 5244 | Real phone via Meta's test number within half a day; dev tunnel for test webhooks |
| §13.5 | 5290-5291 | Separate Meta apps, WABAs, numbers and Paystack keys per environment |
| §13.9 | 5601 | Tested on staging with a real phone for rendering/Flows/payments changes |

### Checklist (governance/README.md §4)

| # | Check | Result | Citation |
|---|---|---|---|
| 1 | Founder decisions §0.2 | pass - no §0.2 decision touched | §0.2 l.26-36 |
| 2 | Superseded decisions / principles | pass - does not reopen D-04, D-07, D-09 or a PR-x | §0.2 l.38; §2 l.527-532 |
| 3 | Naming contract §0.9 / §7.2 | pass - no table, column, enum, state, event or code renamed | §0.9 l.135-144 |
| 4 | Owning section §0.6 | pass - §14.3 (plan) and §13.1 (hosting: PaaS, EU Frankfurt) already require staging in week 1; the deferral in infra/README.md was the untracked deviation | §14.3 l.5635; §13.1 l.5089-5092 |
| 5 | Money as kobo / LLM never decides money | n/a - no money path | §13.6 r1 l.5299; r16 l.5416 |
| 6 | Phones E.164 without plus via identity | n/a - no phone handling | §13.6 r2 l.5324 |
| 7 | Idempotency keys §7.6 | n/a - no new write on money, stock or messages | §7.6 l.2470-2480 |
| 8 | Module boundaries §13.3 | pass - index.ts imports, owner writes its tables | §13.3 l.5181-5187 |
| 9 | Stage fit §4 / §14.3 | pass - catch-up of week-1 scope in week 2, not new scope | §14.3 l.5635 |
| 10 | Message cost §5.3 / template category | n/a - no paid message added | §5.3 l.1329-1359 |
| 11 | WhatsApp facts §5 / ⚠️ reliance | real-phone demo needs the Meta test number and a public HTTPS webhook | F30 l.1316; §13.4 l.5191 |
| 12 | Security / compliance §10 | option 2 only with dev Meta app/number and test keys; never staging or prod secrets on a developer machine | §13.5 l.5290-5291 |
| 13 | Reliability invariants §12.3 | pass | - |
| 14 | Scale path §11 | pass - does not block cells, shop_id routing or per-number buckets | §11 |
| 15 | Testability without Docker §13.7 | pass - PGlite / in-memory tests | §13.7 l.5422-5429 |
| 16 | Evidence quality §0.8 | pass - repo inspection (no render.yaml / fly.toml) and a recorded `pnpm dev` run on 2026-12-17 | infra/README.md l.3-5 |

### Reasoning

No spec change is needed: §14.3 and §13.1 are clear, and moving infra to WP-17/WP-19 was itself a deviation that should have been filed. Staging also gates §13.9 l.5601 for every rendering, Flow or payment change from week 2 onward, so it cannot wait until week 5. The tunnel is acceptable once because it changes nothing the spec protects, provided: the dev Meta app and test number only (never the production number, §13.5 l.5290), `sk_test_` keys only, the tunnel closed after the demo, and the demo recorded as "on a dev tunnel, not staging". Process note: the id `IDEA-AUDIT-1` does not follow `IDEA-<WP>-<n>` (README §1.1); it would be IDEA-WP-01-10. It is kept as filed so existing references in the audit report stay valid.

### Outcome actions

- [x] BACKLOG: new WP-01b "Staging on the PaaS" (G7, week 2) and a gate note allowing one tunnel demo.
- [x] Idea moved to `governance/reviewed/`; register rebuilt.
