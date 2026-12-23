import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PublicReportView } from "@/components/results/public-report-view";
import { buildPublicReportUrl } from "@/features/reports/public";
import { money } from "@/lib/formatting/money";
import { resolveAppOrigin } from "@/lib/reports/config";
import { loadPublicReport } from "@/lib/reports/report-service";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ publicId: string }>;
}): Promise<Metadata> {
  const { publicId } = await params;
  const origin = resolveAppOrigin() ?? "http://localhost:4317";
  const result = await loadPublicReport(publicId);

  if (result.status !== "ok") {
    return {
      title: "Report unavailable — Prefix",
      description:
        "This shared LLM cost optimization report is unavailable or has been revoked.",
      robots: { index: false, follow: false },
    };
  }

  const { report } = result;
  const canonicalUrl = buildPublicReportUrl(origin, report.publicId);
  const ogImageUrl = `${canonicalUrl}/opengraph-image`;
  const title =
    report.savingsBand === "low"
      ? `Prefix Cost Report — ${money(report.baselineMonthly)}/mo baseline`
      : `Prefix Cost Report — ${money(report.monthlySavings)}/mo est. savings`;
  const description = `Estimated ${money(report.baselineMonthly)} → ${money(report.optimizedMonthly)}/month (${report.savingsPercent.toFixed(1)}% reduction, ${money(report.annualSavings)}/year). Calculated from published rates checked ${report.pricingChecked}.`;

  return {
    title,
    description,
    robots: { index: false, follow: false },
    alternates: { canonical: canonicalUrl },
    openGraph: {
      type: "article",
      url: canonicalUrl,
      title,
      description,
      siteName: "Prefix",
      images: [
        {
          url: ogImageUrl,
          width: 1200,
          height: 630,
          alt: `Prefix estimated savings summary: ${money(report.monthlySavings)} per month`,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [ogImageUrl],
    },
  };
}

function StatusCard({
  eyebrow,
  title,
  message,
}: {
  eyebrow: string;
  title: string;
  message: string;
}) {
  return (
    <main className="container public-status-main">
      <div className="result-panel public-status-card">
        <span className="eyebrow">{eyebrow}</span>
        <h1>{title}</h1>
        <p>{message}</p>
        <div className="review-actions">
          <Link className="button" href="/#calculator">
            Analyze your own workload
          </Link>
          <Link className="button secondary" href="/">
            Back to Prefix
          </Link>
        </div>
      </div>
    </main>
  );
}

export default async function PublicReportPage({
  params,
}: {
  params: Promise<{ publicId: string }>;
}) {
  const { publicId } = await params;
  const result = await loadPublicReport(publicId);

  if (result.status === "invalid_id" || result.status === "not_found") {
    notFound();
  }

  if (result.status === "revoked") {
    return (
      <StatusCard
        eyebrow="REPORT REVOKED"
        title="This report link is no longer active."
        message="The owner or administrator revoked this shared snapshot. You can run a fresh estimate anytime."
      />
    );
  }

  if (result.status === "unsupported_version") {
    return (
      <StatusCard
        eyebrow="UNSUPPORTED SNAPSHOT"
        title="This report format is no longer supported."
        message="This older report snapshot cannot be rendered safely. Run a new analysis using the latest catalog."
      />
    );
  }

  if (result.status === "invalid_snapshot") {
    return (
      <StatusCard
        eyebrow="INVALID SNAPSHOT"
        title="This report snapshot couldn't be read."
        message="The saved snapshot data appears incomplete or corrupted. Please run a fresh analysis."
      />
    );
  }

  if (
    result.status === "missing_config" ||
    result.status === "auth_error" ||
    result.status === "permissions_error" ||
    result.status === "network_error" ||
    result.status === "error"
  ) {
    return (
      <StatusCard
        eyebrow="TEMPORARILY UNAVAILABLE"
        title="We couldn't load this report right now."
        message="The report store is unavailable or not configured. Please try again shortly or run a local estimate."
      />
    );
  }

  const origin = resolveAppOrigin() ?? "http://localhost:4317";
  const shareUrl = buildPublicReportUrl(origin, result.report.publicId);

  return <PublicReportView report={result.report} shareUrl={shareUrl} />;
}
