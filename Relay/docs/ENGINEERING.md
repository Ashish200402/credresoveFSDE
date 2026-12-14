# Relay | Business case and engineering review

**Decision.** Help a team choose a Trello tier and secure a qualified 20-minute discovery call. Relay is an independent demonstration. All people, reservations, reminders and results are synthetic. The operator plays the buyer, reviews the pipeline and can take over a conversation.

## 1. Where the agent fits

Trello helps people organize work using boards, lists and cards. A small studio may only need a shared task board. An agency with a board per client may need unlimited boards or custom fields. A program manager may need Timeline and Dashboard. An IT buyer may require central controls. Asking for the team size alone cannot distinguish these needs.

The public [Trello plan guide](https://trello.com/pricing) offers sign-up, paid subscriptions, Premium trial and contact with sales. The journey modeled here is a proposed assisted channel based on these public options. Trello's private funnel and conversion data are unknown.

| Buyer stage | Friction | Relay action | Measurement |
|---|---|---|---|
| Compare options | Feature names do not describe a buyer's workflow | Ask about the job and number of people | Share reaching qualification |
| Assess fit | Hidden annual commitment or unclear limits | Recommend the lowest supported tier and calculate the team total | Catalog checks and pricing flags |
| Decide | Competitor, delayed approval or price resistance | Offer a workflow comparison, pilot or permitted savings | Return conversations and bookings after objections |
| Reserve a call | Conversation loses context when routed | Save the selected slot and account history | Bookings per lead, collision rejections |
| Follow through | Leads go cold or receive too many reminders | Use the permitted channel and stop after two attempts | Replies, opt-outs and expired leads |

A conversion is a confirmed, non-cancelled reservation in the internal calendar. It is a leading indicator. A booked lead may never attend or purchase. Track attendance, paid activation and retention separately before attributing revenue. Most small teams will be better served by self-service. Prioritize specialist capacity for complex cases.

## 2. Product policy

[Source and price review](https://trello.com/pricing) on 14 December 2026. USD list rates, before applicable taxes. A seat is treated as a billable member. Verify multi-board guest billing, local prices and exceptions separately.

| Plan | Monthly equivalent with annual billing | Monthly billing | Trigger used by Relay |
|---|---:|---:|---|
| Free | $0 | $0 | At most 10 collaborators and 10 boards, basic task tracking |
| Standard | $5 | $6 | More collaborators, unlimited boards, custom fields or advanced checklists |
| Premium | $10 | $12.50 | Timeline, Calendar, Dashboard or unlimited automation |
| Enterprise | $17.50 reference | Consult sales | Organization-level controls or included Guard SSO |

The highest required capability determines the minimum tier. The model treats SSO as a request for an included capability. Separate Guard subscriptions can change the decision. Enterprise requires a human quote. Relay offers no discretionary discounts, verifies no competitor prices and signs no orders. A 14-person Premium example costs 14 × $10 × 12 = $1,680 annually, versus $175 per month on monthly billing.

## 3. Architecture and operating boundaries

```mermaid
flowchart LR
    U[Customer simulator] --> A[Private API]
    O[Sales desk] --> A
    A --> C[Intent and feature retrieval]
    C --> P[Context and policy]
    P --> K[Catalog and quote]
    P --> B[Booking and handoff]
    P --> S[(Versioned workspace)]
    K --> S
    B --> S
    T[Timer or request] --> J[Due work]
    J <--> S
    J --> I[Chat and demo inbox]
    J --> M[Daily management inbox]
    S --> D[Funnel and review queue]
```

* **Channel.** Text supports exact prices, reproducible review and asynchronous replies. The two delivery choices are web chat and a simulated inbox with delivery records in Follow-ups. Both are internal. No voice model, email credentials or buyer contact list is needed.
* **Runtime.** One set of JavaScript modules runs in a Node HTTP server and a private Vinext Worker. The standalone path has no npm dependencies and polls every 15 seconds even with the browser closed while the process is running. It saves files under `.local`. The Worker uses D1. It drains due events on requests and the visible app polls when idle. Unattended cloud execution requires an independent scheduled request. The two environments have independent records.
* **Consistency.** The API loads a workspace revision, validates the action and updates only if that revision is still current. On contention it rereads and revalidates, up to four attempts. A second booking of the same slot fails. The local single-process adapter writes a temporary file and renames it. Use one server per data directory.
* **Follow-up.** An operator records explicit permission, default off. Qualified prospects or people with objections can receive a reminder after 24 hours, 48 for hesitant buyers. The second comes 72 hours later. Another 72 hours without a reply closes the case. An inbound reply restarts the cycle. Missing permission, contradictory seat counts, a booking, opt-out, a declined sale or human review suspend reminders. STOP suppresses the entire lead and cancels the demo booking. Customer messages to the agent are simulated by the operator.
* **Delivery.** At 09:00 Asia/Kolkata the engine records the last 24 hours of activity and a cumulative snapshot in the management inbox. It catches up missed dates in time order and retains up to 30 snapshots. The opening report is an initial snapshot. The demo clock moves every lead forward, including booked leads. A past reservation stays in historical conversion counts until cancelled.
* **Safety and recovery.** Unknown questions prompt clarification. Two unresolved turns or two sequential model failures route to a specialist. The first simulated outage preserves the inbound message and prior recommendation, allowing a manual retry. Booking requires a separate affirmative action. Opt-out has precedence over inference. Use only a private workspace with synthetic data. Production would need verified consent records, identity separation, retention policies, rate limits, delivery receipts, deduplication keys and an audit trail.

## 4. Model choice and benchmark

Relay fits two instance-based text models at startup, one for sales intents and one for product requirements. Sparse vectors combine word features, adjacent word pairs and character trigrams weighted by inverse document frequency. Cosine similarity identifies the best example per class with a smaller contribution from the next nearest example. The intent threshold is 0.27 and the requirement threshold is 0.30. These are similarity scores, not calibrated probabilities.

The controller combines retrieved evidence with explicit features, numeric constraints and previous conversation state. It assembles responses from a live quote, relevant objection guidance, missing fields and an available next action. The user can type new combinations in any order. Response wording is constrained and can repeat. Only the policy layer can mutate a booking or override a follow-up.

| Candidate | Top-1 including abstentions as errors | p95 per classification | Variable API cost |
|---|---:|---:|---:|
| Word TF-IDF baseline | 39/44 (88.6%) | 0.125 ms | $0 |
| Word, pair and trigram model | 40/44 (90.9%) | 0.408 ms | $0 |

Measured locally on Node v25.5.0 using 44 manually authored English prompts across 11 labels, 20 timed passes after the accuracy pass. These are classifier times excluding startup, HTTP, rendering, persistence and generation. They vary by machine and load. The richer representation recovered a price-reduction paraphrase, with a sub-millisecond observed p95. The single extra correct example is weak evidence. Treat this as a smoke benchmark. See [per-case results](benchmark.json) and [test inputs](../test/benchmark.mjs).

The selected model abstained on two competitor prompts and a misspelled discount, and mistook a returning buyer for a callback. Named competitor checks help the full pipeline. A callback prediction cannot itself reserve time. A hosted LLM could improve paraphrases and dialogue variety. It would add network failures, variable cost, privacy review and the need to validate generated claims. A dense encoder is another candidate for broader vocabulary with a larger runtime. Neither alternative was benchmarked. There is no learned purchase predictor because no real labeled purchase data was available.

## 5. Evaluation and continuous improvement

| Measure | Current evidence | Next evaluation |
|---|---|---|
| Plan fit and qualification | 15/15 expected outputs including 3 deferrals | Review wrong-tier rates by segment and new vocabulary |
| Product knowledge | 12/12 expected price fragments present | Verify every claim and additional totals against a frozen catalog |
| Conversation and objections | Tests check comparison, discount refusal, escalation and continuity | Have two reviewers rate helpfulness, empathy and next-step clarity from 1 to 5 |
| Task and failure recovery | 10/10 automated workflow tests pass | Measure successful booking attempts and recovery per failure in a pilot |
| Unsupported claims | No general hallucination rate measured | Audit unsupported factual claims divided by all factual claims |
| Sales and customer experience | One reservation from eight seeded leads, 12.5% | Measure opt-outs, satisfaction, attendance and incremental conversion on authorized traffic |

The sample report is generated by advancing a fixed synthetic workspace one day. A single objection per category is a tie, so the leading theme is provisional. Review the loss reason and actual transcript before acting. No measured sales lift is claimed.

A reviewer flags a bad reply in chat. Quality collects flags, uncertainty and failures. Reproduce the issue, label its intended outcome, add a regression fixture, edit the examples or policy, rerun tests and compare the benchmark. Keep an untouched new holdout for a production release. An example from development was the word “users” matching “user provisioning” and recommending Enterprise for a simple team count. Removing headcount tokens before feature retrieval and adding a context regression corrected it.

## 6. Unit economics and next decisions

Illustrative operating assumptions in USD, independent of actual hosting charges. Assume 1,000 leads per month, 5 inbound turns per lead, $20 fixed infrastructure, 10% human escalation, 6 minutes per review at $15/hour, and 12% booking conversion. Internal delivery and local inference have zero per-request vendor fees.

| Component | Monthly calculation | Estimate |
|---|---|---:|
| Human review | 100 × 0.1 hour × $15 | $150 |
| Total operating cost | $150 + $20 | $170 |
| Cost per inbound turn | $170 / 5,000 | $0.034 |
| Cost per lead | $170 / 1,000 | $0.17 |
| Cost per reservation | $170 / 120 | $1.42 |

At 6% conversion, the same cost gives $2.83 per booking. At 20% escalation and 12% conversion it becomes $2.67. Excludes engineering, acquisition, post-booking sales time and real messaging fees. A paid-channel pilot should include these costs and compare contribution per attended meeting against a randomized self-service control.

**Priority improvements.** Validate price changes and unknown features with a reviewer. Move from one bounded JSON record to normalized leads, events and reservations with a unique slot index and a transactional delivery queue. Integrate an authorized CRM and calendar sandbox before any external outreach. Measure multilingual intent accuracy, qualification drift and false opt-outs before expanding beyond English.
