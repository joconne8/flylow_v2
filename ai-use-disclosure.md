# AI-Use Disclosure: FlyLow v2 (Project Prototype Revision)

This disclosure covers how AI tools were used to build and revise FlyLow v2, and, separately, the "AI" feature inside the product. It builds on the AI-use record started in Problem Framing. Prompt excerpts have had credentials and private information removed; none were present in the originals.

Related: [README](README.md) · [Revision documentation](revision.md) · [Evidence screenshots](docs/evidence/)

## 1. Tools used

| Milestone | Tool | Role |
| --- | --- | --- |
| Earlier milestones (Problem Framing, first prototype, FlyLow v2 build) | **Replit Agent**, plus Replit's specialized design and testing assistants | Implemented the original `/basic` policy-gate prototype and the expanded v2 app, its tests, and the first README |
| This revision | **Claude Code** (Anthropic, model **Claude Opus 5.5**), running in VS Code | Planned the revision and split the work among sub-agents, listed below |

Claude Code sub-agents used in this revision:

1. **Authority hardening.** Auto-book authority logic and the Auto-book page UI.
2. **Parser and search clarity.** Rule-based parser extensions, the Search-page guide, and v1 relabelling.
3. **Before-evidence reproduction.** Reproduced peer-reported issues against the original commit (`b81cb38`) so the before/after comparison uses real observed behaviour.
4. **Browser walkthrough.** Drove the app with Playwright and Microsoft Edge, captured screenshots, and drafted `revision.md`.
5. **Documentation.** Drafted this disclosure and the README update.

## 2. Development assistance

All application changes in this revision were AI-drafted and then reviewed. Nine source files changed (about 490 lines added, 65 removed) and two test files were added:

| Area | What AI produced | Files |
| --- | --- | --- |
| **Code: authority** | Single-use approvals (`usedAt` / `usedReceiptId`, a new `used` state). `runPurchase` checks the stored receipts and blocks a second booking under the same approval before any provider call. Shared `limitErrors` rule: spending cap must be at or below the trip's max total, and the confirmation threshold at or below the cap. Older saved authorities without `usedAt` still load | `lib/authority.ts`, `lib/store.ts` |
| **Code: Auto-book UI** | Live limit errors under the inputs. Approve stays disabled until the limits are valid. "Apply edit" now needs a second click to confirm. An invalidation banner links back to the approval form. A "Used: booked …" line links to the receipt. Auto-book and confirm buttons are disabled and give the reason | `pages/autobook.tsx` |
| **Code: parser** | Traveler counts ("2 people", "for two", "me and my wife", "family of four", kids) and cabin (business, premium) are extracted with provenance. A **Not understood / not supported** warnings list covers unsupported cities, relative dates, one-way, non-USD or per-person budgets, first class, child fares, and seat, refund, pet, Wi-Fi, lounge, meal and assistance requests. New clarification inputs accept a traveler count or a date range. Travelers and cabin are applied to the search form without being added to the policy JSON | `lib/nlParse.ts`, `components/nl-panel.tsx`, `lib/results.ts` |
| **Design** | A three-step "Where to start" guide on Search. The `/basic` nav item became a separate "v1 (original)" link with a tooltip, and the v1 page got a "Back to FlyLow v2" banner | `pages/search.tsx`, `components/shell.tsx`, `pages/basic.tsx` |
| **Debugging** | Before changing anything, reproduced on `b81cb38` the problems this revision targets. Examples: a second booking under one approval, limits that didn't agree, phrases the parser dropped without saying so, and offer buttons that still looked enabled after invalidation | n/a (evidence in `revision.md`) |
| **Testing** | **15 new unit tests**: 6 authority (`revision-authority.test.ts`) and 9 parser (`revision-parser.test.ts`). The suite is now **30/30 passing**. Frontend TypeScript typecheck and production build pass. Browser walkthrough with screenshots | `lib/revision-*.test.ts`, `docs/evidence/` |
| **Writing** | First drafts of `revision.md`, this disclosure, and the README update | docs |

## 3. Representative prompts

**Prompt 1: top-level instruction to Claude Code** (from the student; typos lightly cleaned):

> "Look at the assignment for the genai class improving on this repo https://github.com/joconne8/flylow_v2. Assess the feedback and then recreate the demo with the changes intact. Create a script for the demo video that I will produce. Break tasks down into subagents."

