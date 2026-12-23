import { ImageResponse } from "next/og";
import { money } from "@/lib/formatting/money";
import type { PublicReportLookupResult } from "@/features/reports/types";

export const OG_IMAGE_SIZE = { width: 1200, height: 630 } as const;
export const OG_IMAGE_CONTENT_TYPE = "image/png";

/**
 * Inline SVG brand mark mirroring `src/app/icon.svg`.
 * Avoids special Unicode glyphs (like `≋`) that trigger runtime font fetches in Satori.
 */
function BrandLockup() {
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "row",
        alignItems: "center",
        gap: 14,
      }}
    >
      <svg
        width="44"
        height="44"
        viewBox="0 0 32 32"
        xmlns="http://www.w3.org/2000/svg"
      >
        <rect width="32" height="32" rx="6" fill="#087451" />
        <path
          d="M8 10h16M8 16h12M8 22h8"
          fill="none"
          stroke="#ffffff"
          strokeWidth="3"
          strokeLinecap="round"
        />
      </svg>
      <div
        style={{
          display: "flex",
          flexDirection: "row",
          alignItems: "baseline",
          fontSize: 38,
          fontWeight: 700,
          letterSpacing: -1.5,
          color: "#172c28",
        }}
      >
        <span>prefix</span>
        <span style={{ color: "#087451" }}>.</span>
      </div>
    </div>
  );
}

/**
 * Renders the default 1200x630 PNG social preview card for the Prefix homepage.
 */
export function renderHomeOgImage(): ImageResponse {
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        padding: "64px 72px",
        background: "#f8f9f5",
        color: "#172c28",
        fontFamily: "sans-serif",
        border: "12px solid #143d32",
      }}
    >
      <div
        style={{
          display: "flex",
          flexDirection: "row",
          justifyContent: "space-between",
          alignItems: "center",
        }}
      >
        <BrandLockup />
        <div
          style={{
            display: "flex",
            fontSize: 16,
            fontWeight: 700,
            letterSpacing: 2,
            color: "#087451",
            background: "#e7f3ec",
            border: "1px solid #b9dac7",
            borderRadius: 6,
            padding: "10px 16px",
          }}
        >
          LLM COST OPTIMIZER
        </div>
      </div>

      <div
        style={{
          display: "flex",
          flexDirection: "column",
          gap: 18,
        }}
      >
        <div
          style={{
            display: "flex",
            fontSize: 64,
            fontWeight: 700,
            letterSpacing: -2.4,
            lineHeight: 1.08,
            color: "#172c28",
          }}
        >
          Your AI bill could be smaller.
        </div>
        <div
          style={{
            display: "flex",
            fontSize: 26,
            lineHeight: 1.35,
            color: "#5c6b65",
            maxWidth: 920,
          }}
        >
          Compare 18 verified models across six providers with deterministic
          caching, batch, and routing math.
        </div>
      </div>

      <div
        style={{
          display: "flex",
          flexDirection: "row",
          justifyContent: "space-between",
          alignItems: "center",
          borderTop: "2px solid #dce3dc",
          paddingTop: 22,
        }}
      >
        <div
          style={{
            display: "flex",
            fontSize: 20,
            fontWeight: 600,
            color: "#143d32",
          }}
        >
          Spend less on AI. See exactly how.
        </div>
        <div
          style={{
            display: "flex",
            fontSize: 18,
            color: "#5c6b65",
          }}
        >
          prefix-iota.vercel.app
        </div>
      </div>
    </div>,
    { ...OG_IMAGE_SIZE },
  );
}

/**
 * Renders a 1200x630 PNG social preview card using Next.js `ImageResponse`.
 * Every multi-child container explicitly sets `display: "flex"` and `flexDirection`
 * for strict Satori compatibility. No private customer data is ever passed in.
 */
