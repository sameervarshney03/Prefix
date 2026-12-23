"use client";

import { useRef, useState } from "react";
import {
  ArrowUpRight,
  Check,
  Copy,
  ExternalLink,
  Loader2,
  Mail,
  ShieldCheck,
} from "lucide-react";
import { money } from "@/lib/formatting/money";
import type { Workload } from "@/features/workloads/schema";
import {
  spendBands,
  type CreateReportApiResponse,
  type CreateReportSuccessData,
  type LeadIntent,
  type SpendBand,
} from "@/features/reports/types";
import type {
  OptimizationControls,
  OptimizationReport,
} from "@/lib/optimization/engine";

function isValidEmail(value: string): boolean {
  const trimmed = value.trim();
  return (
    trimmed.length >= 3 &&
    trimmed.length <= 254 &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)
  );
}

export function SaveReportPanel({
  report,
  workloads,
  controls,
}: {
  report: OptimizationReport;
  workloads: Workload[];
  controls: Record<string, OptimizationControls>;
}) {
  const band = report.savingsBand;

  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [company, setCompany] = useState("");
  const [role, setRole] = useState("");
  const [spendBand, setSpendBand] = useState<SpendBand | "">("");
  const [consentDelivery, setConsentDelivery] = useState(true);
  const [consentConsultation, setConsentConsultation] = useState(false);
  const [consentPriceDrop, setConsentPriceDrop] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [saved, setSaved] = useState<CreateReportSuccessData | null>(null);
  const [copied, setCopied] = useState(false);

  const inFlightRef = useRef(false);
  const idempotencyKeyRef = useRef<string | null>(null);

  const getIdempotencyKey = () => {
    if (!idempotencyKeyRef.current) {
      idempotencyKeyRef.current =
        typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
          ? crypto.randomUUID()
          : `req-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
    }
    return idempotencyKeyRef.current;
  };

  const handleOpen = () => {
    setErrorMessage(null);
    setOpen(true);
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (inFlightRef.current || submitting) return;

    const trimmedEmail = email.trim();
    if (!isValidEmail(trimmedEmail)) {
      setErrorMessage("Enter a valid email address.");
      return;
    }

    if (company.trim().length > 120) {
      setErrorMessage("Company name must be 120 characters or fewer.");
      return;
    }

    if (role.trim().length > 120) {
      setErrorMessage("Role must be 120 characters or fewer.");
      return;
    }

    inFlightRef.current = true;
    setSubmitting(true);
    setErrorMessage(null);

    const effectiveConsultation = band === "high" && consentConsultation;
    const effectivePriceDrop = band === "low" && consentPriceDrop;
    const selectedIntent: LeadIntent = effectiveConsultation
      ? "consultation"
      : effectivePriceDrop
        ? "price_drop"
        : "save_report";

    try {
      const response = await fetch("/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          idempotencyKey: getIdempotencyKey(),
          email: trimmedEmail,
          company: company.trim() || undefined,
          role: role.trim() || undefined,
          monthlySpendBand: spendBand || null,
          intent: selectedIntent,
          consentReportDelivery: consentDelivery,
          consentConsultationContact: effectiveConsultation,
          consentPriceDropUpdates: effectivePriceDrop,
          workloads,
          controls,
        }),
      });

      let payload: CreateReportApiResponse | null = null;
      try {
        payload = (await response.json()) as CreateReportApiResponse;
      } catch {
        payload = null;
      }

      if (!response.ok || !payload || !payload.ok) {
        const message =
          payload && !payload.ok
            ? payload.error.message
            : "Could not save your report right now. Your results remain visible above.";
        setErrorMessage(message);
        return;
      }

      setSaved(payload.data);
    } catch {
      setErrorMessage(
        "Could not reach the server. Your results remain visible above.",
      );
    } finally {
      inFlightRef.current = false;
      setSubmitting(false);
    }
  };

  const handleCopy = async () => {
    if (!saved) return;
    try {
      await navigator.clipboard.writeText(saved.reportUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setErrorMessage(
        "Could not copy automatically. Open the report and copy its URL.",
      );
    }
  };

  const ctaHeading =
    band === "high"
      ? "Explore a Meterline commitment."
      : band === "moderate"
        ? "Save or email this report."
        : "Your setup may already be efficient.";

  const ctaCopy =
    band === "high"
      ? `Modeled technical savings are ${money(report.monthlySavings)} per month. A separate, hypothetical 20% commitment discount on the remaining spend would add ${money(report.committedAdditionalSavings)} per month. Save your report and optionally express interest in a consultation (no meeting is auto-booked).`
      : band === "moderate"
        ? "Save an immutable, redacted snapshot you can share with your team or email to yourself. Anyone with the link can view models, volumes, and savings."
        : "We found less than $50/month in technical savings under these assumptions. Save this report or register interest in future price-drop updates (automated alert emails aren't active yet).";

  const triggerLabel =
    band === "high"
      ? "Save report & request intro"
      : band === "moderate"
        ? "Save / email my report"
        : "Save report / price-drop signup";

  if (saved) {
    return (
      <section
        className={`result-cta result-cta-expanded ${band}`}
        aria-label="Saved report confirmation"
      >
        <div className="saved-report-box" role="status" aria-live="polite">
          <span className="eyebrow">
            <Check size={13} aria-hidden="true" /> REPORT SAVED
          </span>
          <h3>{saved.emailMessage}</h3>
          <p className="saved-url">{saved.reportUrl}</p>
          <p className="fine">
            Email delivery status:{" "}
            <b>{saved.emailStatus.replaceAll("_", " ")}</b>. Your email and
            optional company details remain private and aren&apos;t shown on the
            public report page.
          </p>
          <div className="review-actions">
            <button type="button" className="button" onClick={handleCopy}>
              {copied ? <Check size={15} /> : <Copy size={15} />}
              {copied ? "Link copied" : "Copy shareable link"}
            </button>
            <a
              className="button secondary"
              href={saved.reportPath}
              target="_blank"
              rel="noreferrer"
            >
              Open report <ExternalLink size={15} />
            </a>
          </div>
          {errorMessage && (
            <p className="error" role="alert">
              {errorMessage}
            </p>
          )}
        </div>
      </section>
    );
  }

  return (
    <section
      className={`result-cta ${open ? "result-cta-expanded" : ""} ${band}`}
      aria-label="Next step"
    >
      {!open ? (
        <>
          <div>
            <span className="eyebrow">
              {band === "high"
                ? "A LARGE OPPORTUNITY"
                : band === "moderate"
                  ? "A PRACTICAL NEXT STEP"
                  : "A CLEAR ANSWER"}
            </span>
            <h3>{ctaHeading}</h3>
            <p>{ctaCopy}</p>
          </div>
          <button type="button" onClick={handleOpen}>
            {triggerLabel} <ArrowUpRight size={15} />
          </button>
        </>
      ) : (
        <form
          className="save-report-form"
          onSubmit={handleSubmit}
          noValidate
          aria-label="Save and email report"
        >
          <div className="save-report-head">
            <div>
              <span className="eyebrow">
                {band === "high"
                  ? "SAVE REPORT & CONSULTATION INTEREST"
                  : band === "moderate"
                    ? "SAVE & EMAIL REPORT"
                    : "SAVE REPORT & PRICE-DROP INTEREST"}
              </span>
              <h3>{ctaHeading}</h3>
            </div>
            <button
              type="button"
              className="intake-link-btn"
              disabled={submitting}
              onClick={() => {
                setOpen(false);
                setErrorMessage(null);
              }}
            >
              Cancel
            </button>
          </div>

          <p className="save-privacy-note">
            <ShieldCheck size={16} aria-hidden="true" />
            <span>
              Anyone with the public link can see model names, generic task
              labels, request volumes, and estimated savings. Your email,
              company, role, and spend band stay private. An unlisted link is
              not confidential.
            </span>
          </p>

          <div className="fields save-report-fields">
            <div className="field full">
              <label htmlFor="report-email">
                Email address <span className="error">*</span>
              </label>
              <input
                id="report-email"
                type="email"
                required
                autoComplete="email"
                maxLength={254}
                placeholder="you@company.com"
                value={email}
                disabled={submitting}
                aria-invalid={Boolean(errorMessage && !isValidEmail(email))}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (errorMessage) setErrorMessage(null);
                }}
              />
            </div>
            <div className="field">
              <label htmlFor="report-company">Company (optional)</label>
              <input
                id="report-company"
                type="text"
                maxLength={120}
                autoComplete="organization"
                placeholder="Acme Inc."
                value={company}
                disabled={submitting}
                onChange={(e) => setCompany(e.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="report-role">Role (optional)</label>
              <input
                id="report-role"
                type="text"
                maxLength={120}
                autoComplete="organization-title"
                placeholder="Engineering Lead"
                value={role}
                disabled={submitting}
                onChange={(e) => setRole(e.target.value)}
              />
            </div>
            <div className="field full">
              <label htmlFor="report-spend-band">
                Monthly LLM spend (optional)
              </label>
              <select
                id="report-spend-band"
                value={spendBand}
                disabled={submitting}
                onChange={(e) => setSpendBand(e.target.value as SpendBand | "")}
              >
                <option value="">Prefer not to say</option>
                {spendBands.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="consent-list">
            <label className="consent-option">
              <input
                type="checkbox"
                checked={consentDelivery}
                disabled={submitting}
                onChange={(e) => setConsentDelivery(e.target.checked)}
              />
              <span>Email me the link to this saved report</span>
            </label>
            {band === "high" && (
              <label className="consent-option">
                <input
                  type="checkbox"
                  checked={consentConsultation}
                  disabled={submitting}
                  onChange={(e) => setConsentConsultation(e.target.checked)}
                />
                <span>
                  I&apos;m interested in a Meterline consultation (interest only
                  — no meeting is booked automatically)
                </span>
              </label>
            )}
            {band === "low" && (
              <label className="consent-option">
                <input
                  type="checkbox"
                  checked={consentPriceDrop}
                  disabled={submitting}
                  onChange={(e) => setConsentPriceDrop(e.target.checked)}
                />
                <span>
                  Record my interest in future price-drop updates (automated
                  alerts aren&apos;t active yet)
                </span>
              </label>
            )}
          </div>

          {errorMessage && (
            <div className="intake-alert intake-alert-error" role="alert">
              <p>{errorMessage}</p>
            </div>
          )}

          <div className="review-actions">
            <button type="submit" className="button" disabled={submitting}>
              {submitting ? (
                <>
                  <Loader2 size={16} className="spin" aria-hidden="true" />
                  Saving report…
                </>
              ) : (
                <>
                  <Mail size={16} aria-hidden="true" />
                  {consentDelivery ? "Save & email report" : "Save report link"}
                </>
              )}
            </button>
            <button
              type="button"
              className="button secondary"
              disabled={submitting}
              onClick={() => {
                setOpen(false);
                setErrorMessage(null);
              }}
            >
              Keep viewing locally
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
