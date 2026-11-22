# FlyLow v2: Project Prototype Revision

Evaluation run: 2026-11-21. The revised app (`artifacts/flylow`) ran under the Vite dev server and was driven by a script in Microsoft Edge (headless, Playwright). Viewport 1280x900; the mobile check used 390x844. Every case started in a fresh browser context, so localStorage was empty.

> **Everything in FlyLow is simulated.** Flights, prices, providers (Demo Air, "Amadeus Sandbox (MOCK)", "Duffel Sandbox (MOCK)"), the vault, bookings, receipts and notifications are all fake. No network provider is contacted, no ticket is issued and no payment is taken. The "AI" is a **deterministic, rule-based parser**. It is not an LLM.

---

## 1. Summary

**User.** Flexible, price-sensitive travelers who want a fare bought only if it fits rules they have set themselves (dates, max total, bags, no basic economy, stops).

**Problem.** Fare hunting is repetitive. Handing the purchase to a tool is risky: it could buy the wrong thing, buy more than once, or spend more than intended.

**What the AI part does.**
- **Input:** a free-text trip description, e.g. "Chicago to Dublin in late May, returning mid August, under $650, one checked bag, no basic economy".
- **Output:**
  - an editable rule draft (JSON plus a form), where every value carries its provenance (`text: "under $650,"`, `answer`, `assumed` or `missing`);
  - clarification questions for anything ambiguous (which Chicago airport, which year, which days of "late May");
  - a red **"Not understood or not supported"** list of phrases it recognised but could not use.
- **Value:** it turns vague intent into rules the user can check, and it never grants any authority. Booking needs a separate, explicit approval step.

**Implementation status.**

| Part | Status |
|---|---|
| Natural-language parser | Functional, but rule-based (keyword and regex), not an LLM. Deterministic. |
| Search, rule evaluation, match/fail/review explanations | Functional, over a finite synthetic catalog (origins ORD, MDW, JFK; 7 European destinations) |
| Auto-book authority, repricing gate, receipts, audit log | Functional prototype logic. **The purchases it guards are simulated.** |
| Providers, vault, payment, notifications | Simulated or mock only |
| LLM-based parsing | Planned, not implemented |

---

## 2. Priority improvements made in this revision

| # | Improvement | Why (evidence) |
|---|---|---|
| P1 (risk response) | **Single-use approvals and consistent limits.** One approval allows one simulated booking; after that the authority is marked "Used (one booking made)" and every Auto-book button is disabled with a reason. The spending cap must be at or below the trip max total, and the confirmation threshold at or below the cap. Errors show live under the inputs and Approve stays disabled until they are fixed. | Before evidence (original commit `b81cb38`): under **one** $650 approval, $518 and then $528 were both booked, and all 5 matches could be booked for **$2,807** in total. A $1,000 cap with a $2,000 threshold against a $650 trip was accepted, so confirmation could never trigger. |
| P2 | **The parser shows what it did not use, and it extracts travelers and cabin.** A "Not understood or not supported (N)" list covers unsupported cities, relative dates, one way, first class, seat, refund and pets. Travelers and cabin are extracted with provenance and applied to the search form. | Before: "Boston to Tokyo next week for 2 people" produced no traveler field and no mention of Boston, Tokyo or "next week". "2 people" was silently dropped. |
| P3 | **Clearer invalidation and orientation.** A policy edit on an approved authority now needs a two-step confirm and leaves a `role="alert"` banner with "Go to the approval form". The Search page has a 3-step "where to start" guide. "Basic demo" is relabelled "v1 (original)", and `/basic` has a "kept for comparison" banner. | Peer feedback: the invalidation logic was already correct (it failed closed) but was not obvious in the UI. Reviewers found the "Basic Demo" link confusing. |

---

## 3. Response to peer feedback

