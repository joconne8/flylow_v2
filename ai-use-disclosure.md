# AI-Use Disclosure: FlyLow v2 (Project Prototype Revision)

This builds on the AI-use record I started in Problem Framing. No credentials or private information appear in the prompts below.

Related: [README](README.md) · [Revision documentation](revision.md) · [Evidence screenshots](docs/evidence/)

## 1. Tools used

| Milestone | Tool | How I used it |
| --- | --- | --- |
| Earlier milestones (first prototype and the FlyLow v2 build) | **Replit Agent** and Replit's design/testing assistants | Building the original `/basic` prototype, the v2 app, and its first tests |
| This revision | **Claude Code** (Anthropic, Claude Opus 5.5) in VS Code | Generating the code changes for the prototype revision, plus related tests and writing help |

## 2. Development assistance

I used Claude Code to help generate the code changes in this revision, working from my peer feedback and the assignment brief:

- **Auto-book authority** (`lib/authority.ts`, `lib/store.ts`, `pages/autobook.tsx`): one approval now covers one booking, the spending cap must be at or below the trip max and the confirmation threshold at or below the cap, and editing an approved policy needs a confirm step and shows a banner.
- **Parser** (`lib/nlParse.ts`, `components/nl-panel.tsx`, `lib/results.ts`): traveler count and cabin are extracted, and a "Not understood or not supported" list shows anything the parser didn't use.
- **Clarity** (`pages/search.tsx`, `components/shell.tsx`, `pages/basic.tsx`): a 3-step guide on Search, and the old "Basic demo" link is relabelled "v1 (original)".
- **Testing:** 15 new unit tests (suite now 30/30 passing), reproducing the peer-reported issues on the original commit (`b81cb38`) for the before/after comparison, and a scripted browser run that produced the screenshots in `docs/evidence/`.
- **Writing:** Claude also helped draft the revision write-up and README updates.

## 3. Representative prompts

**Prompt 1** (typos cleaned):

> "Look at the assignment for the genai class improving on this repo https://github.com/joconne8/flylow_v2. Assess the feedback and then recreate the demo with the changes intact. Create a script for the demo video that I will produce."

- *Produced:* a triage of my peer feedback (acted on / adapted / deferred), three priority changes, and the code changes listed above.
- *What changed afterwards:* a local install had rewritten `pnpm-lock.yaml` and dropped a Replit-only entry, so that change was reverted to keep the Replit deployment working. A browser check also turned up two wording bugs (the month shown as a number in date questions, and a duplicated error line), which were fixed.

**Prompt 2:**

> "Whats the difference between this one (v3?) and v2"

- *Produced:* a side-by-side comparison of the version my classmates reviewed and the revised build, which I used to check that each change was live after redeploying.

**[STUDENT TO COMPLETE]** Optional third prompt: one you wrote, what it produced, and what you changed.

## 4. Human judgment

> **[STUDENT TO COMPLETE]** At least one AI suggestion you rejected, corrected, or substantially revised, and why, in your own words.

Decisions worth considering (keep the ones you actually made, delete the rest):

- **Deferring a live LLM parser** and keeping the parser rule-based for now.
- **Single use vs. N bookings:** is one booking per approval the right default for the intended user?
- **Travelers and cabin outside the policy JSON:** keep that split, or make them policy fields?
- **Demo-date "(confirm)" defaults:** acceptable, or do they nudge users toward dates they didn't ask for?

## 5. Verification

How I checked the AI-generated work:

- **Automated tests:** 30/30 passing. The reproduce command is in the [README](README.md#testing).
- **TypeScript typecheck** and **production build** pass.
- **Before/after:** the peer-reported issues were reproduced on the original commit before the fixes, then re-checked after (see [revision.md](revision.md)).
- **Browser check:** the five evaluation cases were run in a browser, with screenshots in `docs/evidence/`.
- **Redeployed app:** I redeployed on Replit and confirmed the revised build is live (3-step guide and "v1 (original)" link visible).
- **[STUDENT TO COMPLETE]** Your own review of the code changes and your own run through the central flow on Replit.

Still needs checking:

- Testing with real users. All evaluation so far is by me and AI-run scripts.
- Parser keyword coverage. Wording outside its fixed lists can still be missed, and the panel says so.

## 6. AI inside the product

| | |
| --- | --- |
| **Task** | Turn a plain-language trip request into an editable, validated search policy, without granting booking authority |
| **Inputs** | Free text from the user, plus their answers to clarification questions |
| **Outputs** | A policy draft (route, dates, all-in USD max, bags, fare/stop/layover rules), a table showing where each value came from (text / answer / assumed / missing), clarification questions, a "Not understood or not supported" list, and traveler count and cabin for the search form |
| **Implementation status** | **Functional but rule-based and deterministic, not an LLM.** Flight data, providers (Amadeus/Duffel names are mock adapters), notifications, the vault, payments and bookings are all **simulated** |
| **Planned** | An LLM-backed parser feeding the same editable draft, validation and explicit approval step |
| **Boundary** | Parsing never grants booking authority. Only an explicit, single-use, time-limited approval on the Auto-book page can lead to a simulated booking |
