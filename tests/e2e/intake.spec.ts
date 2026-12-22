import { test, expect } from "@playwright/test";

const MOCK_EXTRACTION_RESPONSE = {
  ok: true,
  data: {
    workloads: [
      {
        id: "ai-draft-1",
        name: "Support chatbot",
        provider: "OpenAI",
        modelId: "",
        modelMention: "GPT models",
        modelStatus: "ambiguous",
        requests: 40_000,
        inputTokens: 2_000,
        outputTokens: 350,
        task: "Chat",
        quality: "Good enough is fine",
        prefixPercent: 50,
        batchPercent: 0,
        provenance: {
          name: "explicit",
          provider: "inferred",
          modelId: "missing",
          requests: "normalized",
          inputTokens: "inferred",
          outputTokens: "inferred",
          task: "explicit",
          quality: "inferred",
          prefixPercent: "inferred",
          batchPercent: "explicit",
        },
        assumptions: [
          "Estimated 2,000 input tokens from 'long system prompts'.",
        ],
        warnings: [
          'Model reference "GPT models" is ambiguous. Choose a specific model.',
        ],
      },
      {
        id: "ai-draft-2",
        name: "Nightly ticket classification",
        provider: "Anthropic",
        modelId: "claude-haiku-5-5",
        modelMention: "Claude Haiku 5.5",
        modelStatus: "matched",
        requests: 200_000,
        inputTokens: 400,
        outputTokens: 50,
        task: "Classification / Extraction",
        quality: "Cheapest that works",
        prefixPercent: 20,
        batchPercent: 100,
        provenance: {
          name: "explicit",
          provider: "explicit",
          modelId: "explicit",
          requests: "normalized",
          inputTokens: "inferred",
          outputTokens: "inferred",
          task: "explicit",
          quality: "inferred",
          prefixPercent: "inferred",
          batchPercent: "inferred",
        },
        assumptions: ["Nightly job marked 100% batch-eligible."],
        warnings: [],
      },
    ],
    assumptions: ["40k/200k shorthand converted to integer counts."],
    warnings: [],
    meta: {
      extractionVersion: "2026-12-22.1",
      model: "gemini-3.5-flash-lite",
      normalizedAt: "2026-12-22T12:00:00.000Z",
    },
  },
};

test("manual mode works when AI intake is disabled", async ({ page }) => {
  await page.route("**/api/intake", async (route) => {
    await route.fulfill({
      status: 503,
      contentType: "application/json",
      body: JSON.stringify({
        ok: false,
        error: {
          code: "AI_DISABLED",
          message:
            "AI extraction is currently disabled. You can enter your workload manually.",
        },
      }),
    });
  });
  await page.goto("/");
  await page.getByRole("tab", { name: "Describe your workload" }).click();
  await page.getByRole("button", { name: "Support bot + ticket job" }).click();
  await page.getByRole("button", { name: "Extract workload" }).click();
  await expect(
    page
      .getByRole("region", { name: "Describe your workload in plain English" })
      .getByRole("alert"),
  ).toContainText("disabled");
  await page.getByRole("button", { name: "Enter manually instead" }).click();
  await page.getByRole("button", { name: "Load example" }).click();
  await expect(page.getByLabel("Cost summary")).toContainText("$280.00");
});

