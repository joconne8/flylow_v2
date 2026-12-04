# FlyLow: Final PRD

Jack O'Connell · GenAI ESTM 60244 · December 3, 2026

This describes the checkpoint prototype as I submitted it (code commit `4f1d26c`, November 21, 2026). With regards to complexity of this solution - everything that touches payment, flight apis or messages is simulated. The language feature is still rule-based, not an actual LLM.

Live app: https://fly-low-assignment-2.replit.app (v1 original at `/basic`) · [README](README.md) · [Revision documentation](revision.md) · [AI-use disclosure](ai-use-disclosure.md)

## 1. Problem and primary user

The problem facing people is that they often pay for expensive flights by missing price drops; they attempt to track the price but no functionality exists to pay autonomously. Today a price-conscious flyer may set an alert in Google Flights, Hopper or Skyscanner (or build a workaround in an LLM like ChatGPT), waits for it to notify them, then make the same search and book by hand. If they are busy when the price drops, they miss it and may incur an expense. The other option, letting a bot buy for them, means trusting it with a card and hoping it doesn't buy the wrong thing, buy twice, or spend more than they meant to. Right now there is a problem faced by the end user (expensive flights) and also in the agentic payment itself (trust issues).

The primary user is a flexible, price-sensitive traveler: a student or young professional with a clear destination and flexible dates who doesn't want to sit online all day. They also have hard rules for example they may need a checked bag or may only require basic economy with no bag required. They want the cheapest fare that fits those rules, without accidentally buying the wrong flight.

The intended benefit is that you set the rules once, the system monitors your flight, and you receive notifiations of price drops or a ticket is bought on your behalf if you so choose.

My view of this user shifted while building the prototype. Initially I described "a frequent flyer who is willing to monitor flights." After testing, I think the real user wants to stop monitoring but also keep control of the purchase (whether enacted by themselves or an agent).

## 2. Central user journey

