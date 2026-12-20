import { test, expect } from "@playwright/test";
for (const [label, width, height] of [
  ["mobile", 320, 800],
  ["tablet", 768, 1024],
  ["desktop", 1440, 1000],
] as const) {
  test(`${label}: layout, navigation, calculator and persistence`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (msg) => {
      if (msg.type() === "error")
        errors.push(`${msg.text()} (${msg.location().url})`);
    });
    await page.goto("/");
    await expect(
      page.getByRole("button", { name: "Load example" }),
    ).toBeEnabled();
    await page.getByRole("link", { name: "Try an example" }).click();
    await expect(page.getByLabel("Cost summary")).toContainText("$280.00");
    await page.getByLabel("Requests / month", { exact: true }).fill("10000");
    await expect(page.getByLabel("Cost summary")).toContainText("$70.00");
    await page.reload();
    await expect(
      page.getByLabel("Requests / month", { exact: true }),
    ).toHaveValue("10000");
    await page.getByRole("button", { name: "Duplicate workload 1" }).click();
    await expect(page.getByLabel("Cost summary")).toContainText("$140.00");
    await page.getByRole("button", { name: "Remove workload 2" }).click();
    await page
      .getByLabel("Repeated input prefix (%)", { exact: true })
      .fill("60");
    await expect(page.getByLabel("Repeated prefix slider")).toHaveValue("60");
    await page.getByLabel("Requests / month", { exact: true }).fill("-1");
    await expect(
      page.getByLabel("Requests / month", { exact: true }),
    ).toHaveAttribute("aria-invalid", "true");
    await expect(page.getByLabel("Cost summary")).toContainText(
      "Check the highlighted fields",
    );
    await page.getByRole("button", { name: "Reset", exact: true }).click();
    await expect(page.getByLabel("Cost summary")).toContainText("$0.00");
    await page.getByRole("button", { name: "Add workload" }).click();
    await expect(page.getByLabel("Workload name", { exact: true })).toHaveCount(
      2,
    );
    await page.getByRole("button", { name: "02 New workload" }).click();
    await expect(
      page.getByRole("button", { name: "02 New workload" }),
    ).toHaveAttribute("aria-expanded", "false");
    await page
      .getByRole("navigation")
      .getByRole("link", { name: "Methodology" })
      .click();
    await expect(page).toHaveURL(/#methodology/);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBe(true);
    expect(errors).toEqual([]);
    await page.screenshot({
      path: `test-results/${label}.png`,
      fullPage: true,
    });
  });
}
test("corrupted storage is recovered with a visible message", async ({
  page,
}) => {
  await page.addInitScript(() =>
    localStorage.setItem("prefix.workloads.v1", "{bad"),
  );
  await page.goto("/");
  await expect(
    page.getByRole("status").filter({ hasText: "Invalid saved draft" }),
  ).toBeVisible();
  await expect(page.getByLabel("Cost summary")).toContainText("$0.00");
});
test("blocked storage keeps calculator functional", async ({ page }) => {
  await page.addInitScript(() => {
    Storage.prototype.setItem = () => {
      throw new Error("blocked");
    };
  });
  await page.goto("/");
  await page.getByRole("button", { name: "Load example" }).click();
  await expect(
    page.getByText("Could not save on this device.", { exact: false }),
  ).toBeVisible();
  await expect(page.getByLabel("Cost summary")).toContainText("$280.00");
});

test("keyboard controls, model changes, help and source navigation", async ({
  page,
}) => {
  await page.goto("/");
  await page.keyboard.press("Tab");
  await expect(
    page.getByRole("link", { name: "Skip to content" }),
  ).toBeFocused();
  await page.getByRole("button", { name: "Load example" }).click();
  await page
    .getByLabel("Model", { exact: true })
    .selectOption("claude-haiku-5-5");
  await expect(page.getByLabel("Cost summary")).toContainText("$14.00");
  const slider = page.getByLabel("Repeated prefix slider");
  await slider.focus();
  await page.keyboard.press("ArrowRight");
  await expect(
    page.getByLabel("Repeated input prefix (%)", { exact: true }),
  ).toHaveValue("40.1");
  await page.getByText("What is a token?", { exact: true }).click();
  await expect(
    page.getByText("Tokens are pieces of text processed by a model.", {
      exact: false,
    }),
  ).toBeVisible();
  await page.getByText("Is my data stored?", { exact: false }).click();
  await expect(
    page.getByText("Valid workloads are saved in this browser", {
      exact: false,
    }),
  ).toBeVisible();
  const anchors = await page
    .locator('a[href^="#"]')
    .evaluateAll((links) =>
      links
        .map((link) => link.getAttribute("href"))
        .filter((href) => href && href !== "#"),
    );
  for (const anchor of anchors)
    await expect(page.locator(anchor!)).toHaveCount(1);
  await expect(
    page.getByRole("link", { name: "Claude Sonnet 5.5 ↗", exact: true }),
  ).toHaveAttribute(
    "href",
    "https://platform.claude.com/docs/en/about-claude/pricing",
  );
});

test("provider switch resets model and shows verified rate details", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Load example" }).click();
  await page.getByLabel("Provider", { exact: true }).selectOption("Groq");
  await expect(page.getByLabel("Model", { exact: true })).toHaveValue(
    "openai/gpt-oss-120b",
  );
  await expect(page.getByLabel("Cost summary")).toContainText("$31.16");
  await expect(page.locator(".rate-note")).toContainText("131,072 context");
  await expect(
    page.getByRole("link", { name: "Official pricing" }),
  ).toHaveAttribute("href", "https://console.groq.com/docs/models");
  await page.getByLabel("Provider", { exact: true }).selectOption("OpenAI");
  await expect(page.getByLabel("Model", { exact: true })).toHaveValue(
    "gpt-6.3-astra",
  );
  await expect(page.getByLabel("Cost summary")).toContainText("$1,120.00");
});

test("saved legacy model does not break calculator", async ({ page }) => {
  await page.addInitScript(() =>
    localStorage.setItem(
      "prefix.workloads.v1",
      JSON.stringify({
        version: 1,
        workloads: [
          {
            id: "old",
            name: "Old workload",
            provider: "Anthropic",
            modelId: "claude-sonnet-4-6",
            requests: 100,
            inputTokens: 1000,
            outputTokens: 100,
            task: "Chat",
            quality: "Good enough is fine",
            prefixPercent: 0,
            batchPercent: 0,
          },
        ],
      }),
    ),
  );
  await page.goto("/");
  await expect(
    page.getByRole("status").filter({ hasText: "Invalid saved draft" }),
  ).toBeVisible();
  await expect(page.getByLabel("Cost summary")).toContainText("$0.00");
});
