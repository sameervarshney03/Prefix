"use client";

import Link from "next/link";

export default function ReportError({ reset }: { reset: () => void }) {
  return (
    <main className="container public-status-main">
      <div className="result-panel public-status-card">
        <span className="eyebrow">SOMETHING WENT WRONG</span>
        <h1>We couldn&apos;t load this report.</h1>
        <p>
          There was a temporary error loading this snapshot. You can retry or
          start a fresh estimate.
        </p>
        <div className="review-actions">
          <button type="button" className="button" onClick={reset}>
            Try again
          </button>
          <Link className="button secondary" href="/#calculator">
            Analyze your own workload
          </Link>
        </div>
      </div>
    </main>
  );
}