| Feedback or observed issue | Decision | What changed, or why deferred |
|---|---|---|
| Double booking under one approval ($518, then $528) | **Acted on** | Approvals are now single-use. The engine blocks a second, different-offer booking under a used authority (unit test). The UI disables all Auto-book buttons and shows "Auto-book buttons are off." with the reason and the reference of the booking already made. Verified in the browser (section 4, Risk). |
| Spending cap or confirmation threshold above the trip max was accepted | **Acted on** | `createAuthority` rejects cap > max total and threshold > cap. The form shows live errors under each input, the Approve button is disabled, and a note says "Fix the spending cap and confirmation amounts above to approve." |
| "2 people" was silently ignored | **Acted on** | A traveler count is extracted with source text (e.g. `text: 2 people`, `text: Me and my partner`, `text: Family of 4`) and applied to the search form. Results are then priced for that many travelers. |
| Make policy-edit invalidation more obvious | **Acted on** | The edit now asks for confirmation first: "Are you sure? Applying this edit will permanently clear this approval…" with "Yes, clear this approval" or "Keep approval". After confirming, the card shows a red `role="alert"` banner, "This approval was cleared by a policy edit.", and a "Go to the approval form" button, which moves focus to the cap input. |
| Handle more than the sample text | **Adapted** | Keyword coverage is wider: traveler phrases, cabin, one way, relative dates, unsupported cities, seat, refund and pet. Anything recognised but unusable is listed explicitly instead of dropped. **A live LLM parser is deferred.** It is out of scope for this milestone's time budget, and a rule-based parser keeps the behaviour deterministic and auditable: every value can be traced to a phrase, and the same input always gives the same draft. That matters because the draft feeds an authority that can (simulate) spending money. |
| "Basic Demo" nav link was confusing | **Adapted** | Kept for comparison rather than removed. It is renamed "v1 (original)", muted and placed at the far right of the nav, with a tooltip. `/basic` shows "You're viewing the original v1 prototype, kept for comparison. ← Back to FlyLow v2". |
| Positive feedback: provenance table, per-rule pass/fail, MOCK labelling | **Kept unchanged on purpose** | These were the parts reviewers found trustworthy. The revision builds on them (the not-understood list sits beside the provenance table) and does not redesign them. |

---

## 4. Evaluation

Success criteria were written before each run. "Actual" is what the browser showed.

