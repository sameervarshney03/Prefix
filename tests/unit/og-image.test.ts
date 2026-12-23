import { describe, expect, it } from "vitest";
import { renderHomeOgImage, renderReportOgImage } from "@/lib/reports/og-image";
import type { PublicReportView } from "@/features/reports/types";

const PNG_SIGNATURE = [137, 80, 78, 71, 13, 10, 26, 10];

function makeFixture(
  overrides: Partial<PublicReportView> = {},
): PublicReportView {
  return {
    publicId: "AbCdEfGhIjKlMnOpQrStUvWx",
    schemaVersion: 1,
    createdAt: "2026-12-23T12:00:00.000Z",
    pricingVersion: "2026-12-20.1",
    pricingChecked: "2026-12-20",
    savingsBand: "moderate",
    workloadCount: 1,
    baselineMonthly: 280,
    optimizedMonthly: 31.16,
    monthlySavings: 248.84,
    annualSavings: 2986.08,
    savingsPercent: 88.87,
    ledger: { model: 248.84, routing: 0, batch: 0, cache: 0 },
    committedDiscountPercent: 20,
    committedAdditionalSavings: 6.23,
    committedMonthly: 24.93,
    workloads: [],
    assumptions: [],
    ...overrides,
  };
}

function readPngHeader(buffer: ArrayBuffer) {
  const bytes = new Uint8Array(buffer);
  const signature = Array.from(bytes.slice(0, 8));
  const view = new DataView(buffer);
  // IHDR chunk starts at byte 8 (length 4, type "IHDR" 4, width 4, height 4).
  const width = view.getUint32(16, false);
  const height = view.getUint32(20, false);
  return { byteLength: bytes.byteLength, signature, width, height };
}

describe("Open Graph image rendering (real next/og ImageResponse)", () => {
  it("renders a valid 1200x630 PNG for normal savings", async () => {
    const response = renderReportOgImage({
      status: "ok",
      report: makeFixture(),
    });
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("image/png");
    const buffer = await response.arrayBuffer();
    const png = readPngHeader(buffer);
    expect(png.byteLength).toBeGreaterThan(5_000);
    expect(png.signature).toEqual(PNG_SIGNATURE);
    expect(png.width).toBe(1200);
    expect(png.height).toBe(630);
  });

  it("renders a valid 1200x630 PNG for zero savings", async () => {
    const response = renderReportOgImage({
      status: "ok",
      report: makeFixture({
        savingsBand: "low",
        baselineMonthly: 42.5,
        optimizedMonthly: 42.5,
        monthlySavings: 0,
        annualSavings: 0,
        savingsPercent: 0,
        ledger: { model: 0, routing: 0, batch: 0, cache: 0 },
      }),
    });
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("image/png");
    const png = readPngHeader(await response.arrayBuffer());
    expect(png.byteLength).toBeGreaterThan(5_000);
    expect(png.signature).toEqual(PNG_SIGNATURE);
    expect(png.width).toBe(1200);
    expect(png.height).toBe(630);
  });

  it("renders a valid 1200x630 PNG for large savings figures", async () => {
    const response = renderReportOgImage({
      status: "ok",
      report: makeFixture({
        savingsBand: "high",
        baselineMonthly: 250_000,
        optimizedMonthly: 147_119.34,
        monthlySavings: 102_880.66,
        annualSavings: 1_234_567.92,
        savingsPercent: 41.15,
      }),
    });
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("image/png");
    const png = readPngHeader(await response.arrayBuffer());
    expect(png.byteLength).toBeGreaterThan(5_000);
    expect(png.signature).toEqual(PNG_SIGNATURE);
    expect(png.width).toBe(1200);
    expect(png.height).toBe(630);
  });

  it("renders a valid 1200x630 PNG fallback for missing/unavailable reports", async () => {
    const response = renderReportOgImage({ status: "not_found" });
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("image/png");
    const png = readPngHeader(await response.arrayBuffer());
    expect(png.byteLength).toBeGreaterThan(5_000);
    expect(png.signature).toEqual(PNG_SIGNATURE);
    expect(png.width).toBe(1200);
    expect(png.height).toBe(630);
  });

  it("renders a valid 1200x630 PNG for the homepage default social card", async () => {
    const response = renderHomeOgImage();
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("image/png");
    const png = readPngHeader(await response.arrayBuffer());
    expect(png.byteLength).toBeGreaterThan(5_000);
    expect(png.signature).toEqual(PNG_SIGNATURE);
    expect(png.width).toBe(1200);
    expect(png.height).toBe(630);
  });
});
