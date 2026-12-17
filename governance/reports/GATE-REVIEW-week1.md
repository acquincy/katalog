# Katalog Review Gate - week 1 review

- Chair: spec-keeper (G1 Governance)
- Date: 2026-12-17
- Scope: every idea in `governance/inbox` at review time (45 from WP-01 to WP-05, plus IDEA-AUDIT-1 filed by the spec-auditor during the review). All `GATE:` comments in code already had idea files, so none were created.
- Source of truth: KATALOG.md, read by section and line, never edited. Every verdict cites lines.
- Outputs: reviews appended to each idea file, now in `governance/reviewed/`; amendments D-26 to D-40 in `governance/amendments/`; ADRs 0001-0006 in `docs/adr/`; `governance/BACKLOG.md` updated (WP-01b, WP-21, WP-06/10/12/14 notes, gate follow-ups GF-01 to GF-10); `governance/REGISTER.md` rebuilt by `node tools/gate.mjs register` (46 ideas: 40 reviewed, 6 parked).

## 1. Counts by verdict

| Verdict | Count | Ideas |
|---|---|---|
| ALIGNED | 11 | WP-01-1, 01-6, 01-8, 01-9, 02-2, 02-4, 02-6, 04-8, 05-8, 05-10, AUDIT-1 |
| AMENDMENT | 28 | WP-01-2, 01-3, 01-4, 01-5, 01-7, 02-1, 02-3, 02-7, 02-8, 03-2, 03-3, 03-4, 03-5, 03-7, 03-8, 03-9, 03-10, 04-2, 04-3, 04-4, 04-5, 04-6, 04-7, 05-2, 05-3, 05-4, 05-6, 05-9 |
| VERIFY-ANSWER | 1 | WP-04-1 |
| NEEDS-VERIFY (parked) | 6 | WP-02-5, 03-1, 03-6, 05-1, 05-5, 05-7 |
| REJECTED | 0 | - (rejected sub-options are recorded inside 02-3, 02-4, 03-8, 03-9, 05-2, 05-9) |
| DUPLICATE | 0 | - (03-2 and 03-10 overlap; both kept and folded into one amendment, D-35) |
| **Total** | **46** | |

28 amendments are batched into 15 decision records:

| Decision | From | Approver | Status |
|---|---|---|---|
| D-26 Shop category list and tiers | 01-7 | founder | awaiting-founder |
| D-27 Reserve `P`+digits shop codes | 04-3 | founder + lead engineer | awaiting-founder |
| D-28 `ops_cases` table | 05-4 | founder + lead engineer | awaiting-founder |
| D-29 Pseudonymous Paystack email | 05-6 | founder | awaiting-founder |
| D-30 Rule L3, late partial payment | 05-9 | founder | awaiting-founder |
| D-31 Week-1 copy and template corrections | 03-3, 03-5, 04-2 | founder | awaiting-founder |
| D-32 PIN via Flow endpoint in Stage 1 | 02-3 | lead engineer + trust-security | awaiting-lead-engineer |
| D-33 RLS roles, grants, FORCE RLS | 01-3 | lead engineer + trust-security | awaiting-lead-engineer |
| D-34 Who writes `payment.received` | 05-2 | lead engineer | awaiting-lead-engineer |
| D-35 Error-action table, Redis breakers | 03-2, 03-10 | lead engineer | awaiting-lead-engineer |
| D-36 After-commit enqueue + sweeper | 03-8 | lead engineer | awaiting-lead-engineer |
| D-37 Time source for expiry vs window | 03-9 | lead engineer | awaiting-lead-engineer |
| D-38 Conversation core clarifications | 04-4, 04-5, 04-7 | lead engineer + product-conversation-designer | awaiting-lead-engineer |
| D-39 Technical errata E1-E10 | 01-2, 01-4, 01-5, 02-1, 02-7, 02-8, 03-4, 03-7, 04-6, 05-3 | lead engineer | awaiting-lead-engineer |
| D-40 VERIFY-ANSWER: NG mobile prefixes | 04-1 | lead engineer | awaiting-lead-engineer |

