import { test, expect } from "@playwright/test";

test("results are visible before email ask, save form validates, prevents double submit, and shows copy link", async ({
  page,
}) => {
  let postCount = 0;
  await page.route("**/api/reports", async (route) => {
    postCount += 1;
    await new Promise((resolve) => setTimeout(resolve, 250));
    await route.fulfill({
      status: 201,
      contentType: "application/json",
      body: JSON.stringify({
        ok: true,
        data: {
          publicId: "AbCdEfGhIjKlMnOpQrStUvWx",
          reportPath: "/report/AbCdEfGhIjKlMnOpQrStUvWx",
          reportUrl:
            "https://prefix.example.com/report/AbCdEfGhIjKlMnOpQrStUvWx",
          createdAt: "2026-12-23T12:00:00.000Z",
          savingsBand: "moderate",
          emailStatus: "sent",
          emailMessage: "Your report was saved and emailed to you.",
          isDuplicate: false,
        },
      }),
    });
  });

  await page.goto("/");
  await page.getByRole("button", { name: "Load example" }).click();
  await page.getByRole("button", { name: /Analyze savings/ }).click();

  // Full results visible immediately without asking for email first
  const results = page.getByRole("region", { name: "Optimization results" });
  await expect(results.locator(".annual-hero strong")).toBeVisible();
  await expect(page.getByLabel("Email address")).toHaveCount(0);

  // Open lead capture form
  await page.getByRole("button", { name: /Save \/ email my report/ }).click();
  await expect(
    page.getByText(/Anyone with the public link can see model names/),
  ).toBeVisible();

  // Inline validation on invalid email
  await page.getByLabel(/Email address/).fill("bad-email");
  await page.getByRole("button", { name: /Save & email report/ }).click();
  await expect(results.getByRole("alert")).toContainText(
    "Enter a valid email address.",
  );

  // Cancel preserves results
  await page.getByRole("button", { name: "Cancel" }).click();
  await expect(results.locator(".annual-hero strong")).toBeVisible();

  // Reopen, fill valid email + optional fields, submit once
  await page.getByRole("button", { name: /Save \/ email my report/ }).click();
  await page.getByLabel(/Email address/).fill("lead@example.com");
  await page.getByLabel("Company (optional)").fill("Acme Labs");
  await page.getByLabel("Role (optional)").fill("Engineering Lead");
  await page
    .getByLabel("Monthly LLM spend (optional)")
    .selectOption("$1,000–$4,999");

  await page.getByRole("button", { name: /Save & email report/ }).click();
  await expect(
    page.getByRole("button", { name: /Saving report/ }),
  ).toBeDisabled();
  await expect(
    page.getByText("Your report was saved and emailed to you."),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: /Copy shareable link/ }),
  ).toBeVisible();
  await expect(page.getByRole("link", { name: /Open report/ })).toHaveAttribute(
    "href",
    "/report/AbCdEfGhIjKlMnOpQrStUvWx",
  );
  expect(postCount).toBe(1);
});

test("email failure after persistence still returns saved report link", async ({
  page,
}) => {
  await page.route("**/api/reports", async (route) => {
    await route.fulfill({
      status: 201,
      contentType: "application/json",
      body: JSON.stringify({
        ok: true,
        data: {
          publicId: "ZyXwVuTsRqPoNmLkJiHgFeDc",
          reportPath: "/report/ZyXwVuTsRqPoNmLkJiHgFeDc",
          reportUrl:
            "https://prefix.example.com/report/ZyXwVuTsRqPoNmLkJiHgFeDc",
          createdAt: "2026-12-23T12:00:00.000Z",
          savingsBand: "moderate",
          emailStatus: "failed",
          emailMessage:
            "Your report was saved, but email delivery failed. Copy the link below — you don't need to recreate your report.",
          isDuplicate: false,
        },
      }),
    });
  });

  await page.goto("/");
  await page.getByRole("button", { name: "Load example" }).click();
  await page.getByRole("button", { name: /Analyze savings/ }).click();
  await page.getByRole("button", { name: /Save \/ email my report/ }).click();
  await page.getByLabel(/Email address/).fill("lead@example.com");
  await page.getByRole("button", { name: /Save & email report/ }).click();
  await expect(page.getByText(/email delivery failed/)).toBeVisible();
  await expect(
    page.getByRole("button", { name: /Copy shareable link/ }),
  ).toBeVisible();
});

test("save report form fits mobile viewport without horizontal overflow", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/");
  await page.getByRole("button", { name: "Load example" }).click();
  await page.getByRole("button", { name: /Analyze savings/ }).click();
  await page.getByRole("button", { name: /Save \/ email my report/ }).click();
  await expect(page.getByLabel(/Email address/)).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
});

