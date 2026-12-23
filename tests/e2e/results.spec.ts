import { test, expect } from "@playwright/test";

for (const [label, width, height] of [
  ["wide", 1920, 1080],
  ["desktop", 1440, 900],
  ["small desktop", 1024, 768],
  ["tablet", 768, 1024],
  ["mobile", 390, 844],
  ["small mobile", 360, 800],
] as const) {
  test(`${label}: savings analysis stays within viewport`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("console", (message) => {
      if (message.type() === "error") errors.push(message.text());
    });
    await page.goto("/");
    await page.getByRole("button", { name: "Load example" }).click();
    await page.getByRole("button", { name: /Analyze savings/ }).click();
    await expect(
      page.getByRole("region", { name: "Optimization results" }),
    ).toBeVisible();
    await expect(
      page.getByRole("region", { name: "Savings waterfall chart" }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: /Edit workloads/ }),
    ).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    expect(errors).toEqual([]);
    await page.screenshot({
      path: `test-results/results-${label.replace(" ", "-")}.png`,
      fullPage: true,
    });
    if (label === "desktop" || label === "mobile")
      await page
        .getByRole("region", { name: "Optimization results" })
        .screenshot({ path: `test-results/phase3-results-${label}.png` });
  });
}

test("simulator updates metrics, waterfall and recommendations together", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Load example" }).click();
  await page
    .getByLabel("Quality requirement", { exact: true })
    .selectOption("Cheapest that works");
  await page.getByRole("button", { name: /Analyze savings/ }).click();
  const results = page.getByRole("region", { name: "Optimization results" });
  const initial = await results.locator(".annual-hero strong").textContent();
  await page.getByLabel("Repeated prefix simulation").fill("100");
  await page.getByLabel("Estimated cache hit rate simulation").fill("100");
  await expect(results.locator(".annual-hero strong")).not.toHaveText(initial!);
  const optimized = await results
    .locator(".results-kpis strong")
    .nth(1)
    .textContent();
  await expect(results.locator(".waterfall-row.final b")).toHaveText(
    optimized!,
  );
  await expect(results.locator(".recommendation-metrics b").nth(1)).toHaveText(
    optimized!,
  );
  const routeBefore = await results
    .locator(".simulator .routing-preview")
    .textContent();
  await page.getByLabel("Easy-request routing share simulation").fill("80");
  await expect(results.locator(".simulator .routing-preview")).not.toHaveText(
    routeBefore!,
  );
  await page.getByRole("button", { name: /Reset simulation/ }).click();
  await expect(page.getByLabel("Repeated prefix simulation")).toHaveValue("40");
  await expect(
    page.getByLabel("Estimated cache hit rate simulation"),
  ).toHaveValue("60");
});

test("multiple workloads and threshold messaging are honest", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Load example" }).click();
  await page.getByRole("button", { name: "Add workload" }).click();
  await page.getByRole("button", { name: /Analyze savings/ }).click();
  await expect(page.getByText("ANALYSIS COMPLETE · 2 WORKLOADS")).toBeVisible();
  await expect(page.locator(".recommendation")).toHaveCount(2);
  await page.getByRole("button", { name: /Edit workloads/ }).click();
  await expect(page).toHaveURL(/#calculator|\/$/);
  await page.getByRole("button", { name: "Reset", exact: true }).click();
  await expect(
    page.getByText(
      "Workload inputs changed. Analyze savings again to refresh the results.",
    ),
  ).toBeVisible();
  await expect(
    page.getByRole("region", { name: "Optimization results" }),
  ).toHaveCount(0);
  await page.getByRole("button", { name: /Analyze savings/ }).click();
  await expect(
    page.getByText("Your setup may already be efficient."),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: /price-drop signup/i }),
  ).toBeEnabled();
});

test("large savings shows separate fictional commitment scenario", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Load example" }).click();
  await page.getByLabel("Requests / month", { exact: true }).fill("1000000");
  await page.getByRole("button", { name: /Analyze savings/ }).click();
  await expect(page.getByText("Explore a Meterline commitment.")).toBeVisible();
  await expect(
    page.getByText("hypothetical 20% commitment discount", { exact: false }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: /Save report & request intro/i }),
  ).toBeEnabled();
});
