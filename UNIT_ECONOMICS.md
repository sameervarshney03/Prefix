# Unit economics

All numbers below are **modeled estimates and assumptions**, not actual Meterline financials. They are kept consistent with [GTM.md](GTM.md) and [METRICS.md](METRICS.md).

## Core business assumptions

Meterline sells committed-capacity and LLM cost-optimization agreements to B2B SaaS teams spending roughly `$2,000–$15,000/month` on LLM APIs.

- **Assumed annual contract value (ACV):** `$12,000/year` (`$1,000/month` net revenue to Meterline, whether structured as a flat advisory/optimization retainer or margin on committed capacity).
- **Assumed gross margin:** `75%` (`$9,000/year` gross profit per customer after infrastructure, provider pass-through fees, and support engineering time).
- **Assumed average customer lifespan:** `24 months` (`2.0 years`), implying customer lifetime value:
  `LTV = ACV × Gross Margin × Lifespan = $12,000 × 0.75 × 2 = $18,000`
- **Note on the 20% discount:** The hypothetical 20% Meterline commitment discount shown inside Prefix is a customer-side list-price reduction, not Meterline's gross margin.

## Funnel conversion assumptions

- **Report-to-call conversion:** `4%` of completed valid reports book a consultation (conservative B2B calculator benchmark hypothesis).
- **Call-to-paying-customer conversion:** `25%` of qualified calls convert to a signed annual contract.
- **Combined report-to-customer conversion:** `0.04 × 0.25 = 0.01` (`1.0%`), meaning **100 completed reports yield 1 paying customer**.

Formula:

`New ARR = Completed Reports × Report-to-Call × Call-to-Customer × ACV`

Example at 1,000 completed reports:

`1,000 × 0.04 × 0.25 × $12,000 = $120,000 New ARR` (10 customers)

## Estimated CAC per GTM channel

Assuming founder/intern time is valued at `$50/hour` plus minimal tool costs (`$0` paid ads):

- **Direct outreach / warm intros:** ~6 hours/customer (`$300` time) + `$20` infra/email → **`~$320 CAC`** (high conversion, low volume).
- **Community posts (Show HN / Reddit / LinkedIn):** ~20 hours/month writing and engaging yielding ~2 customers/month → **`~$500 CAC`** plus ~`$0.02/report` LLM extraction cost (`$2` per 100 reports).
- **Organic search / shareable reports (after month 3):** ~15 hours/month maintaining pricing snapshot & SEO yielding ~3–4 customers/month → **`~$200–$250 CAC`**.
- **Blended target CAC:** **`~$400`**, giving an illustrative `LTV : CAC` ratio of `$18,000 : $400` (`45:1`) before sales salaries, or a much tighter `6:1` if a dedicated sales hire (`$3,000` fully loaded CAC) runs outbound later.

## Break-even check

Fixed monthly tool cost to run Prefix at early volume: Vercel hobby/Pro (`$0–$20`), Upstash Redis (`$0–$10`), Postgres (`$0–$25`), email (`$0–$20`), and capped Gemini intake (`<= $150/month` at `$5/day` ceiling). Conservative total: **`~$225/month`** (`$2,700/year`).

One `$12,000` contract (`$750/month` gross profit) covers fixed infrastructure costs more than 3× over (`$750 > $225`). Break-even including founder/sales labor of `$400` CAC occurs inside the **first month** of gross profit (`$750/month`).

## Path to $1M ARR in 18 months

At `$12,000` ACV, `$1,000,000` ARR requires:

`1,000,000 / 12,000 ≈ 84 active paying customers` (ignoring churn; assuming `10%` annual logo churn over 18 months, roughly **92–95 total logos won**).

Working backward using the `1.0%` combined conversion rate:

- **Total qualified calls needed:** `94 / 0.25 = 376 calls` (~`21 calls/month`).
- **Total completed reports needed:** `376 / 0.04 = 9,400 reports` (~`522 reports/month`, or ~`18 reports/day`).

Even at `522 reports/month`, the LLM intake cap stays comfortably under `$10/month` at `gemini-3.5-flash-lite` rates (`$0.014–$0.018` worst-case reservation, and much less actual billed spend). The real bottleneck is distribution and qualified call conversion, not infrastructure cost.