## 2. Decisions for the founder (plain English, recommended answer)

1. **D-26 - Which shop categories can sellers pick?** The nine from the onboarding journey, with "Hair care & accessories" and "Something else" set to manual review. **Recommend: approve.**
2. **D-27 - Can a shop code look like a product number (for example `P12`)?** No. Block that shape so links are never ambiguous. **Recommend: approve.**
3. **D-28 - Where do payment problems for staff go?** Into a new "ops cases" list with a 24-hour deadline and an alert. **Recommend: approve.**
4. **D-29 - What email do we give Paystack?** A random-looking alias per customer, not one built from their phone number, so Paystack never sees customer phone numbers. **Recommend: approve.**
5. **D-30 - What if someone pays part of an order after it has already expired?** Refund the whole amount automatically. **Recommend: approve.**
6. **D-31 - Copy fixes:** the button becomes "Add delivery details" (the old text is one character too long); four WhatsApp templates start with "Order update:" (or "Good news:") instead of a variable; and the first-contact welcome uses three buttons. **Recommend: approve.**

Founder actions (not decisions):

- **Run the Paystack spike** with a test secret key (`pnpm tools:paystack-spike`, about 10 minutes). It answers IDEA-WP-05-1 (does the per-order split work?), 05-5 and 05-7. Week 1 cannot exit without it, and all live-money work is blocked until it passes. If the split does not work, this becomes a founder decision on the payment rail, because "Katalog never holds funds" is at stake.
- **Give the team the Meta developer test number and a system-user token** (FT-02, FT-03). This unblocks recorded fixtures (02-5) and the real-phone demo.
- **One Meta-docs check session** (G3 can run it) to confirm error codes (03-1), the Flow button limit and the template variable rule behind D-31, and the username (BSUID) send field (03-6).
- **Optional, once:** the week-1 real-phone demo may run over a dev tunnel with dev keys only (IDEA-AUDIT-1). Staging itself moves to week 2 as WP-01b.

## 3. Decisions for the lead engineer

D-32 to D-40 (table above) and ADRs 0001-0006 (all `proposed`). Of these, **D-33 (RLS)** and **D-34 (`payment.received`)** gate code that is already written. ADR 0001 was filed by the spec-keeper, so its review needs a countersign (see §5).

## 4. Findings the spec-auditor should treat as blocking

| Item | Why | Blocks |
|---|---|---|
| RLS not enforced at runtime (01-3 → D-33, GF-02) | App connects as table owner; policies are bypassed | any real seller data (WP-06) |
| Payments emits its own `payment.received` on aggregate `payment` (05-2 → D-34, GF-08) | Contradicts §7.3 l.2272/l.2295; underpayments would get "Payment received ✅"; breaks per-order event ordering | WP-05 done |
| Status merge lives in `modules/wa` (02-4, GF-04) | `outbound_messages` is notify's table (§13.3 r2) | WP-02/03 done |
| Outbox ledger key `outbox:<event_id>:<consumer>` (02-6, GF-05) | §7.6 l.2479 names `evt:<consumer>:<event_id>` | WP-02 done |
| Fixtures synthesised, not recorded (02-5, GF-09) | WP-02 DoD requires recorded fixtures | WP-02 done |
| PwT split unproven (05-1, GF-10) | §0.4 l.80 says spike before anything else | WP-05 done, week-1 exit, WP-14 |
| In-process breakers (03-2/03-10 → D-35, GF-06) | Worker runs 2+ instances (§13.2 l.5121) | any multi-worker deploy |

## 5. Systemic issues in how agents used the gate