test("malformed public report link returns 404 page safely", async ({
  page,
}) => {
  const response = await page.goto("/report/invalid-short-id");
  expect(response?.status()).toBe(404);
  await expect(
    page.getByRole("heading", { name: /couldn't find that report/i }),
  ).toBeVisible();
});

test("hero removes reassurance row and keeps layout clean across desktop and mobile", async ({
  page,
}) => {
  for (const [width, height] of [
    [1440, 900],
    [360, 800],
  ] as const) {
    await page.setViewportSize({ width, height });
    await page.goto("/");
    const hero = page.locator(".hero");
    await expect(hero).toBeVisible();
    await expect(hero).not.toContainText("Free to use");
    await expect(hero).not.toContainText("No login required");
    await expect(hero).not.toContainText("Your data stays local");
    await expect(page.locator(".trust")).toHaveCount(0);
    await expect(
      hero.getByRole("link", { name: /Analyze my costs/ }),
    ).toBeVisible();
    await expect(
      hero.getByRole("link", { name: /Try an example/ }),
    ).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBe(true);
  }
});

test("opengraph-image endpoint returns valid 1200x630 PNG response", async ({
  request,
}) => {
  const res = await request.get("/report/invalid-short-id/opengraph-image");
  expect(res.status()).toBe(200);
  expect(res.headers()["content-type"]).toContain("image/png");
  const buf = await res.body();
  expect(buf.length).toBeGreaterThan(5_000);
  expect(Array.from(buf.subarray(0, 8))).toEqual([
    137, 80, 78, 71, 13, 10, 26, 10,
  ]);
  expect(buf.readUInt32BE(16)).toBe(1200);
  expect(buf.readUInt32BE(20)).toBe(630);
});

test("homepage sets default OG/Twitter metadata and serves valid 1200x630 PNG", async ({
  page,
  request,
}) => {
  await page.goto("/");
  await expect(page.locator('meta[property="og:title"]')).toHaveAttribute(
    "content",
    /Prefix/,
  );
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute(
    "content",
    /opengraph-image/,
  );
  await expect(page.locator('meta[name="twitter:card"]')).toHaveAttribute(
    "content",
    "summary_large_image",
  );

  const res = await request.get("/opengraph-image");
  expect(res.status()).toBe(200);
  expect(res.headers()["content-type"]).toContain("image/png");
  const buf = await res.body();
  expect(buf.length).toBeGreaterThan(5_000);
  expect(Array.from(buf.subarray(0, 8))).toEqual([
    137, 80, 78, 71, 13, 10, 26, 10,
  ]);
  expect(buf.readUInt32BE(16)).toBe(1200);
  expect(buf.readUInt32BE(20)).toBe(630);
});

test("optional consultation consent defaults unchecked and sends explicit choice", async ({
  page,
}) => {
  const capturedBodies: Array<Record<string, unknown>> = [];
  await page.route("**/api/reports", async (route) => {
    capturedBodies.push(route.request().postDataJSON());
    await route.fulfill({
      status: 201,
      contentType: "application/json",
      body: JSON.stringify({
        ok: true,
        data: {
          publicId: "AbCdEfGhIjKlMnOpQrStUvWx",
          reportPath: "/report/AbCdEfGhIjKlMnOpQrStUvWx",
          reportUrl:
            "https://prefix.example.com/report/AbCdEfGhIjKlMnOpQrStUvWx",
          createdAt: "2026-12-23T12:00:00.000Z",
          savingsBand: "high",
          emailStatus: "skipped_unconfigured",
          emailMessage: "Your report was saved.",
          isDuplicate: false,
        },
      }),
    });
  });

  await page.goto("/");
  await page.getByRole("button", { name: "Load example" }).click();
  await page.getByLabel("Requests / month").first().fill("500000");
  await page.getByRole("button", { name: /Analyze savings/ }).click();
  await page
    .getByRole("button", { name: /Save report & request intro/ })
    .click();

  const consultationBox = page.getByLabel(/interested in a Meterline/i);
  await expect(consultationBox).not.toBeChecked();

  await page.getByLabel(/Email address/).fill("optout@example.com");
  await page.getByRole("button", { name: /Save & email report/ }).click();
  await expect(page.getByText("Your report was saved.")).toBeVisible();
  expect(capturedBodies[0].intent).toBe("save_report");
  expect(capturedBodies[0].consentConsultationContact).toBe(false);
});
