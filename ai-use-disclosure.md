# AI-Use Disclosure: FlyLow v2 (Project Prototype Revision)

This builds on the AI-use record I started in Problem Framing. No credentials or private information appear in the prompts below.

Related: [README](README.md) · [Revision documentation](revision.md) · [Evidence screenshots](docs/evidence/)

## 1. Tools used

| Milestone                                                    | Tool                                                          | How I used it                                                                               |
| ------------------------------------------------------------ | ------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| Problem Framing (Sept–Oct 2026) | **Instinct** and **ChatGPT Codex** | Instinct produced an early, much broader PRD; Codex organized my notes into the framing sections. I rejected Codex's first draft as too polished and not in my voice, and rewrote it |
| First working slice plan (Oct 13) | **Instinct** | A build plan and sample fixture (ORD–DUB 2027 trip, offers A/B/C) that I used as demo data, labelled synthetic |
| Earlier milestones (first prototype and the FlyLow v2 build) | **Replit Agent** and Replit's design/testing assistants | Building the original `/basic` prototype, the v2 app, and its first tests                 |
| This revision                                                | **Claude Code** (Anthropic, Claude Opus 5.5) in VS Code | Generating the code changes for the prototype revision, plus related tests and writing help |
| Final project (Dec 2026) | **Claude Code** (Anthropic, Claude Opus 5.5) in VS Code | Drafting the final PRD and implementation/ethics write-up from my own documents, checking market sources, and drafting the pitch script and slide text |

## 2. Development assistance

I used Claude Code to help generate the code changes in this revision, working from my peer feedback. 

- **Auto-book authority** (`lib/authority.ts`, `lib/store.ts`, `pages/autobook.tsx`): one approval now covers one booking, the spending cap must be at or below the trip max and the confirmation threshold at or below the cap, and editing an approved policy needs a confirm step and shows a banner.
- **Parser** (`lib/nlParse.ts`, `components/nl-panel.tsx`, `lib/results.ts`): traveler count and cabin are extracted, and a "Not understood or not supported" list shows anything the parser didn't use.
- **Clarity** (`pages/search.tsx`, `components/shell.tsx`, `pages/basic.tsx`): a 3-step guide on Search, and the old "Basic demo" link is relabelled "v1 (original)".
- **Testing:** 15 new unit tests (suite now 30/30 passing), reproducing the peer-reported issues on the original commit (`b81cb38`) for the before/after comparison, and a scripted browser run that produced the screenshots in `docs/evidence/`.

## 3. Representative prompts

**Prompt 1:**

> "Look at the assignment for the genai class improving on this repo https://github.com/joconne8/flylow_v2. Assess the feedback and then brainstorm potential changes to the demo that take this into account

- *Produced:* a triage of my peer feedback (acted on / adapted / deferred), three priority change ideas that I verified before beginning demo code refinements. 
- *What changed afterwards:* a local install had rewritten `pnpm-lock.yaml` and dropped a Replit-only entry, so that change was reverted to keep the Replit deployment working. A browser check also turned up two wording bugs (the month shown as a number in date questions, and a duplicated error line), which were fixed.

**Prompt 2:**

> "What is the difference between my revised version and the version before user feedback. Did this new version take their ideas into consideration.

- *Produced:* a side-by-side comparison of the version my classmates reviewed and the revised build, which I used to check that each change was live after redeploying.
- *What changed:* Provided LLM as a judge feedback on my iteration and reassured me that I had met the needs of my users. 

**Prompt 3:**

**"*Assess the auto-booking functionality and the secure vault payment details. Assess the extent to which these features need to be developed in the current prototype iteration"***

*Produced:* an overview of the functionality and how these had changed after user feedback, and what level of complexity was required to be developed.

*What changed afterwards:* understood that I did not need all of the features to be completelty developed e.g. did not need an actual oauth or encryption for payment details, auto-booking could stay quite basic in current iteration. 

## 4. Human judgment

The following changes were made to the demo after I had assessed the initial user feedback. My rationalle for the changes are as follows:

- **Deferring a live LLM parser** and keeping the parser rule-based for now.

  - Did not yet require a full LLM at this stage as a wizard of oz style parser still sufficed for testing purposes
- **Single use vs. N bookings:** is one booking per approval the right default for the intended user?

  - Allowing N automated bookings could cause issues, so it has been restricted to one per user.