test("mocked extraction enters editable review, flags inferred/missing fields, and requires confirmation", async ({
  page,
}) => {
  let requestCount = 0;
  await page.route("**/api/intake", async (route) => {
    requestCount += 1;
    await new Promise((resolve) => setTimeout(resolve, 250));
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(MOCK_EXTRACTION_RESPONSE),
    });
  });

  await page.goto("/");
  await page.getByRole("tab", { name: "Describe your workload" }).click();
  await page.getByRole("button", { name: "Support bot + ticket job" }).click();
  const extractBtn = page.getByRole("button", { name: "Extract workload" });
  await extractBtn.click();
  // Verify button is disabled while in-flight to prevent duplicate submissions
  await expect(page.getByRole("button", { name: /Extracting/ })).toBeDisabled();
  await expect(
    page.getByRole("region", { name: "Review extracted workloads" }),
  ).toBeVisible();
  expect(requestCount).toBe(1);

  // Cost summary has NOT been updated automatically before confirmation
  await expect(page.getByLabel("Cost summary")).toContainText("$0.00");
  await expect(
    page.getByRole("region", { name: "Optimization results" }),
  ).toHaveCount(0);

  // Inferred and Missing provenance badges are visibly rendered
  await expect(page.getByText("Inferred").first()).toBeVisible();
  await expect(page.getByText("Missing").first()).toBeVisible();

  // Attempting to confirm while required model is missing shows validation error
  await page
    .getByRole("button", { name: /Confirm & load into calculator/ })
    .click();
  await expect(
    page
      .getByRole("region", { name: "Review extracted workloads" })
      .getByRole("alert"),
  ).toContainText("Complete the highlighted required fields");

  // User edits both workloads: picks specific model for workload 1 and updates workload 2 volume
  const firstCard = page.locator(".review-card").first();
  await firstCard.getByLabel(/Model/).selectOption("gpt-6.2-sol");
  const secondCard = page.locator(".review-card").nth(1);
  await secondCard.getByLabel(/Requests \/ month/).fill("250000");

  // Confirm loads both reviewed workloads into calculator
  await page
    .getByRole("button", { name: /Confirm & load into calculator/ })
    .click();
  await expect(page.getByText("2 workloads")).toBeVisible();
  await expect(page.getByLabel("Cost summary")).not.toContainText("$0.00");

  // Pass both reviewed workloads into the deterministic savings optimizer
  await page.getByRole("button", { name: /Analyze savings/ }).click();
  await expect(page.getByText("ANALYSIS COMPLETE · 2 WORKLOADS")).toBeVisible();
  await expect(page.locator(".recommendation")).toHaveCount(2);

  // Raw natural-language input is never stored in localStorage
  const stored = await page.evaluate(() =>
    localStorage.getItem("prefix.workloads.v1"),
  );
  expect(stored).not.toContain("We run a support chatbot");
  expect(stored).toContain("250000");
});

test("extraction failure preserves existing manual workloads", async ({
  page,
}) => {
  await page.route("**/api/intake", async (route) => {
    await route.fulfill({
      status: 429,
      contentType: "application/json",
      body: JSON.stringify({
        ok: false,
        error: {
          code: "DAILY_BUDGET_EXHAUSTED",
          message:
            "AI extraction has reached its daily limit. You can still enter your workload manually.",
        },
      }),
    });
  });

  await page.goto("/");
  await page.getByRole("button", { name: "Load example" }).click();
  await expect(page.getByLabel("Cost summary")).toContainText("$280.00");

  await page.getByRole("tab", { name: "Describe your workload" }).click();
  await page.getByRole("button", { name: "Support bot + ticket job" }).click();
  await page.getByRole("button", { name: "Extract workload" }).click();
  await expect(
    page
      .getByRole("region", { name: "Describe your workload in plain English" })
      .getByRole("alert"),
  ).toContainText("AI extraction has reached its daily limit.");
  await expect(page.getByLabel("Cost summary")).toContainText("$280.00");
});

test("append vs replace protects existing manual workloads on confirm", async ({
  page,
}) => {
  await page.route("**/api/intake", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        ok: true,
        data: {
          ...MOCK_EXTRACTION_RESPONSE.data,
          workloads: [MOCK_EXTRACTION_RESPONSE.data.workloads[1]],
        },
      }),
    });
  });

  await page.goto("/");
  await page.getByRole("button", { name: "Load example" }).click();
  await page.getByRole("tab", { name: "Describe your workload" }).click();
  await page.getByRole("button", { name: "Daily doc summaries" }).click();
  await page.getByRole("button", { name: "Extract workload" }).click();
  await expect(
    page.getByText(/You already have 1 workload in the calculator/),
  ).toBeVisible();
  await page.getByRole("radio", { name: /Append/ }).check();
  await page
    .getByRole("button", { name: /Confirm & load into calculator/ })
    .click();
  await expect(page.getByText("2 workloads")).toBeVisible();
});

for (const [label, width, height] of [
  ["mobile", 360, 800],
  ["iphone", 390, 844],
] as const) {
  test(`${label}: intake and review stay within viewport`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.route("**/api/intake", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(MOCK_EXTRACTION_RESPONSE),
      });
    });
    await page.goto("/");
    await page.getByRole("tab", { name: "Describe your workload" }).click();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBe(true);
    await page
      .getByRole("button", { name: "Support bot + ticket job" })
      .click();
    await page.getByRole("button", { name: "Extract workload" }).click();
    await expect(
      page.getByRole("region", { name: "Review extracted workloads" }),
    ).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBe(true);
  });
}