export function renderReportOgImage(
  result: PublicReportLookupResult,
): ImageResponse {
  if (result.status !== "ok") {
    return new ImageResponse(
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "64px 72px",
          background: "#f8f9f5",
          color: "#172c28",
          fontFamily: "sans-serif",
          border: "12px solid #143d32",
        }}
      >
        <BrandLockup />
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: 16,
          }}
        >
          <div
            style={{
              display: "flex",
              fontSize: 56,
              fontWeight: 700,
              letterSpacing: -2,
            }}
          >
            Report unavailable
          </div>
          <div
            style={{
              display: "flex",
              fontSize: 24,
              color: "#5c6b65",
            }}
          >
            Run a transparent LLM cost estimate using published API rates.
          </div>
        </div>
        <div
          style={{
            display: "flex",
            fontSize: 20,
            color: "#5c6b65",
          }}
        >
          Spend less on AI. See exactly how.
        </div>
      </div>,
      { ...OG_IMAGE_SIZE },
    );
  }

  const { report } = result;
  const isZero = report.monthlySavings <= 0;
  const isLow = report.savingsBand === "low";
  const heroValue = isLow
    ? money(report.monthlySavings)
    : money(report.annualSavings);
  const heroLabel = isLow
    ? "ESTIMATED MONTHLY SAVINGS"
    : "ESTIMATED ANNUAL SAVINGS";
  const heroSubtitle = isZero
    ? "No lower-cost eligible setup found under these assumptions."
    : isLow
      ? "Already close to efficient under these assumptions."
      : `${money(report.monthlySavings)} / month potential technical reduction`;

  const heroFontSize =
    heroValue.length > 13
      ? 62
      : heroValue.length > 11
        ? 74
        : heroValue.length > 8
          ? 88
          : 104;

  const badgeText = isZero ? "BASELINE SNAPSHOT" : "ESTIMATED SAVINGS";
  const currentText = money(report.baselineMonthly);
  const optimizedText = money(report.optimizedMonthly);
  const reductionText = `${report.savingsPercent.toFixed(1)}%`;

  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        padding: "56px 68px",
        background: "#f8f9f5",
        color: "#172c28",
        fontFamily: "sans-serif",
        border: "12px solid #143d32",
      }}
    >
      <div
        style={{
          display: "flex",
          flexDirection: "row",
          justifyContent: "space-between",
          alignItems: "center",
        }}
      >
        <BrandLockup />
        <div
          style={{
            display: "flex",
            fontSize: 16,
            fontWeight: 700,
            letterSpacing: 2,
            color: "#087451",
            background: "#e7f3ec",
            border: "1px solid #b9dac7",
            borderRadius: 6,
            padding: "10px 16px",
          }}
        >
          {badgeText}
        </div>
      </div>

      <div
        style={{
          display: "flex",
          flexDirection: "column",
          background: "#143d32",
          color: "#ffffff",
          borderRadius: 14,
          padding: "40px 44px",
          gap: 12,
        }}
      >
        <div
          style={{
            display: "flex",
            fontSize: 16,
            fontWeight: 700,
            letterSpacing: 2.2,
            color: "#96d9bc",
          }}
        >
          {heroLabel}
        </div>
        <div
          style={{
            display: "flex",
            fontSize: heroFontSize,
            fontWeight: 700,
            letterSpacing: -2.5,
            lineHeight: 1.05,
          }}
        >
          {heroValue}
        </div>
        <div
          style={{
            display: "flex",
            fontSize: 21,
            color: "#c9e7d8",
          }}
        >
          {heroSubtitle}
        </div>
      </div>

      <div
        style={{
          display: "flex",
          flexDirection: "row",
          justifyContent: "space-between",
          alignItems: "flex-end",
        }}
      >
        <div
          style={{
            display: "flex",
            flexDirection: "row",
            gap: 44,
          }}
        >
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: 4,
            }}
          >
            <div
              style={{
                display: "flex",
                fontSize: 14,
                color: "#5c6b65",
                letterSpacing: 1,
              }}
            >
              CURRENT / MO
            </div>
            <div
              style={{
                display: "flex",
                fontSize: 30,
                fontWeight: 700,
              }}
            >
              {currentText}
            </div>
          </div>
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: 4,
            }}
          >
            <div
              style={{
                display: "flex",
                fontSize: 14,
                color: "#5c6b65",
                letterSpacing: 1,
              }}
            >
              OPTIMIZED / MO
            </div>
            <div
              style={{
                display: "flex",
                fontSize: 30,
                fontWeight: 700,
                color: "#087451",
              }}
            >
              {optimizedText}
            </div>
          </div>
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: 4,
            }}
          >
            <div
              style={{
                display: "flex",
                fontSize: 14,
                color: "#5c6b65",
                letterSpacing: 1,
              }}
            >
              REDUCTION
            </div>
            <div
              style={{
                display: "flex",
                fontSize: 30,
                fontWeight: 700,
                color: "#087451",
              }}
            >
              {reductionText}
            </div>
          </div>
        </div>
        <div
          style={{
            display: "flex",
            fontSize: 18,
            color: "#5c6b65",
          }}
        >
          Spend less on AI. See exactly how.
        </div>
      </div>
    </div>,
    { ...OG_IMAGE_SIZE },
  );
}
