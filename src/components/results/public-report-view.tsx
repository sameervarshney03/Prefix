"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Check,
  Copy,
  Download,
  Loader2,
  Share2,
  ShieldCheck,
} from "lucide-react";
import { money } from "@/lib/formatting/money";
import { downloadReportPng } from "@/lib/reports/download-image";
import type { PublicReportView as PublicReportData } from "@/features/reports/types";

const STEP_LABELS = {
  model: "Model switch",
  routing: "Routing",
  batch: "Batch",
  cache: "Prompt cache",
} as const;

type StepKey = keyof typeof STEP_LABELS;

export function PublicReportView({
  report,
  shareUrl,
}: {
  report: PublicReportData;
  shareUrl: string;
}) {
  const [copied, setCopied] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [shareNote, setShareNote] = useState<string | null>(null);
  const [shareError, setShareError] = useState<string | null>(null);
  const downloadInFlightRef = useRef(false);

  const imageEndpoint = `/report/${encodeURIComponent(report.publicId)}/opengraph-image`;

  const formattedDate = new Intl.DateTimeFormat("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  }).format(new Date(report.createdAt));

  const max = report.baselineMonthly || 1;
  let remaining = report.baselineMonthly;
  const rows = (Object.keys(STEP_LABELS) as StepKey[]).map((step) => {
    const amount = report.ledger[step];
    const next = remaining - amount;
    const row = { step, amount, before: remaining, after: next };
    remaining = next;
    return row;
  });

  const handleCopy = async () => {
    setShareError(null);
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setShareNote("Link copied.");
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setShareNote(null);
      setShareError(
        "Could not copy automatically. Copy the URL from your browser bar.",
      );
    }
  };

  const handleDownloadImage = async () => {
    if (downloadInFlightRef.current || downloading) return;
    downloadInFlightRef.current = true;
    setDownloading(true);
    setShareError(null);
    setShareNote("Preparing savings image…");
    try {
      const result = await downloadReportPng(imageEndpoint);
      if (!result.ok) {
        setShareNote(null);
        setShareError(result.message);
        return;
      }
      setShareNote("Savings image downloaded.");
    } finally {
      downloadInFlightRef.current = false;
      setDownloading(false);
    }
  };

  const handleShare = async () => {
    if (
      typeof navigator !== "undefined" &&
      typeof navigator.share === "function"
    ) {
      try {
        await navigator.share({
          title: `Prefix Cost Report (${money(report.monthlySavings)}/mo est. savings)`,
          text: `Estimated LLM optimization report: ${money(report.baselineMonthly)} -> ${money(report.optimizedMonthly)}/month.`,
          url: shareUrl,
        });
        return;
      } catch {
        // User cancelled or share unavailable; fall back to copy.
      }
    }
    await handleCopy();
  };

  return (
    <div className="public-report-shell">
      <header className="site-header">
        <div className="container nav">
          <Link className="brand" href="/" aria-label="Prefix home">
            <span className="brand-mark" aria-hidden="true">
              ≋
            </span>
            prefix<span className="brand-dot">.</span>
          </Link>
          <div className="public-nav-actions">
            <button
              type="button"
              className="button secondary nav-cta"
              onClick={handleCopy}
            >
              {copied ? <Check size={15} /> : <Copy size={15} />}
              {copied ? "Copied" : "Copy link"}
            </button>
            <button
              type="button"
              className="button secondary nav-cta"
              onClick={handleShare}
            >
              <Share2 size={15} /> Share
            </button>
            <button
              type="button"
              className="button secondary nav-cta"
              disabled={downloading}
              onClick={handleDownloadImage}
            >
              {downloading ? (
                <Loader2 size={15} className="spin" aria-hidden="true" />
              ) : (
                <Download size={15} aria-hidden="true" />
              )}
              {downloading ? "Downloading…" : "Download image"}
            </button>
          </div>
        </div>
      </header>

      <main id="main" className="container public-report-main">
        <div className="results-header">
          <div>
            <span className="eyebrow">
              SHARED REPORT · CREATED {formattedDate.toUpperCase()} UTC ·{" "}
              {report.workloadCount} WORKLOAD
              {report.workloadCount === 1 ? "" : "S"}
            </span>
            <h1>Estimated LLM savings snapshot.</h1>
            <p>
              Immutable snapshot calculated from published list prices checked{" "}
              {report.pricingChecked} (version {report.pricingVersion}). Actual
              invoices may differ.
            </p>
          </div>
          <Link className="button" href="/#calculator">
            Analyze your own workload <ArrowRight size={16} />
          </Link>
        </div>

        {shareError && (
          <p
            className="intake-alert intake-alert-error public-share-note"
            role="alert"
          >
            {shareError}
          </p>
        )}

        {shareNote && !shareError && (
          <p
            className="intake-alert intake-alert-status public-share-note"
            role="status"
          >
            {shareNote}
          </p>
        )}

        <div className="results-hero">
          <div className="annual-hero">
            <span className="eyebrow">POTENTIAL ANNUAL TECHNICAL SAVINGS</span>
            <strong>{money(report.annualSavings)}</strong>
            <p>
              {report.savingsBand === "low"
                ? "Limited savings under these assumptions. That setup looks close to efficient."
                : "Modeled technical opportunity, subject to quality and traffic validation."}
            </p>
          </div>
          <div className="results-kpis">
            <div>
              <span>Current / month</span>
              <strong>{money(report.baselineMonthly)}</strong>
            </div>
            <div>
              <span>Optimized / month</span>
              <strong>{money(report.optimizedMonthly)}</strong>
            </div>
            <div>
              <span>Monthly savings</span>
              <strong>{money(report.monthlySavings)}</strong>
            </div>
            <div>
              <span>Reduction</span>
              <strong>{report.savingsPercent.toFixed(1)}%</strong>
            </div>
          </div>
        </div>

        <section
          className="result-panel waterfall-panel public-panel-gap"
          aria-label="Savings breakdown"
        >
          <div className="panel-heading">
            <div>
              <span className="eyebrow">OPTIMIZATION CONTRIBUTIONS</span>
              <h2>Follow every dollar.</h2>
            </div>
            <span className="fine">Ordered ledger · no double-counting</span>
          </div>
          <div
            className="waterfall"
            role="group"
            aria-label="Monthly cost waterfall"
          >
            <div className="waterfall-row">
              <span>Original</span>
              <div className="waterfall-track">
                <div
                  className="waterfall-fill start"
                  style={{ width: `${(report.baselineMonthly / max) * 100}%` }}
                />
              </div>
              <b>{money(report.baselineMonthly)}</b>
            </div>
            {rows.map(({ step, amount, before, after }) => (
              <div className="waterfall-row" key={step}>
                <span>{STEP_LABELS[step]}</span>
                <div className="waterfall-track">
                  {amount !== 0 && (
                    <div
                      className={`waterfall-fill change ${amount < 0 ? "increase" : ""}`}
                      style={{
                        left: `${Math.max(0, ((amount >= 0 ? after : before) / max) * 100)}%`,
                        width: `${(Math.abs(amount) / max) * 100}%`,
                      }}
                    />
                  )}
                </div>
                <b>
                  {amount === 0
                    ? money(0)
                    : `${amount < 0 ? "+" : "−"}${money(Math.abs(amount))}`}
                </b>
              </div>
            ))}
            <div className="waterfall-row final">
              <span>Optimized</span>
              <div className="waterfall-track">
                <div
                  className="waterfall-fill end"
                  style={{ width: `${(report.optimizedMonthly / max) * 100}%` }}
                />
              </div>
              <b>{money(report.optimizedMonthly)}</b>
            </div>
          </div>
          <p className="fine">
            Separate hypothetical Meterline scenario: another{" "}
            {money(report.committedAdditionalSavings)} / month off the remaining{" "}
            {money(report.optimizedMonthly)} at an assumed{" "}
            {report.committedDiscountPercent}% commitment discount. Not included
            in the headline savings above.
          </p>
        </section>

        <div className="result-intro">
          <span>WORKLOAD BREAKDOWN</span>
          <p>
            Free-text workload names, emails, and company details are excluded
            from shared links.
          </p>
        </div>

        <div className="recommendation-list">
          {report.workloads.map((w) => (
            <article key={w.index} className="recommendation">
              <div className="recommendation-top">
                <div>
                  <span className="eyebrow">{w.task}</span>
                  <h3>{w.label}</h3>
                  <p>
                    {w.originalProvider} · {w.originalModelName} →{" "}
                    {w.routeModelName
                      ? `${w.originalModelName} + ${w.routeModelName}`
                      : w.recommendedModelName}
                  </p>
                </div>
                <strong>
                  {money(w.monthlySavings)} <small>/ month</small>
                </strong>
              </div>
              <p className="recommendation-copy">{w.recommendation}</p>
              <div className="recommendation-metrics">
                <span>
                  Requests / month <b>{w.requests.toLocaleString("en-US")}</b>
                </span>
                <span>
                  Avg. tokens{" "}
                  <b>
                    {w.inputTokens.toLocaleString("en-US")} in /{" "}
                    {w.outputTokens.toLocaleString("en-US")} out
                  </b>
                </span>
                <span>
                  Current → Optimized{" "}
                  <b>
                    {money(w.baselineMonthly)} → {money(w.optimizedMonthly)}
                  </b>
                </span>
                <span>
                  Quality tier <b>{w.qualityTier}</b>
                </span>
              </div>
            </article>
          ))}
        </div>

        <section
          className="result-panel public-panel-gap"
          aria-label="Assumptions and privacy"
        >
          <div className="summary-note public-privacy-box">
            <ShieldCheck size={19} aria-hidden="true" />
            <div>
              <b>Unlisted, redacted snapshot</b>
              <p>
                This page contains no email address, company name, role, raw
                prompt, or user-defined workload name. It is marked noindex so
                search engines avoid indexing it, though anyone with this link
                can view it.
              </p>
            </div>
          </div>
          <ul className="public-assumptions">
            {report.assumptions.map((item) => (
              <li key={item} className="fine">
                {item}
              </li>
            ))}
          </ul>
          <div className="review-actions">
            <Link className="button" href="/#calculator">
              Analyze your own workload <ArrowRight size={16} />
            </Link>
            <button
              type="button"
              className="button secondary"
              onClick={handleCopy}
            >
              {copied ? <Check size={15} /> : <Copy size={15} />}
              {copied ? "Copied link" : "Copy shareable link"}
            </button>
          </div>
        </section>
      </main>

      <footer className="container footer">
        <div>
          <Link className="brand" href="/">
            <span className="brand-mark" aria-hidden="true">
              ≋
            </span>
            prefix.
          </Link>
          <p>Spend less on AI. See exactly how.</p>
        </div>
        <div>
          <span>A project by Meterline</span>
          <p>Fictional company · Assignment build</p>
        </div>
        <Link href="/#methodology">Transparent list-price math</Link>
      </footer>
    </div>
  );
}