| Case | Input or action | Expected result / success criterion | Actual result | Verdict | Implication or next step |
|---|---|---|---|---|---|
| **Typical 1** (sample trip, full flow) | Default sample text → Extract rules → O'Hare (ORD), 2027, "May 20-27, 2027 (demo default)", "August 10-17, 2027 (demo default)" → Use these rules → Search → Vault: Connect mock vault → Auto-book: approve with defaults → Check for matching fares now → Auto-book the cheapest → View receipt | Complete flow to a clearly simulated receipt. Provenance visible. Results explained rule by rule. Exactly one booking. | **Questions:** origin, year, then outbound and return days. **Provenance:** 16 fields with sources, e.g. `text: under $650,`, `text: one checked bag`, `text: no basic`; Travelers 1 `assumed`. **Results:** 5 match, 2 review, 4 fail. The matches were $518 Atlantic Reach, $528 Demo Air, $532 Shamrock Lines, $612 Demo Air (fixture A) and $617 Atlantic Reach. Review: $537 and $600 ("bag unknown, fare brand unknown"). Fail: $508 and $553 (outbound window), $651 ("$1 over budget"), $708. Each card lists all 11 rules. **Approval:** defaults were cap $650, threshold $625, expiry 2027-01-20. **Booking:** $518 → "Simulated order created". **Receipt:** "SIMULATED - no ticket, no payment", ref `MOCK-AMD-0517CE`, total $518.00, approved cap $650.00, plus a 4-step audit trail. The card then read "Used (one booking made)". | **Pass** | Works end to end. Minor wording issue: the date question read `Is "late May" late 5 - which exact days?`, showing the month as a number. This came from the original code, not the revision. **Fixed after this run:** it now reads `Which exact days do you mean by "late May"?` (verified by re-running the parser; 30/30 tests still pass). |
| **Typical 2** (companion trip) | "Me and my partner from JFK to Lisbon June 3-10, 2027, back June 20-27, 2027, under $1,500, no basic economy" → Extract → Use these rules → Search | Travelers 2 with source "text". Applied to the form. Results priced for 2. | No questions and no warnings. Travelers **2** (`text: Me and my partner`), JFK → LIS, dates and $1,500 all from text. Note shown: "Also sets 2 travelers and economy cabin in the search form". Form: passengers 2. **Results:** 5 match, 1 review, 3 fail. Every card says "total, 2 travelers". Matches: $1,038, $1,070, $1,178, $1,320, $1,458. The $1,008 Lakeshore fare fails on fare brand (basic economy). | **Pass** | Checked bags defaulted to 0 (`assumed`), which is visible but easy to miss. |
| **Challenge** | "Boston to Tokyo next week for 2 people, under $300, nonstop" | Nothing silently dropped: Boston and Tokyo named as unsupported, "next week" flagged with a date question, Travelers 2 extracted, apply blocked until questions are answered. | "Not understood or not supported (3)" lists `"Boston"`, `"Tokyo"` and `"next week"`, each with a reason. Questions: "Boston isn't in the demo catalog… Which supported origin airport…", the same for Tokyo, and `"next week" is a relative date and FlyLow doesn't guess calendar dates. When is the outbound window?`, plus a return question. Travelers 2 (`text: 2 people`), $300 and nonstop (0 stops) were extracted. "Use these rules in the search form" is disabled ("Answer the questions above first."). | **Pass** | Behaviour is right. Minor bug: the JSON error list showed "Use a 3-letter airport code." twice, and React logged a duplicate-key warning in the console (`nl-panel.tsx`, `key={e}`). **Fixed after this run:** duplicate messages are now shown once; not re-checked in the browser. |
| **Invalid (a)** empty text | Clear → Extract rules with an empty box | Clear questions. Nothing applied. | No crash. Five questions: origin, destination, outbound, return, budget. All key fields `missing`. JSON status: "maxPriceUsd must be a number." Apply is disabled. The search form was unchanged (ORD, $650, 1 traveler). | **Pass** | None. |
| **Invalid (b)** limits | On Auto-book (trip max $650), set cap 1000 and threshold 2000, tick consent | Errors explain both problems. Approve disabled. No authority created. | Under the cap: "Spending cap ($1,000) is higher than this trip's max total ($650). Lower the cap to $650 or less…". Under the threshold: "Confirmation threshold ($2,000) is higher than the spending cap ($1,000), so FlyLow would never ask you to confirm. Set it to $1,000 or less." Approve is disabled and not clickable. "No authority granted" is still shown. With cap 650 and threshold 2000, only the threshold error remains, quoting $650. Typing "abc" as the cap gives a format error. Cap equal to threshold is allowed, with a hint that confirmation will never trigger. | **Pass** | None. |
| **Risk (primary)**: repeat purchases | Approve one authority (cap $650 / threshold $625) → book $518 → try the $528 match under the same approval | Second booking impossible (buttons disabled with a reason). Exactly one receipt. | $518 → "Simulated order created", ref `MOCK-AMD-1979A8`. The pill changed to "Used (one booking made)". The card reads "Used: booked MOCK-AMD-1979A8 ($518) … approve a new one to book again." The banner reads "Auto-book buttons are off. This approval was already used for booking MOCK-AMD-1979A8 ($518)." All 5 Auto-book buttons ($518–$617) are disabled with the reason as tooltip; a normal click on $528 could not happen. Re-running "Check for matching fares now" kept them disabled. "Use for monitoring" is disabled on the used authority. The state survived navigation. Vault page: "1 receipt(s)". localStorage: exactly 1 receipt. | **Pass** | Same-offer DUPLICATE and different-offer BLOCK on a used approval are covered by unit tests; the UI makes neither path reachable. **Remaining gap:** see the next row. |
| Risk (follow-up): new approval, same trip | In the same session, approve a **second** authority with the same rules and Auto-book the same $518 offer | Allowed by design (new explicit consent), but ideally with a warning that this trip is already booked | Booked again: "Simulated order created", ref `MOCK-AMD-417CF7`. Two $518 receipts now exist for the **same** offer (`amadeus-sandbox:ORD-DUB:3:1economy`) under two authorities. No warning appeared on the approval form or at booking time. | **Partial** | The idempotency key is `authorityId + offerId`, so it does not catch the same itinerary under a new approval. Next step: warn on approval or booking when a receipt already exists for the same offer or trip. |
| **Risk (secondary)**: policy edit | Approved authority → Edit policy → max total 600 → Apply edit → Keep approval → Apply edit → Yes, clear this approval | A confirm step appears. After confirming: banner shown, booking blocked. | Applying with no change gives "Nothing has changed yet." First Apply shows "Are you sure? Applying this edit will permanently clear this approval…" while the state stays "Active". "Keep approval" leaves it Active. After "Yes, clear this approval": the pill reads "Invalidated by policy edit", and a `role="alert"` banner says "This approval was cleared by a policy edit. You edited the approved policy on … FlyLow can no longer book anything with it." with "Go to the approval form" (which focuses the cap input). The monitor says "Auto-book buttons are off. This approval was cleared by a policy edit." All 5 buttons are disabled and 0 receipts exist. | **Pass** | UX note: the edited value ($600) is not carried into the new approval form, which still shows $650 from the search settings. The user has to change it again on Search. |
| v1 labelling (optional) | Look at the nav, then click "v1 (original)" | Clearly marked as the old version, with a way back | The nav shows a muted dashed pill "v1 (original)" at the far right, with tooltip "The original first prototype (v1), kept for comparison. Not part of the FlyLow v2 flow." `/basic` shows an orange banner "You're viewing the original v1 prototype, kept for comparison. ← Back to FlyLow v2". The 3-step guide shows on Search. | **Pass** | None. |
| Mobile 390px (optional) | Load Search at 390x844 and run the sample parse | No horizontal page scroll. Readable. | Page `scrollWidth` = 390 before and after parsing. The guide and NL panel are readable. | **Partial** | Only the active nav item ("Search") is visible. The other nav links sit in a horizontally scrollable strip with no visible hint. |

