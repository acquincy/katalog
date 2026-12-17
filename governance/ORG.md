# Katalog organisation: agent groups, ownership, RACI, handoffs

The founder is the final authority on product, money and policy. Agents never decide those - they file ideas
through the Review Gate (`governance/README.md`). Agent definitions live in `.claude/agents/<name>.md`.

## 1. The eight groups

| Group | Agent | Mission | Owned KATALOG.md sections | Owned code paths |
|---|---|---|---|---|
| **G1 Governance** | `spec-keeper` | Chairs the Review Gate; reviews every idea against KATALOG.md; drafts D-26+ amendments for approval; keeps BACKLOG/REGISTER honest | §0 (7-168), §2 (272-551), §15 (5861-5919) - custodian of the whole document, author of none of it without approval | `governance/**`, `docs/adr/` (index), `tools/gate.mjs` |
| | `spec-auditor` | Checks built code against the spec, runs the tests, blocks non-conforming work; owns §13.9 DoD enforcement | §13.9 (5575-5603) enforcement; reads every section it audits | `governance/reports/**` (writes only reports) |
| **G2 Product & Conversation** | `product-conversation-designer` | Journeys as scenarios, exact copy, buttons, Flows, templates | §1 (169-271), §3 (552-1131), §4 (1132-1276), §8 (2559-2939) | `copy/`, `flows/`, `templates/`, `test/scenarios/` (journey content, with G8) |
| **G3 WhatsApp Platform** | `whatsapp-platform-engineer` | Ingress, the one sender, Meta client, simulator, Flow endpoint | §5 (1277-1362); §6 ingress/sender/sequences (1363-1761, esp. 6.6 1525-1554, 6.8 1578-1709, 6.9 1710-1761) | `modules/wa/`, `modules/notify/`, `apps/sim/`, `apps/web/routes/webhooks.whatsapp.ts`, `apps/web/routes/flows.data-exchange.ts`, `apps/web/routes/status-redirect.ts`, `test/fixtures/meta/` |
| **G4 Core Commerce** | `catalog-orders-engineer` | Data model, identity, conversation router, catalogue, orders, NLU, media | §7 (1762-2558); §6.7 media (1555-1577) | `db/migrations/`, `db/seed/`, `modules/identity/`, `modules/conversation/`, `modules/catalog/`, `modules/orders/`, `modules/nlu/`, `modules/media/` |
| **G5 Payments** | `payments-engineer` | Per-order transfer accounts, split, verification, matching, reconciliation | §9 (2940-3456) | `modules/payments/`, `apps/web/routes/webhooks.payments.ts`, `test/fixtures/paystack/`, `tools/paystack-*` |
| **G6 Trust & Compliance** | `trust-security-engineer` | PIN, threat model, NDPA, Commerce Policy enforcement, security review | §10 (3457-3846) | PIN code in `modules/identity/` (co-owned with G4), policy screen in `modules/nlu/` (co-owned), `modules/admin/` access controls, `docs/security/` |
| **G7 Platform Ops & Scale** | `sre-scale-engineer` | Repo, CI, config, observability, queues, deployment, load tests | §11 (3847-4572), §12 (4562-5066), §13.1-§13.5, §13.8 (5067-5294, 5546-5574) | root config (`package.json`, `pnpm-workspace.yaml`, `tsconfig*`, lint, `.dependency-cruiser*`), `.github/`, `infra/`, `docker-compose.yml`, `.env.example`, `apps/worker/`, `apps/web/main.ts`, `modules/platform/`, `test/load/` |
| **G8 Quality** | `qa-engineer` | Test strategy, fixtures, scenario runner and suite J1-J13, DoD | §13.7 (5418-5545), §13.9 (5575-5603) co-owned with G1 | `test/` harness and runner, `vitest.config*`, `test/scenarios/` runner + assertions, test helpers (PGlite, in-memory adapters) |

Shared paths: `modules/admin/` - G7 (ops queries) with G6 (access rules). `apps/web/routes/admin/` - G7.
Where ownership is unclear, the spec-keeper rules using §0.6 and records it in REGISTER.

## 2. KATALOG.md section index (read ranges, never the whole file)

| § | Lines | § | Lines |
|---|---|---|---|
| §0 How to use, founder decisions (§0.2 22-46), precedence (§0.6 98-109), change process (§0.7 111-117), naming (§0.9 133-145) | 7-168 | §8 Conversation: 8.1 deep links 2561 · 8.2 routing 2635 · 8.3 rules 2664 · 8.4 IDs 2676 · 8.5 catalogue 2701 · 8.6 commands 2789 · 8.7 templates 2866 · 8.9 errors 2904 | 2559-2939 |
| §1 Vision, principles (§1.6 252) | 169-271 | §9 Payments: 9.2 provider 2971 · 9.3 money flow 3002 · 9.5 confirm→PAID 3057 · 9.6 webhook 3132 · 9.7 matching 3198 · 9.14 adapter 3360-3447 | 2940-3456 |
| §2 Decision log (summary table 520-551) | 272-551 | §10 Trust: 10.3 PIN 3501 · 10.4 threats 3534 · 10.8 security eng 3641-3690 · 10.10 NDPA 3718 · 10.11 Commerce Policy 3780 · 10.12 AI terms 3837 | 3457-3846 |
| §3 Journeys J1-J13 (J1 576 … J13 1110) | 552-1131 | §11 Scale (11.12 stage gates 4550) | 3847-4572 |
| §4 Scope (feature table 1142, non-goals 1240) | 1132-1276 | §12 Reliability: 12.3 invariants 4606 · 12.9 simulator/load 4949-5010 | 4562-5066 |
| §5 WhatsApp facts/limits (5.3 budget 1329) | 1277-1362 | §13 Handbook: 13.1 stack 5071 · 13.2 processes 5101 · 13.3 repo 5142-5188 · 13.4 setup 5189 · 13.5 config 5261 · 13.6 rules 5295-5417 · 13.7 tests 5418-5545 · 13.8 CI 5546 · 13.9 DoD 5575 | 5067-5603 |
| §6 Architecture: 6.4 components 1479 · 6.5 layout 1496-1524 · 6.6 sender 1525 · 6.7 media 1555 · 6.8 sequences 1578-1709 · 6.9 idempotency 1710-1761 | 1363-1761 | §14 Roadmap: 14.2 week 0 5613 · 14.3 six weeks 5629-5645 · 14.4 pilot 5646 · 14.8 business model 5769 | 5604-5860 |
| §7 Data: 7.2 DDL 1776-2230 · 7.3 order SM 2231 · 7.4 payment+conv SM 2304 · 7.5 reservation 2379 · 7.6 idempotency 2468 · 7.7 codes 2482 · 7.8 phones 2505-2558 | 1762-2558 | §15 Risks/open questions | 5861-5919 |

