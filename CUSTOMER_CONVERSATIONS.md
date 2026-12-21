# Customer conversations — interview worksheet

I have recorded one genuine conversation. I still need two more conversations with people who pay for LLM APIs.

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

I plan to evaluate cache benefits and their costs for each model, explain quality trade-offs using task-specific evidence, and be honest when an already-efficient workload has little to save. His concern about output quality also suggests value in side-by-side model comparisons. These are product directions, not features I claim to have shipped.

## Conversation 2

- Date and duration:
- Name or initials (with permission):
- Role and company stage:
- Approximate monthly LLM spend:
- Direct quote 1 (verbatim):
- Direct quote 2 (verbatim):
- Direct quote 3 (verbatim):
- Most surprising observation:
- What changed in the product:
- Notes:

## Conversation 3

- Date and duration:
- Name or initials (with permission):
- Role and company stage:
- Approximate monthly LLM spend:
- Direct quote 1 (verbatim):
- Direct quote 2 (verbatim):
- Direct quote 3 (verbatim):
- Most surprising observation:
- What changed in the product:
- Notes:
