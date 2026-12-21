"use client";

import { useMemo, useState } from "react";
import { ArrowLeft, ArrowUpRight, RotateCcw } from "lucide-react";
import { qualities, type Workload } from "@/features/workloads/schema";
import { money, perRequestMoney } from "@/lib/formatting/money";
import {
  defaultControls,
  optimizeReport,
  type OptimizationControls,
  type OptimizationReport,
} from "@/lib/optimization/engine";

const labels = {
  model: "Model switch",
  routing: "Routing",
  batch: "Batch",
  cache: "Prompt cache",
} as const;
const descriptions = {
  model:
    "Difference after replacing the model for the full workload. Routing is exclusive with this step.",
  routing:
    "Difference after assigning only the easy-request share to another eligible model.",
  batch:
    "Additional reduction from delayed batch processing on eligible requests.",
  cache: "Additional net reduction after cache reads, cold writes and misses.",
} as const;
type Step = keyof typeof labels;
function Waterfall({ report }: { report: OptimizationReport }) {
  const [active, setActive] = useState<Step | null>(null);
  const max = report.baselineMonthly || 1;
  let remaining = report.baselineMonthly;
  const rows = (Object.keys(labels) as Step[]).map((step) => {
    const amount = report.ledger[step];
    const next = remaining - amount;
    const row = { step, amount, before: remaining, after: next };
    remaining = next;
    return row;
  });
  return (
    <section
      className="result-panel waterfall-panel"
      aria-label="Savings waterfall chart"
    >
      <div className="panel-heading">
        <div>
          <span className="eyebrow">WHERE THE SAVINGS COME FROM</span>
          <h3>Follow every dollar.</h3>
        </div>
        <span className="fine">Select a step to inspect it</span>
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
            <span>{labels[step]}</span>
            <div className="waterfall-track">
              {amount !== 0 && (
                <button
                  type="button"
                  className={`waterfall-fill change ${amount < 0 ? "increase" : ""} ${active === step ? "selected" : ""}`}
                  style={{
                    left: `${Math.max(0, ((amount >= 0 ? after : before) / max) * 100)}%`,
                    width: `${(Math.abs(amount) / max) * 100}%`,
                  }}
                  onClick={() => setActive(step)}
                  title={`${labels[step]}: ${money(Math.abs(amount))} ${amount < 0 ? "cost increase" : "savings"}`}
                  aria-label={`${labels[step]} ${money(Math.abs(amount))} ${amount < 0 ? "cost increase" : "savings"}`}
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
      <p className="waterfall-detail" aria-live="polite">
        {active
          ? descriptions[active]
          : "Each reduction is measured after the previous step, so the same traffic cannot save twice."}
      </p>
      <p className="fine">
        Separate Meterline scenario: another{" "}
        {money(report.committedAdditionalSavings)} off the remaining{" "}
        {money(report.optimizedMonthly)} at an assumed 20% commitment discount.
      </p>
    </section>
  );
}
function Recommendation({
  row,
}: {
  row: OptimizationReport["workloads"][number];
}) {
  return (
    <article className="recommendation">
      <div className="recommendation-top">
        <div>
          <span className="eyebrow">{row.task}</span>
          <h3>{row.workloadName}</h3>
          <p>
            {row.originalProvider} · {row.originalModelName} →{" "}
            {row.routeModelName
              ? `${row.originalModelName} + ${row.routeModelName}`
              : row.recommendedModelName}
          </p>
        </div>
        <strong>
          {money(row.monthlySavings)} <small>/ month</small>
        </strong>
      </div>
      <p className="recommendation-copy">{row.recommendation}</p>
      <div className="recommendation-metrics">
        <span>
          Current <b>{money(row.baselineMonthly)}</b>
        </span>
        <span>
          Optimized <b>{money(row.optimizedMonthly)}</b>
        </span>
        <span>
          Cost / API request{" "}
          <b>
            {perRequestMoney(row.baselinePerRequest)} →{" "}
            {perRequestMoney(row.optimizedPerRequest)}
          </b>
        </span>
        <span>
          Quality <b>{row.qualityTier}</b>
        </span>
      </div>
      <details className="recommendation-details">
        <summary>Compare eligible models and inspect calculations</summary>
        <div className="recommendation-body">
          <h4>Eligible model options</h4>
          {row.routingPreview && (
            <p className="routing-preview">
              Routing scenario: {row.routingPreview.easyPercent}% of easier
              requests to {row.routingPreview.modelName} on{" "}
              {row.routingPreview.provider}, with the rest on{" "}
              {row.originalModelName}. Estimated cost{" "}
              {money(row.routingPreview.monthly)} / month; potential saving{" "}
              {money(row.routingPreview.savings)}.{" "}
              {row.strategy === "route"
                ? "This is the selected strategy."
                : "This was compared with full replacement and other strategies; it was not the lowest-cost option."}
            </p>
          )}
          <p className="fine">
            These prices compare list-price model costs before traffic levers.
            Quality is a documented judgment, not an equivalence guarantee.
          </p>
          <div className="model-options">
            {row.topModels.map((model) => (
              <div
                className={`model-option ${model.modelId === (row.routeModelId ?? row.recommendedModelId) ? "modeled-choice" : ""}`}
                key={model.modelId}
              >
                <div>
                  {model.modelId ===
                    (row.routeModelId ?? row.recommendedModelId) && (
                    <small className="choice-label">Modeled choice</small>
                  )}
                  <b>{model.modelName}</b>
                  <span>
                    {model.provider} · {model.tier} · {model.confidence}{" "}
                    confidence
                  </span>
                </div>
                <strong>{money(model.monthly)}</strong>
                <p>
                  ${model.inputRate} input / ${model.outputRate} output per 1M
                  tokens. {model.advantage} {model.tradeOff}
                </p>
                <div>
                  <a href={model.evidence} target="_blank" rel="noreferrer">
                    Quality evidence ↗
                  </a>
                  <a
                    href={model.pricingSource}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Official price ↗
                  </a>
                </div>
              </div>
            ))}
          </div>
          {row.topModels.length < 3 && (
            <p className="fine">
              Only {row.topModels.length} model options meet the current quality
              and technical limits.
            </p>
          )}
          <h4>How we calculated your savings</h4>
          <p className="fine">
            Baseline {money(row.baselineMonthly)} → after model switch or
            routing {money(row.afterModelOrRouting)} → after batch{" "}
            {money(row.afterBatch)} → after cache {money(row.optimizedMonthly)}.
            Monthly savings {money(row.monthlySavings)} × 12 ={" "}
            {money(row.annualSavings)} annually.
          </p>
          {row.segments.map((segment, index) => (
            <div className="segment-detail" key={`${segment.modelId}-${index}`}>
              <b>
                {segment.modelName} ·{" "}
                {segment.requests.toLocaleString("en-US", {
                  maximumFractionDigits: 2,
                })}{" "}
                projected requests
              </b>
              <p>
                Input:{" "}
                {segment.requests.toLocaleString("en-US", {
                  maximumFractionDigits: 2,
                })}{" "}
                × {segment.inputTokens} tokens × ${segment.inputRate} / 1M ={" "}
                {money(segment.standardInputCost)}. Output:{" "}
                {segment.requests.toLocaleString("en-US", {
                  maximumFractionDigits: 2,
                })}{" "}
                × {segment.outputTokens} × ${segment.outputRate} / 1M ={" "}
                {money(segment.standardOutputCost)}.
              </p>
              <p>
                Batch:{" "}
                {segment.batchRequests.toLocaleString("en-US", {
                  maximumFractionDigits: 2,
                })}{" "}
                requests; batch spend {money(segment.batchCost)}.{" "}
                {segment.batchReason}
              </p>
              <p>
                Cache:{" "}
                {segment.repeatedTokens.toLocaleString("en-US", {
                  maximumFractionDigits: 2,
                })}{" "}
                repeated +{" "}
                {segment.uniqueTokens.toLocaleString("en-US", {
                  maximumFractionDigits: 2,
                })}{" "}
                unique input tokens;{" "}
                {segment.cacheHits.toLocaleString("en-US", {
                  maximumFractionDigits: 2,
                })}{" "}
                estimated hits and{" "}
                {segment.cacheWrites.toLocaleString("en-US", {
                  maximumFractionDigits: 2,
                })}{" "}
                writes. Cached prefix spend {money(segment.cacheSpend)}; net
                saving {money(segment.cacheSavings)}. {segment.cacheReason}
              </p>
              {segment.cacheBreakEvenHitRatePercent !== null && (
                <p>
                  Estimated cache break-even hit rate:{" "}
                  {segment.cacheBreakEvenHitRatePercent.toFixed(1)}% for this
                  segment before batch interaction.
                </p>
              )}
              <a href={segment.pricingSource} target="_blank" rel="noreferrer">
                Official pricing ↗
              </a>
            </div>
          ))}
          <h4>Assumptions and limits</h4>
          <ul>
            {[...row.assumptions, ...row.limitations].map((note) => (
              <li key={note}>{note}</li>
            ))}
          </ul>
          <a href={row.qualityEvidence} target="_blank" rel="noreferrer">
            Task-specific quality evidence ↗
          </a>
        </div>
      </details>
    </article>
  );
}
export function ResultsDashboard({
  initialWorkloads,
  onEdit,
}: {
  initialWorkloads: Workload[];
  onEdit: () => void;
}) {
  const [rows, setRows] = useState(initialWorkloads);
  const [controls, setControls] = useState<
    Record<string, OptimizationControls>
  >(() =>
    Object.fromEntries(
      initialWorkloads.map((row) => [row.id, defaultControls(row)]),
    ),
  );
  const [selectedId, setSelectedId] = useState(initialWorkloads[0].id);
  const selected = rows.find((row) => row.id === selectedId) ?? rows[0];
  const report = useMemo(
    () => optimizeReport(rows, controls),
    [rows, controls],
  );
  const selectedResult = report.workloads.find(
    (row) => row.workloadId === selected.id,
  )!;
  const updateRow = (patch: Partial<Workload>) =>
    setRows((current) =>
      current.map((row) =>
        row.id === selected.id ? { ...row, ...patch } : row,
      ),
    );
  const updateControl = (patch: Partial<OptimizationControls>) =>
    setControls((current) => ({
      ...current,
      [selected.id]: { ...current[selected.id], ...patch },
    }));
  const resetSimulation = () => {
    setRows(initialWorkloads);
    setControls(
      Object.fromEntries(
        initialWorkloads.map((row) => [row.id, defaultControls(row)]),
      ),
    );
    setSelectedId(initialWorkloads[0].id);
  };
  const band = report.savingsBand;
  return (
    <section
      id="results"
      className="results-section section"
      aria-label="Optimization results"
    >
      <div className="results-header">
        <div>
          <span className="eyebrow">
            <span className="status-dot" /> ANALYSIS COMPLETE ·{" "}
            {report.workloadCount} WORKLOAD
            {report.workloadCount === 1 ? "" : "S"}
          </span>
          <h2>Your savings, explained.</h2>
          <p>
            Estimated from published list prices checked {report.pricingChecked}
            . Your actual invoice may differ.
          </p>
        </div>
        <button type="button" className="edit-workloads" onClick={onEdit}>
          <ArrowLeft size={16} /> Edit workloads
        </button>
      </div>
      <div className="results-hero">
        <div className="annual-hero">
          <span className="eyebrow">POTENTIAL ANNUAL TECHNICAL SAVINGS</span>
          <strong>{money(report.annualSavings)}</strong>
          <p>
            {band === "low"
              ? "Limited savings under these assumptions. That is a useful result too."
              : "A modeled opportunity, subject to quality and traffic validation."}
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
      <div className="result-intro">
        <span>01 / COST JOURNEY</span>
        <p>
          We compare complete strategies. Model replacement and routing never
          claim savings on the same requests.
        </p>
      </div>
      <Waterfall report={report} />
      <div className="result-intro">
        <span>02 / YOUR WORKLOADS</span>
        <p>
          Open a line to see models, rates, evidence and every assumption behind
          its recommendation.
        </p>
      </div>
      <div className="recommendation-list">
        {report.workloads.map((row) => (
          <Recommendation key={row.workloadId} row={row} />
        ))}
      </div>
      <div className="result-intro">
        <span>03 / WHAT IF?</span>
        <p>
          Change a scenario below. Every number above and below recalculates
          with the same engine.
        </p>
      </div>
      <section
        className="result-panel simulator"
        aria-label="What-if simulator"
      >
        <div className="panel-heading">
          <div>
            <span className="eyebrow">SCENARIO LAB</span>
            <h3>Pressure-test the assumptions.</h3>
          </div>
          <button type="button" onClick={resetSimulation}>
            <RotateCcw size={15} /> Reset simulation
          </button>
        </div>
        <div className="simulator-grid">
          <div className="field">
            <label htmlFor="simulate-workload">Workload to adjust</label>
            <select
              id="simulate-workload"
              value={selected.id}
              onChange={(event) => setSelectedId(event.target.value)}
            >
              {rows.map((row) => (
                <option key={row.id} value={row.id}>
                  {row.name}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="simulate-quality">
              Quality requirement · user choice
            </label>
            <select
              id="simulate-quality"
              value={selected.quality}
              onChange={(event) =>
                updateRow({
                  quality: event.target.value as Workload["quality"],
                })
              }
            >
              {qualities.map((quality) => (
                <option key={quality}>{quality}</option>
              ))}
            </select>
          </div>
        </div>
        <div className="scenario-controls">
          {(
            [
              {
                key: "prefixPercent",
                label: "Repeated prefix",
                description: "User-provided share of input tokens",
              },
              {
                key: "batchPercent",
                label: "Batch-eligible requests",
                description: "User-provided share that can wait",
              },
            ] as const
          ).map(({ key, label, description }) => (
            <label className="scenario-control" key={key}>
              <span>
                {label} <b>{selected[key]}%</b>
              </span>
              <small>{description}</small>
              <input
                aria-label={`${label} simulation`}
                type="range"
                min="0"
                max="100"
                step="1"
                value={selected[key]}
                onChange={(event) =>
                  updateRow({ [key]: Number(event.target.value) })
                }
              />
            </label>
          ))}
          {(
            [
              {
                key: "cacheHitRatePercent",
                label: "Estimated cache hit rate",
                description:
                  "Assumption; repeated text does not guarantee a hit",
              },
              {
                key: "easyRequestPercent",
                label: "Easy-request routing share",
                description: "Illustrative task-specific starting assumption",
              },
            ] as const
          ).map(({ key, label, description }) => (
            <label className="scenario-control" key={key}>
              <span>
                {label} <b>{controls[selected.id][key]}%</b>
              </span>
              <small>{description}</small>
              <input
                aria-label={`${label} simulation`}
                type="range"
                min="0"
                max="100"
                step="1"
                value={controls[selected.id][key]}
                onChange={(event) =>
                  updateControl({ [key]: Number(event.target.value) })
                }
              />
            </label>
          ))}
        </div>
        <p className="routing-preview" aria-live="polite">
          {selectedResult.routingPreview
            ? `At this split, the best eligible routing scenario costs ${money(selectedResult.routingPreview.monthly)} / month and saves ${money(selectedResult.routingPreview.savings)} versus list price. The headline uses the cheapest complete strategy.`
            : "No eligible routing scenario exists at this split and quality requirement."}
        </p>
        <p className="fine">
          The original workload form remains unchanged until you edit it above.
          These scenario values are local to this analysis and are not saved as
          a report.
        </p>
      </section>
      <section className={`result-cta ${band}`} aria-label="Next step">
        <div>
          <span className="eyebrow">
            {band === "high"
              ? "A LARGE OPPORTUNITY"
              : band === "moderate"
                ? "A PRACTICAL NEXT STEP"
                : "A CLEAR ANSWER"}
          </span>
          <h3>
            {band === "high"
              ? "Explore a Meterline commitment."
              : band === "moderate"
                ? "Keep this analysis handy."
                : "Your setup may already be efficient."}
          </h3>
          <p>
            {band === "high"
              ? `Technical savings are ${money(report.monthlySavings)} per month. A separate, hypothetical 20% commitment discount on the remaining spend would add ${money(report.committedAdditionalSavings)} per month. This is not a verified commercial offer.`
              : band === "moderate"
                ? "Review the model trade-offs and test representative prompts before changing production traffic. Report saving arrives with accounts and email in Phase 5."
                : "We found less than $50/month in technical savings under these assumptions. Price-drop alerts are planned for Phase 5; no signup is active yet."}
          </p>
        </div>
        <button type="button" disabled title="Available in Phase 5">
          {band === "high"
            ? "Book a consultation · coming soon"
            : band === "moderate"
              ? "Save report · coming soon"
              : "Price-drop alerts · coming soon"}{" "}
          <ArrowUpRight size={15} />
        </button>
      </section>
    </section>
  );
}
