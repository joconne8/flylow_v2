# FlyLow v2

**Describe the trip once. Search, track, and simulate booking only inside your approved rules.**

FlyLow is a coursework prototype for a flight marketplace with constrained booking. It expands the original policy evaluator into a complete browser experience.

**Intended user:** flexible, price-sensitive travelers who want fares bought only inside rules they set themselves: route, date windows, an all-in budget, bags, fare type, stops and layovers.

All flights, providers, notifications, vault references, and purchases are simulated. No ticket is issued, no payment is taken, and no airline is contacted.

**Final project (December 3, 2026):** [Final PRD](prd-final.md) · [Implementation and ethics write-up](implementation-ethics.md) · [AI-use disclosure](ai-use-disclosure.md) · [Demo Video](#demo-video)

## Live prototype

- **FlyLow v2:** https://fly-low-assignment-2.replit.app
- **v1 (original) policy-gate prototype:** https://fly-low-assignment-2.replit.app/basic

**Access:** no login or API keys. Open the link in any modern browser. All data (trackers, approvals, receipts, logs) is stored in your own browser's localStorage and does not sync between devices. Use only sample information. Never enter real passwords, card numbers, or passport data.

> **Deployment note:** the live link was redeployed from this revision (see [AI-use disclosure, Verification](ai-use-disclosure.md#5-verification)). The final project submits this checkpoint prototype unchanged.

## Demo Video

Google Drive link: [demo-draft video](https://drive.google.com/file/d/1BUc1F7Vy_UpLOcxzD07cT6TtUVQ7fOj2/view?usp=sharing) (viewing access granted to the course instructor and TA)

This is the checkpoint walkthrough, reused for the final submission. It shows the user and problem, the central task, what is simulated, and a remaining limitation.

## What's new in this revision

1. **One approval = one booking, with limits that agree.** An auto-book approval now covers a single simulated booking. Approval is rejected while typing if the spending cap is above the trip's max total or the confirmation threshold is above the cap.
2. **The parser says what it did not use.** A "Not understood / not supported" list flags unsupported cities, relative dates, one-way, non-USD or per-person budgets, first class, child fares, and amenities such as seats, refunds, pets and Wi-Fi. Traveler count ("2 people", "me and my wife") and cabin (business, premium) are now extracted.
3. **Clearer invalidation and onboarding.** "Apply edit" asks for confirmation, then shows a banner explaining that the approval was cleared, with a link back to the approval form. Disabled buttons give their reason. Search has a three-step "Where to start" guide. The original prototype is now labelled **v1 (original)**.

Full details, peer-feedback response, five-case evaluation, before/after comparison, risk response, limitations and next priorities: **[revision.md](revision.md)**.

## Submission documents

| Document | Contents |
| --- | --- |
| [Final PRD](prd-final.md) | Final product requirements: user and problem, central journey, feature status (functional / simulated / manual / partial / planned), AI role, implementation, evidence and decisions, limitations and next priorities |
| [Implementation and ethics write-up](implementation-ethics.md) | Product judgment, building with AI, two risks, safeguards and what remains, entrepreneurial learning, two course concepts |
| [Revision documentation](revision.md) | Priority improvements, response to peer feedback, five test cases, before-and-after comparison, interpretation, risk response, remaining limitations, next priorities |
| [AI-use disclosure](ai-use-disclosure.md) | Tools used, development assistance, representative prompts, human judgment, verification, AI inside the product, and an update for the final write-ups and pitch |
| [Evidence screenshots](docs/evidence/) | Before (original commit `b81cb38`) and after screenshots from the browser walkthrough |
| Code and assets | This repository: the app is in [`artifacts/flylow/`](artifacts/flylow/), and the logic and tests are in [`artifacts/flylow/src/lib/`](artifacts/flylow/src/lib/) |

Repository: https://github.com/joconne8/flylow_v2

## What's built

| Route | Working functionality |
| --- | --- |
| `/` or `/search` | Three-step guide. Airport search with exact or flexible dates, travelers, cabin, budget, bags, stops, layover and airline filters, and sorting. Transparent prompt extraction into editable, validated JSON, with a "Not understood" list |
| `/results` | Generated synthetic offers with match/fail/review badges, rule-by-rule details, price tracking, and authority setup |
| `/tracker` | Saved searches, manual offer checks, check history, mock email/SMS/push preferences, and in-app demo notifications |
| `/autobook` | Explicit **single-use** authority approval with expiry, spending cap (at or below the trip's max total) and confirmation threshold (at or below the cap). Fixed traveler/cabin/airline scope. Revocation. Confirmed policy-edit invalidation with a banner. Repricing scenarios and audit logs |
| `/vault` | Connect or disconnect a fictional traveler and payment profile using fake references; no sensitive data is entered |
| `/receipt/:id` | Saved simulated receipt with pricing and the decision audit trail |
| `/basic` | **v1 (original)**: the separate four-step policy-gate prototype, kept for comparison. It is reached from the dashed "v1 (original)" link in the header and has a banner linking back to v2 |

## Demo walkthrough

1. On Search, follow the three-step guide. Extract rules from the sample sentence, answer the Chicago airport and year questions, and check the "Not understood" list and where each value came from. Or search the defaults directly: ORD to DUB round trip, outbound May 20-27, 2027, return August 10-17, 2027, $650 all-in, one economy traveler, one checked bag.
2. Inspect fixture A ($612, match), B ($651, fails the cap), and C ($600, unknown fare brand and bag allowance, needs review).
3. Track the search, open Track, and click **Check offers now** to record a local sample and a mock notification. Nothing runs in the background.
4. Connect the fictional profile in Vault.
5. Open Auto-book and review the exact policy and the traveler/cabin/airline scope. Set a future expiry, a spending cap and a confirmation threshold. Invalid limits show an error right away. Then explicitly approve **one booking**.
6. Check for matching fares and simulate booking. Use the repricing controls to test an unchanged fare, a fare above the cap, or missing baggage/fare information.
7. For a fare above the confirmation threshold, explicitly confirm. The app reprices and validates again before creating a receipt.
8. After one booking, the approval shows **Used** with a link to its receipt, and the Auto-book buttons are disabled with the reason. Approve a new authority to book again.
9. To see invalidation, use **Edit policy**, change the max total, click **Apply edit**, then confirm. A banner explains that the approval was cleared and links back to the approval form.

An approved authority is a snapshot. Changing the general search creates a new draft; it does not change an existing authority. Editing an authority's policy permanently clears it, and a new approval is required.

## AI and provider transparency

The natural-language feature is a **deterministic rule-based parser, not a live LLM**. It recognises:

- the disclosed airport vocabulary
- month/day windows
- budget, bags and restrictions
- traveler count: "2 people", "for two", "me and my wife", "family of four", counted kids
- cabin: business, premium economy

Every value shows where it came from (text, your answer, assumed, or missing). Ambiguous Chicago airports, vague or relative dates, missing years, and out-of-range traveler counts trigger a clarification question. Phrases it recognises but cannot use appear in a **Not understood / not supported** list so nothing is silently dropped. Examples: unsupported cities such as Boston or Tokyo, "next week", one-way, euros, per-person budgets, first class, child fares, seats, refunds, pets, Wi-Fi, lounges, meals. Travelers and cabin are applied to the search form, not the policy JSON. Parsing never grants booking permission.

`FlightProvider` exposes `searchFlights`, `priceOffer`, and `createOrder`. `DemoProvider`, `AmadeusSandboxProvider`, and `DuffelSandboxProvider` implement those methods with local synthetic data. The Amadeus/Duffel names only show where real provider adapters would plug in: **they are MOCK adapters, not connected to either supplier's sandbox or production API**.

The finite catalog covers origins ORD, MDW, and JFK and destinations DUB, LHR, CDG, AMS, FRA, MAD, and LIS. "Anywhere" and "Europe" expand to the same seven destinations. Prices are generated demo values, not market information.

Email, SMS, and push preferences produce only local in-app notification examples. No messages are sent. The mock vault uses the fictional Demo Traveler and a "Visa ending 4242" display label, not an actual card number or token.

How AI tools were used to *build* FlyLow is covered separately in the [AI-use disclosure](ai-use-disclosure.md).

## Booking guardrails

- A validated policy and explicit approval are required. Parsing or searching never grants authority on its own.
- **Single-use approval:** one approval produces at most one simulated booking. Stored receipts are the source of truth, and a second booking under the same approval is blocked before any provider call.
- **Consistent limits:** spending cap ≤ the trip's max total, and confirmation threshold ≤ spending cap (equal is allowed), checked both while typing and when the authority is created.
- The approved route, dates, rules and traveler/cabin/airline scope cannot be changed.
- The authority must be enabled, unrevoked, unexpired and unused, and the mock vault must be connected.
- All-in USD price, baggage, fare, dates, transfers, stops and layovers are rechecked after repricing.
- Missing fare or baggage details require review instead of an optimistic booking.
- Fares above the approved threshold need confirmation, followed by another reprice and gate check.
- Unavailable fares, inconsistent provider responses, or stale confirmed totals cannot create a successful receipt.
- Policy edits need explicit confirmation and permanently invalidate the authority. Blocked buttons are disabled and say why.
- A deterministic idempotency key suppresses duplicate receipts.
- A local audit log is saved, and simulated receipts are clearly marked.

Local integrity checks are defensive demo protections, not a security boundary. A real service would enforce authorization, policy integrity, single use and idempotency on a trusted server.

## Testing

**Automated checks:** all **30** automated logic tests pass:

| Test file | Tests |
| --- | --- |
| `assignment.test.ts` (legacy policy modules) | 6 |
| `v2.test.ts` | 9 |
| `revision-authority.test.ts` (new) | 6 |
| `revision-parser.test.ts` (new) | 9 |

The frontend TypeScript typecheck and production build also pass. The five-case evaluation, before/after comparison and browser walkthrough for this revision are in **[revision.md](revision.md)**, with screenshots in [docs/evidence/](docs/evidence/).

Reproduce (Linux/Replit shell):

```sh
pnpm --filter @workspace/flylow typecheck
pnpm --filter @workspace/api-server exec esbuild \
  ../../artifacts/flylow/src/lib/v2.test.ts \
  ../../artifacts/flylow/src/lib/assignment.test.ts \
  ../../artifacts/flylow/src/lib/revision-authority.test.ts \
  ../../artifacts/flylow/src/lib/revision-parser.test.ts \
  --bundle --platform=node --format=esm --outdir=/tmp/flylow-v2-tests
node --test /tmp/flylow-v2-tests/*.js
```

The six `assignment.test.ts` tests cover the legacy policy modules used by v1, including its original canned request parser. The v2 app uses the separate rule-based parser covered by the other files.

New coverage in this revision:

- **Authority:** a second offer is blocked under a used approval, and an approval marked used is blocked even with no receipts. Booking the same offer twice still returns DUPLICATE. Cap/threshold limits are enforced, with equal values allowed. State precedence is checked. Saved authorities round-trip, and older ones without `usedAt` still load.
- **Parser:** the peer case "Boston to Tokyo next week for 2 people" is flagged instead of silently dropped, and the default example keeps its questions. Traveler phrases are recognised, including kids with a fare warning. Cabin is extracted, with first class flagged. One-way, relative-date and feature warnings appear. Empty input is handled. Travelers and cabin carry into the form, and answers stay deterministic.

### Previous milestone testing

A browser walkthrough of the previous build (October 14, 2026, fresh isolated browser context, no application console errors) passed all three cases:

- **Typical:** fixture A booked at $612 after the confirmation step. The tracker, notification and receipt survived a reload.
- **Challenge:** a risen $657 fare was rejected with no receipt, and duplicate suppression returned the existing receipt.
- **Invalid/incomplete:** a missing-bag/fare reprice required review, an edited authority blocked purchase, and an empty or negative budget showed validation errors.

The fixture, clarification, disclosure and 390px-viewport checks also passed. One caveat from that milestone, "offer buttons can remain visually enabled after authority invalidation", **is fixed in this revision**: the buttons are now disabled and show the reason.

## Known limitations

1. **Limited keyword coverage.** The parser is rule-based with a short, disclosed vocabulary. The "Not understood" list catches a fixed set of phrases, so wording outside it can still be missed, and the panel says so. There are no live travel or AI services: no real availability, tickets, payments, or notification delivery.
2. **Browser-local enforcement is not a security boundary.** Trackers, authorities, receipts and logs use localStorage. There are no user accounts, multi-device sync, server-side enforcement, or continuous background monitoring. Clearing browser storage removes saved demo data, and single-use and integrity checks run in the browser.
3. **Synthetic, restricted catalog.** Round-trip USD searches only, three origins and seven destinations, generated prices, fictional profiles, and no child fares, real cancellations/refunds, or supplier credential vault. Passing prototype guardrails does not mean the app is ready for real bookings.

See [revision.md](revision.md) for remaining limitations ranked by their effect on the central task.

## Proposed changes (not built)

**None of these are in the submitted prototype.** The live app, the demo video, the [final PRD](prd-final.md) and the [implementation and ethics write-up](implementation-ethics.md) all describe the checkpoint build. These are the changes I would make next, in priority order. They expand on the [PRD's next priorities](prd-final.md#7-limitations-and-next-priorities).

1. **Warn before booking the same flight twice.** Today a brand-new approval can book a flight that already has a receipt, with no warning. Before any auto-book, FlyLow would check existing receipts for the same offer or trip and block the booking until the user confirms it is intended. An optional total spending cap across all approvals would sit on top of that. This closes the overspending risk that peer testing found.
2. **Make the tracker run by itself.** Tracking is currently manual ("Check offers now"). A simulated timer with simulated price movement would let the agent check on its own and auto-book when a fare drops, still inside the approved cap, threshold and expiry. That would let me test how much users trust an agent acting while they are away, which is the over-reliance question in the write-up.
3. **Test the parser before adding an LLM.** First build a paraphrase test set of 30 to 50 ways to describe the same trip, including the phrasings that fail today (for example "Boston" and "next week"), and score the rule-based parser on it. Only then try an LLM behind the same confirmation screen. It would only fill the form, show where each value came from, and never grant booking authority. The rule layer would remain as the auditable check and the fallback. The trade-offs are API cost and sending trip details to a model provider.
4. **Replace one mock with a sanctioned data source.** Swap one mock adapter for a booking API sandbox (for example, Duffel's test mode, subject to its current terms). This would test the finding that live fare data is hard to obtain, rather than only stating it, and it is the first step toward the sanctioned booking partner described in the PRD.

The consent design (single-use authority with a cap, expiry, confirmation threshold, repricing and an audit receipt) would stay as it is. It is the part the evidence supports most.

## Run locally

Use Node.js 24 and pnpm:

```sh
pnpm install
PORT=3000 BASE_PATH=/ pnpm --filter @workspace/flylow dev
```

Open `http://localhost:3000`. On Replit, the configured FlyLow workflow supplies the port and base path automatically.

Build and serve the frontend:

```sh
PORT=3000 BASE_PATH=/ pnpm --filter @workspace/flylow build
PORT=3000 BASE_PATH=/ pnpm --filter @workspace/flylow serve
```

No API keys or database are required. The workspace contains unused backend/shared scaffolding, but FlyLow v2 itself runs entirely in the browser.

### Running on Windows

`pnpm-workspace.yaml` excludes the native binaries for non-Linux platforms, including the Windows builds of rollup, lightningcss, the Tailwind oxide engine and esbuild. This keeps the Replit (Linux) install small and does not affect it. Local builds and tests on Windows will fail until those packages are present. Either install the matching optional Windows binaries locally (for example `@rollup/rollup-win32-x64-msvc`, `lightningcss-win32-x64-msvc`, `@tailwindcss/oxide-win32-x64-msvc`, `@esbuild/win32-x64`) without committing lockfile changes, or run on Linux, WSL or Replit. The `PORT=... BASE_PATH=...` prefix in the commands above is POSIX shell syntax; in PowerShell, set `$env:PORT` and `$env:BASE_PATH` first.

## AI-assisted development

Earlier milestones were built with Replit Agent and Replit's design and testing assistants. In this revision I used Claude Code (Anthropic) to assist in generating the code changes, with help on testing and writing. All of this is separate from the rule-based "AI" feature inside FlyLow. Details, representative prompts, human judgment and verification are in the **[AI-use disclosure](ai-use-disclosure.md)**.

For the final project I also used Claude Code to help draft the final PRD and the implementation and ethics write-up from my existing documents and notes, and to help with the pitch script and slide text. See section 7 of the disclosure.

## Final project submission (Build, Evaluate, and Defend)

- Final PRD: [prd-final.md](prd-final.md)
- Implementation and ethics write-up: [implementation-ethics.md](implementation-ethics.md)
- Prototype, code and assets: the checkpoint prototype, unchanged. Live at https://fly-low-assignment-2.replit.app (v1 original: https://fly-low-assignment-2.replit.app/basic). Code in [`artifacts/flylow/`](artifacts/flylow/)
- Tests and feedback: [five-case evaluation](revision.md#4-evaluation), [peer-feedback response](revision.md#3-response-to-peer-feedback), [before-and-after comparison](revision.md#5-before-and-after-comparison-same-inputs), [risk response](revision.md#8-risk-response), [evidence screenshots](docs/evidence/)
- AI-use disclosure: [ai-use-disclosure.md](ai-use-disclosure.md) (section 7 covers the final write-ups and pitch)
- Demo video: see [Demo Video](#demo-video)
- Individual slide: in the shared class deck

## Assignment submission (Project Prototype Revision)

- Public code repository: https://github.com/joconne8/flylow_v2
- Published Replit prototype: https://fly-low-assignment-2.replit.app (v1 original: https://fly-low-assignment-2.replit.app/basic). Redeployed from this revision.
- Revision documentation: [revision.md](revision.md) · AI-use disclosure: [ai-use-disclosure.md](ai-use-disclosure.md)
- Demo video: see [Demo Video](#demo-video) (Google Drive link with viewing access for the course instructor and TA)

**Canvas submission:** the GitHub repository link plus the draft demo video file uploaded directly to Canvas, in the same assignment submission. Before submitting, open the repository in a private window and confirm that the README links work, the prototype opens, and the Drive video is viewable.