1. **Untracked deviations.** Several departures from the spec were not filed: the outbox ledger key (02-6); Paystack `abandoned → pending` mapping in `modules/payments/paystack/provider.ts`; infra deferred from week 1 to WP-17/WP-19 (`infra/README.md`, later filed by the auditor as IDEA-AUDIT-1). Rule: any difference from KATALOG.md, however small, gets an idea before the code merges.
2. **Scope moved by instruction, not by plan.** WP-05 built WP-14 parts (webhook, verify, matching) and WP-01 shipped the full §7.2 DDL because the build instruction said so, without updating the WP files first. Both are ALIGNED, but BACKLOG and WP files were out of date until this review. Orchestrators should update `governance/work/WP-xx.md` before changing scope.
3. **Bending the one-owner rule.** Three ideas wanted cross-module writes (wa → `outbound_messages`, conversation → `inbound_messages`, payments → order events). The fix every time was the same: the owner exposes an API that accepts the caller's `tx`. This should become a standard pattern in CONTRACTS.md.
4. **`verify-answer` filed without evidence.** 03-1, 03-6, 05-1 and 05-7 were filed as verify-answer with empty or synthetic evidence; 03-3 and 03-5 cited Meta limits from memory. A verify-answer needs a dated source or a recorded run; without one the idea is a NEEDS-VERIFY and is parked.
5. **Citation quality.** Wrong line references in 04-7 and 03-3; 03-5's filename says "five templates" while the body lists four (the review found four with `{{1}}` first and two more ending with a variable). Reviewers re-derived every citation; agents should copy line numbers from `grep -n`, not from memory.
6. **Self-filed idea.** The spec-keeper filed IDEA-WP-01-1 and also chaired its review. The verdict is ALIGNED, but ADR 0001 is marked for lead-engineer countersign. Future spec-keeper ideas should be reviewed by the lead engineer.
7. **Process documents disagree.** `governance/README.md` says reviews go into separate `REVIEW-<id>.md` files and amendments are named `AMD-D-<nn>-<slug>.md`; this gate's instructions said to write reviews into the idea file and name amendments `D-<nn>-<slug>.md`. This review followed the instructions; the README should be updated to match (lead engineer). Also, `IDEA-AUDIT-1` does not follow the `IDEA-<WP>-<n>` id scheme; it was kept so existing references stay valid.
8. **KATALOG.md has internal contradictions.** This review found at least eight places where two sections disagree (Flow endpoint stage F16/§6.2 vs D-18/§13.2; §7.6 vs §9.5 on the provider reference; §6.5 example vs §7.3 on `payment.received`; three different webhook latency targets; §8.4 grammar vs its own table; §7.7 vs §13.5 on config; §8.10 vs §13.6 r12 on copy files; §13.7.3 vs §13.3 r3 on transport location). Recommend a one-off spec-lint pass by the lead engineer after D-39 lands, focused on sections that restate another section's content.
9. **Wiring gap found in passing.** `notifier.releaseDeferred` was not wired in production (deferred critical messages under §8.9 would never be delivered). The spec-auditor fixed this in `apps/worker/handlers/index.ts`; no idea was needed since it matched the spec.

## 6. Parked items (NEEDS-VERIFY)

| Idea | Question | Owner | Blocks |
|---|---|---|---|
| WP-02-5 | Real Meta webhook fixtures, BSUID field names | whatsapp-platform-engineer (needs FT-02/03) | WP-02 done |
| WP-03-1 | Meta error codes behind rule 14 | whatsapp-platform-engineer | go-live |
| WP-03-6 | Recipient field for username-only (BSUID) sends | whatsapp-platform-engineer | WP-11, WP-16 |
| WP-05-1 | PwT split on a Charge API bank_transfer | founder (test key) + payments-engineer | WP-05 done, week-1 exit, WP-14 |
| WP-05-5 | Paystack v2 signature headers and encoding | payments-engineer | WP-14 |
| WP-05-7 | Fetch existing account on duplicate reference | payments-engineer | WP-14 |
