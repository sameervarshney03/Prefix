"use client";
import { useState } from "react";
import { type UseFormReturn, useWatch } from "react-hook-form";
import { ChevronDown, Copy, Trash2, Info } from "lucide-react";
import {
  tasks,
  qualities,
  type WorkloadForm,
} from "@/features/workloads/schema";
import {
  models,
  providers,
  resolvePricing,
  type Rate,
} from "@/features/pricing/catalog";
const rateLabel = (rate: Rate) =>
  rate.status === "paid" ? `$${rate.amount}` : rate.status;
export function WorkloadRow({
  form,
  index,
  onRemove,
  onDuplicate,
  canRemove,
  canDuplicate,
}: {
  form: UseFormReturn<WorkloadForm>;
  index: number;
  onRemove: () => void;
  onDuplicate: () => void;
  canRemove: boolean;
  canDuplicate: boolean;
}) {
  const [open, setOpen] = useState(true);
  const {
    register,
    formState: { errors },
    control,
  } = form;
  const row = useWatch({ control, name: `workloads.${index}` });
  const selectedModel = models.find(
    (model) => model.id === row.modelId && model.provider === row.provider,
  );
  const currentRates = selectedModel
    ? resolvePricing(
        selectedModel,
        Number.isFinite(row.inputTokens) ? row.inputTokens : 0,
      )
    : null;
  const prefix = `workload-${row.id}`;
  const error = errors.workloads?.[index];
  const numeric = (
    field:
      | "requests"
      | "inputTokens"
      | "outputTokens"
      | "prefixPercent"
      | "batchPercent",
    label: string,
    max: number,
    help?: string,
  ) => (
    <div className="field" key={field}>
      <label htmlFor={`${prefix}-${field}`}>{label}</label>
      <input
        id={`${prefix}-${field}`}
        type="number"
        min={field === "inputTokens" ? 1 : 0}
        max={max}
        step={field === "requests" ? 1 : "any"}
        {...register(`workloads.${index}.${field}`, { valueAsNumber: true })}
        aria-invalid={!!error?.[field]}
        aria-describedby={`${prefix}-${field}-help`}
      />
      <span
        id={`${prefix}-${field}-help`}
        className={error?.[field] ? "error" : "fine"}
      >
        {error?.[field]?.message || help}
      </span>
    </div>
  );
  return (
    <article className="workload-card">
      <div className="workload-header">
        <button
          type="button"
          className="workload-toggle"
          aria-expanded={open}
          aria-controls={`${prefix}-body`}
          onClick={() => setOpen(!open)}
        >
          <span className="workload-number">
            {String(index + 1).padStart(2, "0")}
          </span>
          <span>{row.name || "Unnamed workload"}</span>
          <ChevronDown
            size={16}
            style={{ transform: open ? "none" : "rotate(-90deg)" }}
          />
        </button>
        <button
          type="button"
          className="icon-button"
          aria-label={`Duplicate workload ${index + 1}`}
          disabled={!canDuplicate}
          onClick={onDuplicate}
        >
          <Copy size={16} />
        </button>
        <button
          type="button"
          className="icon-button"
          aria-label={`Remove workload ${index + 1}`}
          disabled={!canRemove}
          onClick={onRemove}
        >
          <Trash2 size={16} />
        </button>
      </div>
      {!open && error && (
        <p className="error collapsed-error">
          This workload has invalid fields. Expand to correct them.
        </p>
      )}
      <div id={`${prefix}-body`} hidden={!open}>
        <div className="fields">
          <div className="field full">
            <label htmlFor={`${prefix}-name`}>Workload name</label>
            <input
              id={`${prefix}-name`}
              maxLength={80}
              {...register(`workloads.${index}.name`)}
              aria-invalid={!!error?.name}
              aria-describedby={`${prefix}-name-error`}
            />
            <span className="error" id={`${prefix}-name-error`}>
              {error?.name?.message}
            </span>
          </div>
          <div className="field">
            <label htmlFor={`${prefix}-provider`}>Provider</label>
            <select
              id={`${prefix}-provider`}
              {...register(`workloads.${index}.provider`, {
                onChange: (event) => {
                  const next = models.find(
                    (model) => model.provider === event.target.value,
                  );
                  if (next)
                    form.setValue(`workloads.${index}.modelId`, next.id, {
                      shouldValidate: true,
                      shouldDirty: true,
                    });
                },
              })}
            >
              {providers.map((p) => (
                <option key={p}>{p}</option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor={`${prefix}-model`}>Model</label>
            <select
              id={`${prefix}-model`}
              {...register(`workloads.${index}.modelId`)}
            >
              {models
                .filter((m) => m.provider === row.provider)
                .map((m) => (
                  <option value={m.id} key={m.id}>
                    {m.name}
                  </option>
                ))}
            </select>
            <span className="fine">
              {models.filter((model) => model.provider === row.provider).length}{" "}
              available models
            </span>
          </div>
          {numeric(
            "requests",
            "Requests / month",
            1_000_000_000,
            "Use your typical monthly volume.",
          )}
          <div className="field">
            <label htmlFor={`${prefix}-task`}>Task type</label>
            <select
              id={`${prefix}-task`}
              {...register(`workloads.${index}.task`)}
            >
              {tasks.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </div>
          {numeric("inputTokens", "Avg. input tokens / request", 1_000_000)}
          {numeric(
            "outputTokens",
            "Avg. output tokens / request",
            128_000,
            "Include billable reasoning tokens.",
          )}
          <details className="help full">
            <summary>
              <Info size={14} /> What is a token?
            </summary>
            <p>
              Tokens are pieces of text processed by a model. Input includes
              your prompt and context; output is the generated response. Use
              token counts from your provider’s usage logs for accurate
              estimates.
            </p>
          </details>
          <div className="field full">
            <label htmlFor={`${prefix}-quality`}>Quality requirement</label>
            <select
              id={`${prefix}-quality`}
              {...register(`workloads.${index}.quality`)}
            >
              {qualities.map((q) => (
                <option key={q}>{q}</option>
              ))}
            </select>
          </div>
          <div className="full opportunity-fields">
            <div className="opportunity-title">
              Optimization inputs <span className="pill">Used in analysis</span>
            </div>
            <p className="fine">
              These inputs shape the savings analysis. They do not change your
              current list-price baseline.
            </p>
            {(["prefixPercent", "batchPercent"] as const).map((field, i) => (
              <div key={field} className="percentage">
                {numeric(
                  field,
                  i === 0
                    ? "Repeated input prefix (%)"
                    : "Batch-eligible requests (%)",
                  100,
                )}
                <input
                  type="range"
                  min="0"
                  max="100"
                  step="0.1"
                  aria-label={
                    i === 0
                      ? "Repeated prefix slider"
                      : "Batch eligibility slider"
                  }
                  value={Number.isFinite(row[field]) ? row[field] : 0}
                  onChange={(e) =>
                    form.setValue(
                      `workloads.${index}.${field}`,
                      Number(e.target.value),
                      { shouldValidate: true, shouldDirty: true },
                    )
                  }
                />
                <details className="help">
                  <summary>
                    {i === 0
                      ? "What counts as a repeated prefix?"
                      : "What makes a request batch-eligible?"}
                  </summary>
                  <p>
                    {i === 0
                      ? "The identical beginning of a prompt, such as system instructions shared across requests. Repetition alone does not guarantee a cache hit."
                      : "Requests that can wait up to 24 hours, such as overnight tagging. Interactive chat usually cannot wait."}
                  </p>
                </details>
              </div>
            ))}
          </div>
        </div>
        {selectedModel && currentRates && (
          <div className="rate-note">
            ${currentRates.input} input / ${currentRates.output} output per 1M
            tokens
            {currentRates.longContext ? " · Long-context tier" : ""}
            <br />
            {selectedModel.contextLimit.toLocaleString("en-US")} context ·{" "}
            {selectedModel.outputLimit === null
              ? "Output limit unverified"
              : `${selectedModel.outputLimit.toLocaleString("en-US")} max output`}
            <br />
            Cache read: {rateLabel(selectedModel.cache.read)} · Batch:{" "}
            {selectedModel.batch.availability === "available"
              ? "available"
              : "unverified"}{" "}
            · Checked {selectedModel.checked} ·{" "}
            <a href={selectedModel.source} target="_blank" rel="noreferrer">
              Official pricing ↗
            </a>
          </div>
        )}
      </div>
    </article>
  );
}