1. On the Search tab, the user types a trip, for example the sample sentence: "Find me a cheap flight from Chicago to Dublin in late May, returning mid August, under $650, one checked bag, no basic economy."
2. They click **Extract rules**. FlyLow asks which Chicago airport (O'Hare or Midway), which year, and which exact days "late May" and "mid August" mean. It shows every field with its source (`text`, `answer`, `assumed` or `missing`) and a red "Not understood or not supported" list.
3. "Use these rules in the search form" stays disabled until every question is answered. The user then searches with the auto-filled information.
4. Search Results are marked match, review or fail. The sample gives 5 match, 2 review and 4 fail, and each card checks 11 rules (for example "Fails: $1 over budget" on the $651 fare).
5. Optionally, the user can choose to track the searched flight and click **Check offers now** to record a sample and a mock notification.
6. They connect the mock vault (a fictional "Demo Traveler" and a "Visa ending 4242" label) to add agentic payment capabilities.
7. On Auto-book they approve **one booking**, with a spending cap, a confirmation threshold and an expiry. FlyLow reprices and rechecks the fare, then books $518. A fare above the threshold needs an explicit confirm and a second reprice.

The result is a simulated receipt marked "SIMULATED - no ticket, no payment", with a 4-step audit trail. The approval then reads "Used (one booking made)" and every Auto-book button is disabled with the reason. Parsing or searching never grants permission. Only the approval step does.

## 3. Features and status

| Feature                                                                                                                     | Status                                                            | Notes                                                                                                                                                     |
| --------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Natural-language trip parser                                                                                                | **Functional**                                              | Rule-based keyword and regex code (`lib/nlParse.ts`), deterministic, not an LLM (but would be in final version)                                         |
| Clarification questions, provenance table, "Not understood" list                                                            | **Functional**                                              | Covers Chicago airport, year, vague or relative dates, unsupported cities, one-way, euros, per-person budgets, first class, seats, refunds, pets and more |
| Editable policy JSON with validation                                                                                        | **Functional**                                              | Showcases the flight search decision under the hood in JSON code for visibility, would be removed in final version.                                       |
| Flight search, filters, sorting                                                                                             | **Functional** logic over **simulated** data          | 3 origins (ORD, MDW, JFK), 7 European destinations, generated prices, round trip, USD only                                                                |
| Rule-by-rule match / review / fail                                                                                          | **Functional**                                              | 11 rules per offer                                                                                                                                        |
| Providers (Demo Air, "Amadeus Sandbox (MOCK)", "Duffel Sandbox (MOCK)")                                                     | **Simulated**                                               | Not connected to either supplier's API                                                                                                                    |
| Price tracker                                                                                                               | **Manual**                                                  | The user clicks "Check offers now". Nothing runs in the background                                                                                        |
| Email, SMS and push alerts                                                                                                  | **Simulated**                                               | In-app examples only. Nothing is sent                                                                                                                     |
| Vault (traveler and payment)                                                                                                | **Simulated**                                               | Fake references only                                                                                                                                      |
| Single-use auto-book approval (cap ≤ trip max, threshold ≤ cap, expiry, fixed scope, revoke, confirmed edit invalidation) | **Functional**, browser-only                                | Guards simulated purchases. Not a security boundary                                                                                                       |
| Repricing gate and confirmation above threshold                                                                             | **Functional** checks on **simulated** repricing      | The user picks the scenario: unchanged, above cap, or missing bag or fare data                                                                            |
| Receipt and audit log                                                                                                       | **Functional** (localStorage), purchase **simulated** |                                                                                                                                                           |
| Duplicate suppression                                                                                                       | **Partial**                                                 | Keyed on approval + offer, so a new approval can re-book the same offer                                                                                   |
| Mobile layout (390px)                                                                                                       | **Partial**                                                 | No horizontal scroll, but nav links hide in a strip with no hint                                                                                          |
| v1 (original) at `/basic`                                                                                                 | **Functional**                                              | Kept for comparison                                                                                                                                       |
| Cross-approval duplicate warning                                                                                            | **Planned**                                                 | Next priority 1                                                                                                                                           |
| LLM-backed parser                                                                                                           | **Planned**                                                 | Would fill the same editable draft                                                                                                                        |
| Real booking through a sanctioned partner, real tokenized payment, accounts, server-side enforcement, background monitoring | **Planned (future vision)**                                 | Not in the prototype                                                                                                                                      |
| Price prediction ("assess whether this will fall")                                                                          | **Dropped** from prototype scope                            | In my original direction only                                                                                                                             |

Everything marked Planned is outside the submitted prototype, the next phase would involve an actual LLM being used in the backend to fill out the form, adopting Stripe Link CLI for the agentic commerce aspect, obtaining flight data via APIs such as Duffel. The price prediction element would likely involve some degree of machine learning  and is probably not essential for this product, but could be an additional feature at a later stage if users desired probabalistic price reccomendations.

## 4. AI role

|                             |                                                                                                                                                                                                                                     |
| --------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Task**              | Turn a plain-language trip request into an editable, validated policy draft and ask about anything ambiguous                                                                                                                        |
| **Inputs**            | Free text, plus the user's answers to clarification questions                                                                                                                                                                       |
| **Outputs**           | Draft policy JSON (route, dates, all-in USD max, bags, fare, stop and layover rules), a source for every value, clarification questions, a "Not understood or not supported" list, and traveler count and cabin for the search form |
| **Place in the flow** | The initial Step 1, before search and long before approval                                                                                                                                                                         |
| **Intended value**    | Describe the trip once and see exactly what was understood and what wasn't                                                                                                                                                          |
| **User control**      | Every field is editable. Apply is blocked until questions are answered. Approval is a separate step. The parser grants nothing                                                                                                      |
| **Status**            | Functional, rule-based and deterministic. Not an LLM ([disclosure §6](ai-use-disclosure.md#6-ai-inside-the-product))                                                                                                                |

**Why AI rather than rules, search or templates.** Search and filters already exist. My own alternatives note named Skyscanner and price alerts. FlyLow's value is turning intent into a policy a person can check and then acting only under approval. For this prototype, rules were enough.  I believe a wizard of oz style parser still sufficed for testing purposes; it gave me determinism (the same challenge input produced identical output in 3 fresh runs) and a traceable source for every value. Thus is why I deferred adding the LLM parser from the prototype that could have handled ambiguity such as "a long weekend" or "after finals." It would leverage the semantic capabilities of NLP (more specifically NLU) to interpret what was meant by these statements. I specifically designed FlyLow as an agentic system,  ensuring that the AI is used to interpret and explain; deterministic code decides the final outcome. 

## 5. Implementation overview

```
trip sentence
  -> nlParse.ts (keyword and regex rules)
  -> questions + sources + "not understood" list
  -> validated policy JSON (editable form)
  -> synthetic catalog via mock providers (searchFlights)
  -> 11-rule evaluation: match / review / fail
  -> single-use approval (cap, threshold, expiry, fixed scope)
  -> reprice (user-chosen scenario) -> recheck all rules
  -> confirm if above threshold -> reprice and recheck again
  -> mock createOrder -> receipt + audit log (localStorage)
```

The app is React and TypeScript, built with Vite and hosted on Replit. It runs entirely in the browser, with no API keys and no database. A `FlightProvider` interface (`searchFlights`, `priceOffer`, `createOrder`) marks where a real supplier would plug in. The manual steps are clicking "Check offers now" and choosing the repricing scenario by hand. Nothing runs in the background. There are 30 unit tests, all passing, and a clean typecheck.

Further Implmentation would involve the provisioning of a scalable cloud data architecture to handle widescale usage, and utilising flight APIs such as Duffel. 

## 6. Evidence and decisions

I evaluated the revised build on November 21, 2026 with scripted browser runs in a fresh context for each case and success criteria written before each run. The full [test table](revision.md#4-evaluation), [peer-feedback response](revision.md#3-response-to-peer-feedback) and [before-and-after comparison](revision.md#5-before-and-after-comparison-same-inputs) are in revision.md. Three findings shaped the product.

**1. Approval scope was too loose.** A classmate wrote, "I was able to auto-book twice under the same approval, first $518 and then $528." I reproduced it on the original commit: all 5 matches could be booked under one $650 approval, $2,807 in total. A $1,000 cap with a $2,000 threshold was also accepted, so confirmation could never trigger. I decided that one approval means one booking and that the limits must agree. After the change, the risk case passed with exactly 1 receipt and every button disabled with a reason ([screenshot](docs/evidence/risk-1-used-buttons-off.png)), and the bad limits are rejected while typing ([screenshot](docs/evidence/invalid-2-cap-threshold-errors.png)).

**2. The parser dropped input silently.** Another classmate tried "Boston to Tokyo next week for 2 people, under $300, nonstop" and found "the '2 people' part just got ignored without any warning." I added traveler extraction and a "Not understood or not supported" list instead of switching to an LLM. The same input now shows Travelers 2 and names Boston, Tokyo and "next week" with reasons, and Apply stays blocked ([screenshot](docs/evidence/challenge-boston-tokyo.png)). It gave identical output in 3 repeat runs.

**3. Reviewers trusted the transparency.** One reviewer said of the source table and per-rule results, "If I'm letting an app book flights for me, that's what would make me trust it." I kept the provenance table, per-rule pass and fail, and MOCK labels unchanged. Invalidation already failed closed but wasn't obvious, so I added a confirm step and an alert banner ([screenshot](docs/evidence/risk2-2-cleared-banner.png)).

**What remains uncertain** ([revision.md §7](revision.md#7-what-does-the-evidence-tell-you)). A second approval re-booked the same $518 offer with no warning, so that case is only Partial. Parser coverage beyond the cases I tried is unmeasured as it is still using the rule based synthetic approach. No real users have tried the revised flow. Every run was scripted by me and AI-written tests. From a user perspective, there is still a low trust level of agentic commerce with regards to supplying payment details, thus it remains to be seen as to whether users would trust this enough to leverage the autonomous purchasing capabilities. 

## 7. Limitations and next priorities

**Supported uses.** Round-trip USD searches from ORD, MDW or JFK to 7 European airports, phrased within the disclosed vocabulary, in a single browser.

**Known constraints** (full ranking in [revision.md §9](revision.md#9-remaining-limitations-ranked-by-effect-on-the-central-task)):

1. Narrow language coverage, which limits the "describe it once" promise most.
2. A synthetic catalog with generated prices.
3. No duplicate check across approvals.
4. Enforcement and storage are local to the browser and can be edited in devtools ([guardrails](README.md#booking-guardrails)).

**Next priorities.**

1. Warn or block when a receipt already exists for the same offer or trip, even under a new approval.
2. Run a short study with 3 to 5 target users, and build a paraphrase test set to measure parser coverage before deciding whether to add an LLM. A lightweight python semantic detection library could be investigated, rather than requiring an LLM.
3. Fix the small UX issues: carry an edited max total into the new approval form, and make the mobile nav visible.

**Most valuable next step if I continued.** A sanctioned booking or data partner. Live fare access is gated behind enterprise deals and accreditation, and airlines are starting to block agents they haven't approved: on November 11, 2026 United said it is blocking unauthorized third-party personal AI agents from booking ([Skift](https://skift.com/2026/11/11/united-airlines-moves-to-block-personal-ai-agents-from-booking-flights/)). Some sources also report that Amadeus closed its free self-service API tier, but I haven't confirmed this. FlyLow's explicit, auditable approval is the part I would bring to that conversation. 

I could also investigate the viability of this tool becoming an MCP connector to ChatGPT / Claude, as end users are increasingly sticky to foundation models, and the newer personal agents inside messaging platforms. It could also attempt to become the agentic commerce middleware for flight data, in a airline-agnostic, model-agnostic manner.
