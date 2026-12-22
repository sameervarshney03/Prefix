"use client";

import { useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Plus,
  Trash2,
  ArrowLeft,
} from "lucide-react";
import { models, providers, type Provider } from "@/features/pricing/catalog";
import {
  tasks,
  qualities,
  type Task,
  type Quality,
  type Workload,
} from "@/features/workloads/schema";
import {
  MAX_WORKLOADS,
  convertReviewDraftsToWorkloads,
} from "@/features/intake/schema";
import type {
  FieldProvenance,
  ReviewWorkloadDraft,
} from "@/features/intake/types";

const PROVENANCE_LABEL: Record<FieldProvenance, string> = {
  explicit: "Explicit",
  normalized: "Converted",
  inferred: "Inferred",
  missing: "Missing",
};

function ProvenanceBadge({ status }: { status: FieldProvenance }) {
  return (
    <span
      className={`provenance-badge provenance-${status}`}
      aria-label={`Source: ${PROVENANCE_LABEL[status]}`}
    >
      {PROVENANCE_LABEL[status]}
    </span>
  );
}

function emptyDraft(): ReviewWorkloadDraft {
  return {
    id: crypto.randomUUID(),
    name: "",
    provider: "",
    modelId: "",
    modelMention: null,
    modelStatus: "missing",
    requests: null,
    inputTokens: null,
    outputTokens: null,
    task: "",
    quality: "",
    prefixPercent: 0,
    batchPercent: 0,
    provenance: {
      name: "missing",
      provider: "missing",
      modelId: "missing",
      requests: "missing",
      inputTokens: "missing",
      outputTokens: "missing",
      task: "missing",
      quality: "missing",
      prefixPercent: "explicit",
      batchPercent: "explicit",
    },
    assumptions: [],
    warnings: [],
  };
}