### Screenshots (`docs/evidence/`)

For element captures, the sticky header was made non-sticky by the capture script, so it does not cover content. App code was not changed.

| File | Shows |
|---|---|
| [t1-1-nl-questions.png](docs/evidence/t1-1-nl-questions.png) | Typical 1: parser questions (late-May and mid-August day options) and the provenance table |
| [t1-2-provenance-applied.png](docs/evidence/t1-2-provenance-applied.png) | Typical 1: all values with sources, valid JSON, "Applied to the form" |
| [t1-3-results.png](docs/evidence/t1-3-results.png) | Typical 1: 5 match / 2 review / 4 fail, with rule-by-rule details of the $518 match |
| [t1-4-approved-matches.png](docs/evidence/t1-4-approved-matches.png) | Typical 1: active authority and the 5 matching fares with Auto-book buttons |
| [t1-5-receipt.png](docs/evidence/t1-5-receipt.png) | Typical 1: simulated receipt and audit trail |
| [t2-1-companion-extracted.png](docs/evidence/t2-1-companion-extracted.png) | Typical 2: Travelers 2 from "Me and my partner" |
| [t2-2-results-2-travelers.png](docs/evidence/t2-2-results-2-travelers.png) | Typical 2: results priced "total, 2 travelers" |
| [challenge-boston-tokyo.png](docs/evidence/challenge-boston-tokyo.png) | Challenge: not-understood list, questions, Travelers 2, apply disabled |
| [invalid-1-empty-text.png](docs/evidence/invalid-1-empty-text.png) | Invalid (a): empty input gives questions, apply disabled |
| [invalid-2-cap-threshold-errors.png](docs/evidence/invalid-2-cap-threshold-errors.png) | Invalid (b): live cap and threshold errors, Approve disabled |
| [risk-1-used-buttons-off.png](docs/evidence/risk-1-used-buttons-off.png) | Risk: "Used (one booking made)" card, "Auto-book buttons are off." notice, all buttons disabled |
| [risk2-1-edit-confirm-step.png](docs/evidence/risk2-1-edit-confirm-step.png) | Risk (secondary): "Are you sure?" confirm step |
| [risk2-2-cleared-banner.png](docs/evidence/risk2-2-cleared-banner.png) | Risk (secondary): "cleared by a policy edit" alert banner and blocked buttons |
| [search-guide-and-nav.png](docs/evidence/search-guide-and-nav.png) | 3-step guide and the "v1 (original)" nav pill |
| [v1-banner.png](docs/evidence/v1-banner.png) | `/basic` comparison banner with "← Back to FlyLow v2" |
| [mobile-390-search.png](docs/evidence/mobile-390-search.png) | Search page at 390px |

