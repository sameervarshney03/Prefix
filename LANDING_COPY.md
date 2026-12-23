# Landing copy

Hero headline (6 words): **Your AI bill could be smaller.**

Subheadline (15 words): **Understand your LLM spend today. Build a clearer picture of where your next dollar goes.**

Primary CTA: **Analyze my costs**. Secondary: **Try an example**.

Tagline: **Spend less on AI. See exactly how.**

## Brand positioning

I chose the name Prefix as a reference to prompt prefix caching, where reusing repeated prompt content lowers LLM inference cost. It fits the product's goal of spotting avoidable spend across model choice, caching, batching, and routing, and it's short and familiar to developers.

## Social proof block

**Mocked/illustrative preview note:** The hero cost preview is explicitly labeled **Example data** and is not a customer benchmark or measured Prefix result.

**Customer research quote (not a Prefix product endorsement):** **M.P., developer behind ProspectAI:** “I would need to see quality of the output doesn’t drop with cheaper costs.” He gave permission to quote him by initials. I don't yet have a paying customer or measured Prefix savings outcome to quote.

## FAQ

1. **Is my data stored?** Valid confirmed workloads are saved in this browser's `localStorage` so your draft survives reloads. If you use **Describe your workload**, your plain-English text is sent to `POST /api/intake` only when you click **Extract workload** and isn't saved to `localStorage`. If you save a report, your email and optional company details are stored privately while the shared report URL contains only redacted models, generic task labels, volumes, and estimated savings. Don't enter secrets or confidential customer data.
2. **How accurate is this?** Estimates use your token counts and published standard text rates checked on 20 December 2026. Real invoices can differ due to reasoning tokens, tool fees, retries, taxes, regional premiums, and negotiated discounts.
3. **Will a cheaper model work just as well?** Not always. The analysis checks task-specific quality tiers and technical context/output limits, but every placement is a starting judgment. Test any model change on your own prompts before switching production traffic.
4. **Do I need an API key or account?** No. The manual calculator and deterministic savings analysis need neither an account nor an API key.
5. **Can I share or email my report?** Yes, once backend persistence and email delivery are configured. Saved reports produce an unlisted, redacted share link with social previews.