- **Demo-date "(confirm)" defaults:** acceptable, or do they nudge users toward dates they didn't ask for?

  - This was kept, if you provide a vague date you are prompted to give an exact date so you can input it into the actual flight model.

## 5. Verification

How I checked the AI-generated work:

- **Automated tests:** 30/30 passing. The reproduce command is in the [README](README.md#testing).
- **TypeScript typecheck** and **production build** pass.
- **Before/after:** the peer-reported issues were reproduced on the original commit before the fixes, then re-checked after (see [revision.md](revision.md)).
- **Browser check:** the five evaluation cases were run in a browser, with screenshots in `docs/evidence/`.
- **Redeployed app:** I redeployed on Replit and confirmed the revised build is live (3-step guide and "v1 (original)" link visible).
- I ran the code mutlipe times manually to check the output and assessed that replit was able to host the demo on a public page.

Still needs checking:

- Testing with real users. All evaluation so far is by me and AI-run scripts. This version needs to be brought against users again for feedback.
- Parser keyword coverage. Wording outside its fixed lists can still be missed, and the panel says so. Needs to be refined in subsequent versions.

## 6. AI inside the product

|                                 |                                                                                                                                                                                                                                                                                   |
| ------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Task**                  | Turn a plain-language trip request into an editable, validated search policy, without granting booking authority                                                                                                                                                                  |
| **Inputs**                | Free text from the user, plus their answers to clarification questions                                                                                                                                                                                                            |
| **Outputs**               | A policy draft (route, dates, all-in USD max, bags, fare/stop/layover rules), a table showing where each value came from (text / answer / assumed / missing), clarification questions, a "Not understood or not supported" list, and traveler count and cabin for the search form |
| **Implementation status** | **Functional but rule-based and deterministic, not an LLM.** Flight data, providers (Amadeus/Duffel names are mock adapters), notifications, the vault, payments and bookings are all **simulated**                                                                   |
| **Planned**               | An LLM-backed parser feeding the same editable draft, validation and explicit approval step                                                                                                                                                                                       |
| **Boundary**              | Parsing never grants booking authority. Only an explicit, single-use, time-limited approval on the Auto-book page can lead to a simulated booking                                                                                                                                 |

## 7. Update for the final project (December 3, 2026)

The prototype, tests and peer-feedback response are unchanged from the checkpoint. The new work is writing: [prd-final.md](prd-final.md), [implementation-ethics.md](implementation-ethics.md), and my one-minute pitch and slide in Google Drive.

**Tool:** Claude Code (Anthropic, Claude Opus 5.5). It planned, wrote and reviewed my Google Drive slide using separate planner, writer and reviewer agents. I used ChatGPT codex to brainstorm ideas and a skeleton structure for my final PRD and Implementations ethics document. 

**What it helped with**
- Ideating and planning the final PRD and the implementation and ethics write-up from my own material: revision.md, the peer feedback, this disclosure, and my problem-framing notes.
- Checking sources for the pitch: Skift on United blocking unauthorized personal AI agents from booking (Nov 11, 2026) and TechCrunch on Instinct (Sep 29, 2026). A claim that Amadeus closed its free self-service API tier only appeared in secondary sources, so I left it out of the pitch and only mention it as unconfirmed.
- Drafting the pitch script (151 words) that I learned off and the slide text. The slide illustration (robot with a wallet and an airplane) is an SVG that Claude Code drew in code, not an image generator. The Instinct, Muse and United logos were taken from instinct.com, Meta's Muse announcement image, and Wikipedia, and credited on the slide.

**What I changed or rejected**
- When using Codex to plan my PRD, it wrote a robotic sounding answer for the entire PRD grounded in my notes. It used the rule of 3 logic, had lots of short sentences, and parts of it were repetitive e.g. the problem was not clear in the opening paragrpah - did not clearly state that the relevant 'Who' was price-conscious travellers. 

**How I checked it**
- I read over the skeleton structure provided, as well as its sample paragraphs for the sections. I was able to identify the poorly written sections and completely dismissed them (e.g. section 1 of PRD), but took inspiration from some of the more robust parts co-authored by AI, while still rewriting in my own words. 
- I checked the README links and anchors on GitHub after pushing. 
- The PRD and write-up describe the parser as rule-based and all flights, payments and alerts as simulated, matching section 6 above.