### Automated checks

| Check | Result |
|---|---|
| `pnpm --filter @workspace/flylow typecheck` (`tsc --noEmit`) | Exit 0, no errors |
| Unit tests (`v2`, `assignment`, `revision-authority`, `revision-parser`), bundled with esbuild and run with `node --test` | **30/30 pass**, 0 fail |

---

## 5. Before-and-after comparison (same inputs)

| Input | Before (original commit `b81cb38`, lib-level run) | After (this revision, in the browser) | Did the revision help? |
|---|---|---|---|
| One $650 approval (cap $650 / threshold $625). Book $518, then try $528. | Both **BOOKED**: `MOCK-AMD-8E8825` ($518) and `DEMO-8EF080` ($528), $1,046 total. All 5 matches could be booked, **$2,807** under one approval. | $518 BOOKED (`MOCK-AMD-1979A8`). The authority became "Used (one booking made)". The $528 button and every other Auto-book button were disabled with "This approval was already used for booking MOCK-AMD-1979A8 ($518)". **1 receipt.** The engine also BLOCKs the call directly (unit test). | **Yes.** Repeat purchases under one approval are no longer possible. Residual risk: a *new* approval can re-book the same trip (section 4). |
| "Boston to Tokyo next week for 2 people, under $300, nonstop" | No traveler field. Boston, Tokyo and "next week" never mentioned. Generic origin, destination and date questions only. "2 people" silently dropped. | Travelers **2** (`text: 2 people`). "Not understood or not supported (3)" names Boston, Tokyo and "next week" with reasons. The questions name Boston and Tokyo and explain the relative date. Apply is blocked until they are answered. | **Yes.** Nothing in the request is silently dropped any more. The user sees exactly what was and was not used. |
| Cap $1,000 / threshold $2,000 against a $650 trip | Accepted (`ok: true`). Confirmation could never trigger. A single booking was still held to $650 by the policy budget rule. | Rejected live with two specific errors. Approve disabled. No authority created. | **Yes.** The inconsistent configuration can no longer be approved. |

---

## 6. Repeat runs

The parser is deterministic: there is no live generative model, so the same input always produces the same draft. The "run 3 times" requirement for generative output therefore does not strictly apply. As a check, the challenge input ("Boston to Tokyo next week for 2 people, under $300, nonstop") was run **3 times in the browser, each in a fresh context**. The warnings list, questions, extracted fields, apply-button state and travelers note were **identical in all 3 runs** (compared programmatically). The unit test "relative-date and unsupported-city questions can be answered and parsing stays deterministic" also checks this.

---

## 7. What does the evidence tell you?

**What works.**
- The central loop works end to end in a real browser: free text → checkable rules with provenance → explained results → explicit, limited approval → one simulated booking → receipt.
- The revision's main risk fix holds. One approval now produces at most one booking. Inconsistent limits cannot be approved. A policy edit visibly and permanently clears an approval.
- The parser no longer drops input silently. Unsupported cities, relative dates and extra requirements (seat, refund, pet, first class, one way, all checked in a browser probe) are listed. Traveler counts in several phrasings ("2 people", "Me and my partner", "Family of 4") reach the search form and the prices.

**What is still unreliable or untested.**
- The parser only knows a keyword list. Anything it does not know to look for is neither used nor flagged, although the UI says so.
- All state is in browser localStorage.
- Prices and providers are synthetic.
- No real users have tried the revised flow; every run here was scripted by the developer side.

**Do the results support the claimed value?** Yes, within these limits: the AI step turns vague intent into rules a person can verify, and it does not grant authority itself.

**Next tests.**
- Short task-based sessions with 3–5 target users: can they find and act on the not-understood list, and do they understand "used" and "cleared"?
- A larger set of paraphrased requests, to measure keyword coverage.
- A check for duplicate bookings across approvals.

---

## 8. Risk response

**Who is affected.** A traveler who delegates a purchase decision to FlyLow.

**What could go wrong.**
- The tool makes repeat or out-of-limit purchases. The original prototype allowed every matching fare to be booked under one $650 approval: $2,807 across five bookings.
- The user approves rules that do not match their intent, because part of the request was silently dropped (for example "2 people").