- *Produced:* a triage of the peer feedback (acted on / adapted / deferred), a plan with three priority changes (single-use approval with consistent limits, a parser that reports what it didn't use, clearer invalidation and onboarding), and the parallel sub-agent breakdown in Section 1.
- *Changed afterwards:* see the human-judgment section; the student reviewed the triage and priorities.

**Prompt 2: excerpt of the sub-agent brief for authority hardening:**

> "One approval = at most one simulated booking. Enforce it in runPurchase from receipts (the source of truth)… reject: spending cap > policy.budgetCents… and confirmation threshold > spending cap… Make 'Apply edit' a two-step confirm…"

- *Produced:* single-use authorities, live limit errors, the confirm-then-banner invalidation flow, and 6 tests.
- *Changed afterwards:* the agent chose to **disable** the Auto-book buttons after one booking, with the reason shown, instead of letting a second click run and show a "Blocked" result. That was kept as a design decision and documented. One consequence is that the duplicate-suppression path is now covered by unit tests, not a UI click.

**Prompt 3: excerpt of the parser brief:**

> "Recognise counts like '2 people', 'for two', 'me and my wife'… A visible 'Not understood / not supported' list so nothing is silently dropped…"

- *Produced:* traveler and cabin extraction with provenance, the warnings list, the three-step guide, the v1 relabel, and 9 tests.
- *Changed afterwards:* the agent's first draft of a test expected the wrong set of clarification questions. After checking what the parser actually returned, the **test** was fixed; the parser was correct.

**Other corrections to AI output in this revision:**

- During local setup, the AI ran `pnpm install`, which rewrote `pnpm-lock.yaml` and dropped a Replit-only `artifacts/mockup-sandbox` entry. That change was **reverted**, so the lockfile is unchanged from the original and the Replit deployment install still works.

## 4. Human judgment

> **[STUDENT TO COMPLETE]** The assignment requires at least one AI suggestion that *you* rejected, corrected, or substantially revised, and why, in your own words. The AI agents cannot report your judgement for you. Replace this block with one to three short entries.

Candidate decisions to review (pick the ones you actually made, or describe others; delete the rest):

- **Deferring a live LLM parser.** The plan kept the parser rule-based and treated an LLM parser as future work. Did you agree, push back, or decide this yourself? Why?
- **Single use vs. N bookings.** One approval now covers exactly one booking. Is that the right default for your intended user, or would you prefer an approval that covers N bookings or a total spend?
- **Travelers and cabin outside the policy JSON.** The parser sets them on the search form, not in the approved policy JSON. Would you keep that split, or make them policy fields?
- **Demo-date "(confirm)" defaults.** When no dates are recognised, the parser offers "Use demo window May 20-27, 2027 (confirm)". Is a demo default acceptable here, or does it nudge users toward dates they did not ask for?

> **[STUDENT TO COMPLETE]** *Decision:* … *What the AI suggested:* … *What I did instead / why:* …

## 5. Verification

How AI-generated work was checked:

- **Automated tests:** 30/30 passing (6 original assignment, 9 v2, 6 new authority, 9 new parser). The reproduce command is in the [README](README.md#testing).
- **TypeScript typecheck** and **production build** of the frontend both pass.
- **Before evidence:** the peer-reported issues were reproduced on the original commit `b81cb38` before the fixes, then re-checked after.
- **Browser walkthrough:** Playwright with Microsoft Edge, with screenshots in `docs/evidence/`. Results and the five evaluation cases are in [revision.md](revision.md).
- **Review of diffs:** the orchestrating agent checked `git status`/`git diff --stat` after the sub-agents finished, which is how the unintended lockfile change was caught and reverted. It line-reviewed the safety-critical logic diffs (`authority.ts`, `store.ts`, `results.ts`, and the point in `autobook.tsx` where an approval is marked used). The parser and UI diffs were checked by tests, a regression comparison against the original parser, and the browser walkthrough, not by a line-by-line read. **[STUDENT TO COMPLETE]** Confirm your own review of the diff, especially `nlParse.ts`.

What still needs checking:

- **[STUDENT TO COMPLETE]** Your own manual run-through of the central flow on the **redeployed** Replit app.
- That the Replit deployment builds and installs cleanly with the unchanged `pnpm-lock.yaml`.
- Testing with real users. All evaluation so far is AI-run or by the developer.
- Parser keyword coverage. The warnings list catches a fixed set of phrases. Wording outside that set (other cities, unusual traveler phrasing, other amenities) can still be missed, and the panel says so.

## 6. AI inside the product

| | |
| --- | --- |
| **Task** | Turn a plain-language trip request into an editable, validated search policy draft, without booking authority |
| **Inputs** | Free text typed by the user, plus their answers to clarification questions |
| **Outputs** | A policy JSON draft (route, date windows, all-in USD max, bags, fare/stop/layover rules). A field-by-field table showing where each value came from (text / answer / assumed / missing). Clarification questions. A "Not understood / not supported" list. Traveler count and cabin for the search form |
| **Implementation status** | **Functional, but rule-based and deterministic. It is not an LLM.** Same input gives the same output. Flight data, providers (including the Amadeus/Duffel-named mock adapters), notifications, the vault, payments, and bookings are all **simulated** |
| **Planned** | An LLM-backed parser. It would still feed the same editable draft, the same validation, and the same explicit approval step |
| **Boundary** | Parsing never grants booking authority. Only an explicit, single-use, time-limited approval on the Auto-book page can lead to a simulated booking, and the purchase gate checks the policy again after repricing |
