# Go-to-market plan

Everything below is a launch plan and set of hypotheses. I have not run these distribution experiments yet.

## Target user and trigger

My initial target user is an **engineering lead or founding engineer at a seed-stage B2B SaaS company** (5–30 people, ~$500–$10,000/month in LLM API spend) who owns the AI feature budget.

The trigger event is an unexpected monthly invoice jump after shipping a new feature, enabling reasoning models, or seeing user traffic spike. At that moment they don't want a sales call first; they want a fast breakdown of which workload drives the bill and what switches are safe to test.

## Likely search queries

- "reduce OpenAI API bill"
- "LLM API cost calculator multi provider"
- "prompt caching vs batch API savings"
- "cheaper alternative to Claude Opus / GPT"
- "how to cut LLM inference costs"

## Channels and communities

1. **Hacker News (Show HN):** Technical audience that appreciates transparent formulas, explicit source links, and honest caveats about quality tiers.
2. **Reddit (`r/LocalLLaMA`, `r/LLMDevs`, `r/SaaS`, `r/nextjs`):** Post practical cost-teardown breakdowns using Prefix rather than generic promo posts.
3. **X / Twitter and LinkedIn:** Short threads walking through one concrete bill breakdown (for example, showing why caching loses money below a break-even hit rate or why long-context thresholds jump across all tokens).
4. **Developer Discord/Slack groups:** CrewAI, LangChain, and indie SaaS founder communities where builders share API bills and compare models.
5. **Direct outreach from customer interviews:** Follow up with developers like M.P. who already manage real multi-agent or support pipelines, asking them to test Prefix on anonymized volumes.

## First 100 users in 30 days ($0 paid ads)

- **Days 1–7 (20 users):** Share the deployed link directly with 15–20 developers/founders found through LinkedIn, Discord, and university/alumni networks. Collect friction notes from the first real reports.
- **Days 8–14 (35 users):** Publish a Show HN post and one technical blog/LinkedIn breakdown titled around how Prefix prevents double-counting savings across model switching, routing, batch, and caching.
- **Days 15–22 (25 users):** Post 2–3 tailored Reddit comments/posts answering real cost questions with transparent worked examples linked back to Prefix.
- **Days 23–30 (20 users):** Ship one small public benchmark note or pricing-change update (for example, when Google's announced January 2027 Gemini 4 cache rate change lands) and encourage users to share redacted public report links internally with CTOs or finance.

## Meterline's unique distribution advantage

Prefix itself doubles as a low-friction diagnostic wedge for Meterline's core business (fictional committed-capacity and LLM optimization services). Unlike a generic blog post or cold email, a completed report delivers a concrete dollar estimate tied to the user's own workloads, and redacted shareable report links naturally carry Meterline's brand into engineering leadership reviews and Slack threads where budget decisions happen.

## Week-one success targets (hypotheses)

- **20** unique visitors completing at least one valid workload analysis.
- **10** users trying plain-English intake and reaching editable review.
- **3** users sharing feedback or reporting a missing model/pricing edge case.
- **2** qualified leads submitting email/consultation requests through the deployed report flow.