export function IntakeReview({
  initialDrafts,
  overallAssumptions,
  overallWarnings,
  hasExistingWorkloads,
  existingCount,
  onConfirm,
  onBack,
  onSwitchToManual,
}: {
  initialDrafts: ReviewWorkloadDraft[];
  overallAssumptions: string[];
  overallWarnings: string[];
  hasExistingWorkloads: boolean;
  existingCount: number;
  onConfirm: (workloads: Workload[], mode: "append" | "replace") => void;
  onBack: () => void;
  onSwitchToManual: () => void;
}) {
  const [drafts, setDrafts] = useState<ReviewWorkloadDraft[]>(initialDrafts);
  const [applyMode, setApplyMode] = useState<"append" | "replace">(
    hasExistingWorkloads ? "append" : "replace",
  );
  const [validationErrors, setValidationErrors] = useState<
    Record<number, Record<string, string>>
  >({});
  const [summaryError, setSummaryError] = useState<string | null>(null);

  const updateDraft = (
    index: number,
    patch: Partial<ReviewWorkloadDraft>,
    provenancePatch?: Partial<ReviewWorkloadDraft["provenance"]>,
  ) => {
    setDrafts((current) =>
      current.map((item, idx) =>
        idx === index
          ? {
              ...item,
              ...patch,
              provenance: provenancePatch
                ? { ...item.provenance, ...provenancePatch }
                : item.provenance,
            }
          : item,
      ),
    );
    setSummaryError(null);
    setValidationErrors((current) => {
      if (!current[index]) return current;
      const next = { ...current };
      delete next[index];
      return next;
    });
  };

  const canAppend = existingCount + drafts.length <= MAX_WORKLOADS;
  const effectiveMode =
    hasExistingWorkloads && applyMode === "append" && canAppend
      ? "append"
      : "replace";

  const handleConfirm = () => {
    const result = convertReviewDraftsToWorkloads(drafts);
    if (!result.ok) {
      setValidationErrors(result.fieldErrors);
      setSummaryError(result.message);
      return;
    }
    setValidationErrors({});
    setSummaryError(null);
    onConfirm(result.workloads, effectiveMode);
  };

  const parseOptionalNumber = (raw: string): number | null => {
    if (raw.trim() === "") return null;
    const value = Number(raw);
    return Number.isFinite(value) ? value : null;
  };

  return (
    <div
      className="intake-panel"
      role="region"
      aria-label="Review extracted workloads"
    >
      <div className="intake-header">
        <div>
          <span className="eyebrow">REVIEW BEFORE CALCULATING</span>
          <h3>Review extracted workloads</h3>
          <p>
            No costs have been calculated yet. Check inferred estimates, fill in
            any missing fields, and confirm when ready.
          </p>
        </div>
        <button type="button" className="intake-link-btn" onClick={onBack}>
          <ArrowLeft size={14} /> Edit description
        </button>
      </div>

      <div className="provenance-legend" aria-label="Field source legend">
        <ProvenanceBadge status="explicit" />
        <ProvenanceBadge status="normalized" />
        <ProvenanceBadge status="inferred" />
        <ProvenanceBadge status="missing" />
      </div>

      {(overallWarnings.length > 0 || overallAssumptions.length > 0) && (
        <div className="intake-notes">
          {overallWarnings.length > 0 && (
            <div className="intake-callout intake-callout-warn" role="status">
              <AlertTriangle size={16} aria-hidden="true" />
              <div>
                <b>Items to double-check</b>
                <ul>
                  {overallWarnings.map((warning) => (
                    <li key={warning}>{warning}</li>
                  ))}
                </ul>
              </div>
            </div>
          )}
          {overallAssumptions.length > 0 && (
            <div className="intake-callout intake-callout-info">
              <CheckCircle2 size={16} aria-hidden="true" />
              <div>
                <b>Assumptions used</b>
                <ul>
                  {overallAssumptions.map((assumption) => (
                    <li key={assumption}>{assumption}</li>
                  ))}
                </ul>
              </div>
            </div>
          )}
        </div>
      )}

      <div className="review-list">
        {drafts.map((draft, index) => {
          const rowModels = draft.provider
            ? models.filter((m) => m.provider === draft.provider)
            : [];
          const rowErrors = validationErrors[index] ?? {};
          const idPrefix = `review-${draft.id}`;

          return (
            <article key={draft.id} className="workload-card review-card">
              <div className="workload-header">
                <div className="review-card-title">
                  <span className="workload-number">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <span>{draft.name || "Untitled workload"}</span>
                </div>
                <button
                  type="button"
                  className="icon-button"
                  aria-label={`Remove extracted workload ${index + 1}`}
                  disabled={drafts.length <= 1}
                  onClick={() =>
                    setDrafts((current) =>
                      current.filter((_, idx) => idx !== index),
                    )
                  }
                >
                  <Trash2 size={16} />
                </button>
              </div>

              {(draft.warnings.length > 0 || draft.assumptions.length > 0) && (
                <div className="review-notes">
                  {draft.warnings.map((warning) => (
                    <p key={warning} className="review-note-warn">
                      <AlertTriangle size={13} aria-hidden="true" /> {warning}
                    </p>
                  ))}
                  {draft.assumptions.map((assumption) => (
                    <p key={assumption} className="fine">
                      Assumption: {assumption}
                    </p>
                  ))}
                </div>
              )}

              <div className="fields">
                <div className="field full">
                  <label htmlFor={`${idPrefix}-name`}>
                    Workload name{" "}
                    <ProvenanceBadge status={draft.provenance.name} />
                  </label>
                  <input
                    id={`${idPrefix}-name`}
                    value={draft.name}
                    maxLength={80}
                    aria-invalid={!!rowErrors.name}
                    onChange={(e) =>
                      updateDraft(
                        index,
                        { name: e.target.value },
                        {
                          name: e.target.value.trim() ? "explicit" : "missing",
                        },
                      )
                    }
                  />
                  {rowErrors.name && (
                    <span className="error">{rowErrors.name}</span>
                  )}
                </div>

                <div className="field">
                  <label htmlFor={`${idPrefix}-provider`}>
                    Provider{" "}
                    <ProvenanceBadge status={draft.provenance.provider} />
                  </label>
                  <select
                    id={`${idPrefix}-provider`}
                    value={draft.provider}
                    aria-invalid={!!rowErrors.provider || !!rowErrors.modelId}
                    onChange={(e) => {
                      const nextProvider = e.target.value as Provider | "";
                      updateDraft(
                        index,
                        {
                          provider: nextProvider,
                          modelId: "",
                          modelStatus: nextProvider
                            ? "missing"
                            : draft.modelStatus,
                        },
                        {
                          provider: nextProvider ? "explicit" : "missing",
                          modelId: "missing",
                        },
                      );
                    }}
                  >
                    <option value="">Select provider…</option>
                    {providers.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="field">
                  <label htmlFor={`${idPrefix}-model`}>
                    Model <ProvenanceBadge status={draft.provenance.modelId} />
                  </label>
                  <select
                    id={`${idPrefix}-model`}
                    value={draft.modelId}
                    disabled={!draft.provider}
                    aria-invalid={!!rowErrors.modelId}
                    onChange={(e) =>
                      updateDraft(
                        index,
                        {
                          modelId: e.target.value,
                          modelStatus: e.target.value ? "matched" : "missing",
                        },
                        {
                          modelId: e.target.value ? "explicit" : "missing",
                        },
                      )
                    }
                  >
                    <option value="">
                      {draft.provider
                        ? "Select specific model…"
                        : "Choose a provider first"}
                    </option>
                    {rowModels.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name}
                      </option>
                    ))}
                  </select>
                  {draft.modelMention && !draft.modelId && (
                    <span className="fine">
                      Mentioned: &ldquo;{draft.modelMention}&rdquo;
                    </span>
                  )}
                  {rowErrors.modelId && (
                    <span className="error">{rowErrors.modelId}</span>
                  )}
                </div>

                <div className="field">
                  <label htmlFor={`${idPrefix}-requests`}>
                    Requests / month{" "}
                    <ProvenanceBadge status={draft.provenance.requests} />
                  </label>
                  <input
                    id={`${idPrefix}-requests`}
                    type="number"
                    min={0}
                    max={1_000_000_000}
                    step={1}
                    value={draft.requests ?? ""}
                    placeholder="Required"
                    aria-invalid={!!rowErrors.requests}
                    onChange={(e) => {
                      const val = parseOptionalNumber(e.target.value);
                      updateDraft(
                        index,
                        { requests: val },
                        { requests: val !== null ? "explicit" : "missing" },
                      );
                    }}
                  />
                  {rowErrors.requests && (
                    <span className="error">{rowErrors.requests}</span>
                  )}
                </div>

                <div className="field">
                  <label htmlFor={`${idPrefix}-task`}>
                    Task type <ProvenanceBadge status={draft.provenance.task} />
                  </label>
                  <select
                    id={`${idPrefix}-task`}
                    value={draft.task}
                    aria-invalid={!!rowErrors.task}
                    onChange={(e) =>
                      updateDraft(
                        index,
                        { task: e.target.value as Task | "" },
                        { task: e.target.value ? "explicit" : "missing" },
                      )
                    }
                  >
                    <option value="">Select task…</option>
                    {tasks.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                  {rowErrors.task && (
                    <span className="error">{rowErrors.task}</span>
                  )}
                </div>

                <div className="field">
                  <label htmlFor={`${idPrefix}-input`}>
                    Avg. input tokens / request{" "}
                    <ProvenanceBadge status={draft.provenance.inputTokens} />
                  </label>
                  <input
                    id={`${idPrefix}-input`}
                    type="number"
                    min={1}
                    max={1_000_000}
                    step="any"
                    value={draft.inputTokens ?? ""}
                    placeholder="Required"
                    aria-invalid={!!rowErrors.inputTokens}
                    onChange={(e) => {
                      const val = parseOptionalNumber(e.target.value);
                      updateDraft(
                        index,
                        { inputTokens: val },
                        { inputTokens: val !== null ? "explicit" : "missing" },
                      );
                    }}
                  />
                  {rowErrors.inputTokens && (
                    <span className="error">{rowErrors.inputTokens}</span>
                  )}
                </div>

                <div className="field">
                  <label htmlFor={`${idPrefix}-output`}>
                    Avg. output tokens / request{" "}
                    <ProvenanceBadge status={draft.provenance.outputTokens} />
                  </label>
                  <input
                    id={`${idPrefix}-output`}
                    type="number"
                    min={0}
                    max={128_000}
                    step="any"
                    value={draft.outputTokens ?? ""}
                    placeholder="Required"
                    aria-invalid={!!rowErrors.outputTokens}
                    onChange={(e) => {
                      const val = parseOptionalNumber(e.target.value);
                      updateDraft(
                        index,
                        { outputTokens: val },
                        { outputTokens: val !== null ? "explicit" : "missing" },
                      );
                    }}
                  />
                  {rowErrors.outputTokens && (
                    <span className="error">{rowErrors.outputTokens}</span>
                  )}
                </div>

                <div className="field full">
                  <label htmlFor={`${idPrefix}-quality`}>
                    Quality requirement{" "}
                    <ProvenanceBadge status={draft.provenance.quality} />
                  </label>
                  <select
                    id={`${idPrefix}-quality`}
                    value={draft.quality}
                    aria-invalid={!!rowErrors.quality}
                    onChange={(e) =>
                      updateDraft(
                        index,
                        { quality: e.target.value as Quality | "" },
                        { quality: e.target.value ? "explicit" : "missing" },
                      )
                    }
                  >
                    <option value="">Select quality tier…</option>
                    {qualities.map((q) => (
                      <option key={q} value={q}>
                        {q}
                      </option>
                    ))}
                  </select>
                  {rowErrors.quality && (
                    <span className="error">{rowErrors.quality}</span>
                  )}
                </div>

                <div className="field">
                  <label htmlFor={`${idPrefix}-prefix`}>
                    Repeated prefix (%){" "}
                    <ProvenanceBadge status={draft.provenance.prefixPercent} />
                  </label>
                  <input
                    id={`${idPrefix}-prefix`}
                    type="number"
                    min={0}
                    max={100}
                    step="any"
                    value={draft.prefixPercent ?? ""}
                    placeholder="0"
                    aria-invalid={!!rowErrors.prefixPercent}
                    onChange={(e) => {
                      const val = parseOptionalNumber(e.target.value);
                      updateDraft(
                        index,
                        { prefixPercent: val },
                        {
                          prefixPercent: val !== null ? "explicit" : "missing",
                        },
                      );
                    }}
                  />
                  {rowErrors.prefixPercent && (
                    <span className="error">{rowErrors.prefixPercent}</span>
                  )}
                </div>

                <div className="field">
                  <label htmlFor={`${idPrefix}-batch`}>
                    Batch-eligible (%){" "}
                    <ProvenanceBadge status={draft.provenance.batchPercent} />
                  </label>
                  <input
                    id={`${idPrefix}-batch`}
                    type="number"
                    min={0}
                    max={100}
                    step="any"
                    value={draft.batchPercent ?? ""}
                    placeholder="0"
                    aria-invalid={!!rowErrors.batchPercent}
                    onChange={(e) => {
                      const val = parseOptionalNumber(e.target.value);
                      updateDraft(
                        index,
                        { batchPercent: val },
                        { batchPercent: val !== null ? "explicit" : "missing" },
                      );
                    }}
                  />
                  {rowErrors.batchPercent && (
                    <span className="error">{rowErrors.batchPercent}</span>
                  )}
                </div>
              </div>
            </article>
          );
        })}
      </div>

      <button
        type="button"
        className="add-workload"
        disabled={drafts.length >= MAX_WORKLOADS}
        onClick={() => setDrafts((current) => [...current, emptyDraft()])}
      >
        <Plus size={17} /> Add another workload{" "}
        <span>
          {drafts.length}/{MAX_WORKLOADS}
        </span>
      </button>

      {hasExistingWorkloads && (
        <fieldset className="apply-mode-fieldset">
          <legend>
            You already have {existingCount} workload
            {existingCount !== 1 ? "s" : ""} in the calculator
          </legend>
          <label className="apply-mode-option">
            <input
              type="radio"
              name="intake-apply-mode"
              value="append"
              checked={effectiveMode === "append"}
              disabled={!canAppend}
              onChange={() => setApplyMode("append")}
            />
            <span>
              <b>Append</b> to existing workloads
              {!canAppend ? ` (exceeds ${MAX_WORKLOADS}-workload limit)` : ""}
            </span>
          </label>
          <label className="apply-mode-option">
            <input
              type="radio"
              name="intake-apply-mode"
              value="replace"
              checked={effectiveMode === "replace"}
              onChange={() => setApplyMode("replace")}
            />
            <span>
              <b>Replace</b> existing workloads with these {drafts.length}
            </span>
          </label>
        </fieldset>
      )}

      {summaryError && (
        <p className="intake-alert intake-alert-error" role="alert">
          {summaryError}
        </p>
      )}

      <div className="review-actions">
        <button type="button" className="button" onClick={handleConfirm}>
          Confirm &amp; load into calculator
        </button>
        <button
          type="button"
          className="button secondary"
          onClick={onSwitchToManual}
        >
          Cancel and enter manually
        </button>
      </div>
    </div>
  );
}