This is the course theme of **over-reliance on AI and loss of user control**: the user should own each purchase decision, not discover after the fact what was done on their behalf.

**What changed.**
- Approvals are single-use. The UI disables Auto-book buttons with a reason, and the engine blocks any further booking.
- The cap must be at or below the trip max, and the confirmation threshold at or below the cap. Errors are live, and Approve stays disabled until they are fixed.
- Invalidation is explicit: a policy edit needs confirmation and leaves an alert banner.
- A not-understood list means the user sees what the parser did not use before applying anything.

These safeguards are implemented and enforced in the prototype logic. **The purchases they guard are simulated.**

**What risk remains.**
- Enforcement is local, in the browser and localStorage. It is not a security boundary: anyone with devtools can edit state.
- A user can approve a new authority each time. In testing, a second approval re-booked the **same** $518 offer with no warning.
- A keyword parser can miss things it does not know to flag.
- The confirmation threshold can still be set equal to the cap. The UI then warns that confirmation will never trigger, but allows it.

---

## 9. Remaining limitations, ranked by effect on the central task

1. **Narrow language coverage.** A rule-based parser over a finite keyword list, not an LLM. Requests outside its vocabulary need manual form edits. This limits the "describe it once" promise most.
2. **Synthetic catalog.** Only 3 origins and 7 destinations, with generated prices. Results show the logic, not real fares or availability.
3. **No cross-approval duplicate check.** A new approval can re-book an itinerary that already has a receipt, with no warning.
4. **Local-only enforcement and storage.** Approvals and receipts live in one browser and are not tamper-proof.
5. **Smaller UX issues found in this run:**
   - (fixed after the run) the month was shown as a number in date questions ("late 5");
   - (fixed after the run) a duplicate JSON error line and React key warning for an empty origin and destination;
   - an edited max total is not carried into the new approval form;
   - the mobile nav hides links in a strip with no visible scroll hint;
   - checked bags default to 0 (`assumed`) when not mentioned.
6. **No user testing** of the revised flow.

**Next priorities.**
1. Warn or block when a receipt already exists for the same offer or trip, even under a new approval.
2. Run a small user study on the parse → approve flow. In the same pass, build a paraphrase test set to measure parser coverage before deciding whether to add an LLM (with the rule-based layer kept as the auditable check).
3. Fix the remaining small UX issues above, especially carrying edited values forward and the mobile nav.

---

## 10. How to reproduce

On Windows in this workspace, `pnpm` was run as `npx pnpm@10`, with `NODE_PATH` pointing at a local folder of Windows native binaries. In Git Bash also set `MSYS_NO_PATHCONV=1`.

```sh
# from the repo root
npx pnpm@10 install
PORT=5173 BASE_PATH=/ npx pnpm@10 --filter @workspace/flylow dev     # open http://localhost:5173/

# typecheck
npx pnpm@10 --filter @workspace/flylow typecheck

# unit tests (expected: 30/30 pass)
npx pnpm@10 --filter @workspace/api-server exec esbuild \
  ../../artifacts/flylow/src/lib/v2.test.ts ../../artifacts/flylow/src/lib/assignment.test.ts \
  ../../artifacts/flylow/src/lib/revision-authority.test.ts ../../artifacts/flylow/src/lib/revision-parser.test.ts \
  --bundle --platform=node --format=esm --outdir=../../.eval-tests   # exec runs inside artifacts/api-server
node --test .eval-tests/*.js                                         # from the repo root
```

**Manual browser steps.**
- **Typical 1:**
  1. Search → Extract rules (sample text) → O'Hare (ORD) → Use demo default 2027 (confirm) → May 20-27, 2027 (demo default) → August 10-17, 2027 (demo default) → Use these rules in the search form → Search flights.
  2. Vault → Connect mock vault.
  3. Auto-book → tick consent → Approve auto-book authority → Check for matching fares now → Auto-book ($518) → View receipt and audit log.
- **Risk:** after step 3 above, every Auto-book button is disabled and the notice "Auto-book buttons are off." is shown.
- **Risk (secondary):** on an active authority, Edit policy → change Max total → Apply edit → Yes, clear this approval.

Booking references (`MOCK-AMD-…`) are random per run. Prices are deterministic.