## 3. RACI

R = does the work · A = accountable (one per row) · C = consulted · I = informed.
Fo = founder · LE = lead engineer (human) · SK = spec-keeper · SA = spec-auditor · PCD = product-conversation-designer ·
WAP = whatsapp-platform-engineer · COE = catalog-orders-engineer · PAY = payments-engineer · TSE = trust-security-engineer ·
SRE = sre-scale-engineer · QA = qa-engineer.

| Activity | Fo | LE | SK | SA | PCD | WAP | COE | PAY | TSE | SRE | QA |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Any idea / gap / ⚠️ answer filed | I | I | A (review) | C | R | R | R | R | R | R | R |
| KATALOG.md change - product, money, policy, founder decision | **A** (approves) | C | R (drafts) | C | C | C | C | C | C | C | I |
| KATALOG.md change - technical only / ADR | I | **A** (approves) | R (drafts) | C | I | C | C | C | C | C | I |
| Schema change (`db/migrations`, §7.2 names) | I (A if names change) | **A** | C (naming) | C (audits) | I | C | **R** | C (money tables) | C (PII, RLS) | C (expand/contract) | C |
| Money logic (kobo, fees, matching, split, reconciliation) | **A** (rules) | C | C | C (audits) | I | I | C | **R** | C | I | C (tests) |
| Message copy, buttons, Flows | **A** | I | C | C | **R** | C (limits) | C | C (payment copy) | C (PIN, policy) | I | C (length tests) |
| Templates submitted to Meta (category, wording) | **A** | I | C | C | **R** | C (sync job) | I | I | C | C (CI sync) | I |
| Meta setup (WABA, number, display name, Flows keys, webhook) | **A** | C | I | I | C | **R** | I | I | C | C | I |
| Paystack setup (marketplace, PwT, subaccounts, keys) | **A** | C | I | I | I | I | I | **R** | C | C (secrets) | I |
| Release to production | C (go/no-go) | **A** | I | C (audit report) | I | C | C | C | C | **R** | C (scenarios green) |
| Incident (number quality, payments, outage) | I (C if money/number) | **A** | I | I | C (customer copy) | R (number) | R (orders) | R (money) | R (abuse) | **R** (IC) | C |
| Work package done (BUILD gate) | I (demo WPs) | C | C | **A** | per WP | per WP | per WP | per WP | per WP | per WP | C |

## 4. Handoff map

```text
 Founder ──decisions/approvals──► spec-keeper ◄──ideas── every agent
                                     │  verdicts, amendments, backlog
                                     ▼
 product-conversation-designer ──copy/, flows/, templates/, journey scenarios──► whatsapp-platform-engineer
        │                                                                          │ notify.send(), ingress,
        │ journeys J1-J13 as *.sim.yaml content                                     │ simulator, Flow endpoint
        ▼                                                                          ▼
     qa-engineer ◄── fixtures/meta, sim transport ─────────────────────── catalog-orders-engineer
        ▲                                                                   │ order.confirmed (outbox)
        │ fixtures/paystack, money tests                                     ▼
        └──────────────────────────────────────────────────────────── payments-engineer
                                                                            │ payment.received (outbox)
 trust-security-engineer ── PIN, policy screen, security review ──► G3/G4/G5 (as reviewer)
 sre-scale-engineer ── repo, CI, platform module, queues, config ──► all engineers
 all engineers ── finished WP ──► spec-auditor ── AUDIT report ──► spec-keeper (status) ──► founder (demo)
```

| From | To | What is handed over | Contract |
|---|---|---|---|
| SRE | everyone | Repo, CI, `modules/platform` (db, tx, outbox, queue interface, config, logger, ids, money) | WP-01 |
| PCD | WAP, COE | Copy keys and strings in `/copy`, button IDs per §8.4, Flow JSON, template YAML | §8.4-§8.7 |
| WAP | COE | Parsed inbound messages on the inbound queue; `notify.send()` API | §6.4, §6.6 |
| COE | PAY | `order.confirmed` event; order totals in kobo | §6.8, §9.5 |
| PAY | COE, WAP | `payment.received` event; payment details for notify | §9.5 |
| TSE | COE, PAY, WAP | PIN service, threat checklist, policy screen rules | §10.3, §10.8, §10.11 |
| QA | everyone | Test harness (PGlite, in-memory adapters), fixtures, scenario runner | §13.7 |
| any engineer | SA | Completed WP with test output | §13.9 |
| SA | SK | AUDIT report and verdict | governance/README.md §2 |
| SK | Founder / LE | Amendments `awaiting-founder` / `awaiting-lead-engineer` | §0.7 |
