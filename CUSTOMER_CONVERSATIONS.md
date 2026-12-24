# Customer conversations

I spoke with one developer who pays for LLM APIs and permitted me to quote him by initials.

## Preparation

I'll speak with developers, founders or engineering leads who own a real API bill. I'll ask permission to take notes and agree on attribution. My questions are: What changed in your last bill? How do you choose models? What prevents switching? Do you use caching or batch processing? What would make you trust a recommendation? I'll also show the calculator and note where they hesitate.

## Conversation 1 — M.P.

M.P. permitted me to quote him using his initials. We spoke on LinkedIn. He is the developer behind ProspectAI, an independent side project. He reported using Claude Haiku and Sonnet 5.5 for approximately 80–90 pipeline runs per month. He estimated the cost at €0.05 per run; **my calculated monthly estimate** is €4–€4.50 (80–90 × €0.05), not a reported invoice total.

### Conversation summary

M.P. built ProspectAI as a CrewAI multi-agent investment analysis pipeline. Four agents cover market, technical, fundamental and investor strategy analysis, with a critic agent reviewing the work. External tools fetch data, deterministic code calculates the numbers, and language models interpret the results and explain them.

### Direct quotes

> "The numbers come from deterministic code, not from the model."

> "Roughly, it is 0.05€ per run."

> "Caching helped more when I was using previous generation of
> models, but now after I moved to 5.5 caching is disabled and
> consumption is much lower."

> "I would need to see quality of the output doesn’t drop with
> cheaper costs"

### Most surprising insight

His move to a newer model generation coincided with lower expenditure even though he disabled caching. I had assumed caching would always offer meaningful additional savings; this showed why I need to check each workload and model combination.

### Impact on product decisions

I used this feedback to evaluate cache benefits and costs for each model, explain quality trade-offs with task-specific evidence, and say plainly when a workload has little to save. His concern about output quality also suggests a future live side-by-side prompt comparison; I have not built that feature.

## Additional Customer Outreach

### Developer Outreach — Model Selection

I reached out to a developer working on optimizing Claude usage through a proxy, particularly around repeated context and unnecessary model expenditure.

The brief response highlighted an approach involving log analysis and comparing tasks across different models and reasoning effort levels.

This gave me an additional direction to explore with Prefix. Price comparisons alone cannot establish whether a cheaper model is suitable for a particular workload. Evaluating representative tasks across models could provide stronger evidence for recommendations.

I followed up with questions about monthly API expenditure, quality trade-offs and workloads responsible for excessive token consumption. I did not receive further answers before the submission deadline.

### Developer Outreach — Prompt Caching

I contacted another developer who had publicly discussed resolving prompt caching issues.

After receiving an initial response, I asked about the APIs being used, approximate monthly expenditure, how the caching issue was discovered, the resulting savings and what would make an optimization recommendation trustworthy.

I did not receive substantive answers to these questions before submission.

The outreach helped me identify questions for future research, particularly how developers verify that caching is working and how they distinguish theoretical savings from actual reductions in their bills.

## Research Limitations

I reached out to multiple developers during the assignment window. I did not obtain explicit permission to reproduce the additional private exchanges in full, so I have kept the outreach notes anonymous and excluded identifying details and private message transcripts.

Some follow-up questions remained unanswered within the submission window. I completed one detailed customer interview and recorded the additional outreach separately.

With more time, I would prioritize interviewing developers across different spending ranges and comparing Prefix's recommendations against their actual usage data.
