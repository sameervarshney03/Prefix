import Link from "next/link";

export default function ReportNotFound() {
  return (
    <main className="container public-status-main">
      <div className="result-panel public-status-card">
        <span className="eyebrow">REPORT NOT FOUND</span>
        <h1>We couldn&apos;t find that report.</h1>
        <p>
          Check that the link is complete, or run a fresh LLM cost optimization
          estimate.
        </p>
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
