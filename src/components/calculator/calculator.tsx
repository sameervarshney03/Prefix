"use client";
import { useEffect, useState } from "react";
import { useForm, useFieldArray, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Plus, RotateCcw, ShieldCheck } from "lucide-react";
import {
  formSchema,
  exampleWorkload,
  emptyWorkload,
  type Workload,
  type WorkloadForm,
} from "@/features/workloads/schema";
import {
  decodeStored,
  encodeStored,
  storageKey,
} from "@/lib/storage/workloads";
import { aggregateCosts } from "@/lib/calculations/cost";
import { money } from "@/lib/formatting/money";
import { WorkloadRow } from "./workload-row";
import { IntakePanel } from "./intake-panel";
import { ResultsDashboard } from "@/components/results/results-dashboard";
export function Calculator() {
  const [inputMode, setInputMode] = useState<"describe" | "manual">("manual");
  const form = useForm<WorkloadForm>({
    resolver: zodResolver(formSchema),
    mode: "onChange",
    defaultValues: { workloads: [emptyWorkload("initial")] },
  });
  const { control, reset, getValues } = form;
  const { fields, append, remove } = useFieldArray({
    control,
    name: "workloads",
  });
  const values = useWatch({ control });
  const parsed = formSchema.safeParse(values);
  const total = parsed.success ? aggregateCosts(parsed.data.workloads) : null;
  const [ready, setReady] = useState(false);
  const [analysis, setAnalysis] = useState<{
    id: number;
    workloads: Workload[];
  } | null>(null);
  const [storageMessage, setStorageMessage] = useState("Loading local draft…");
  const analysisCurrent =
    analysis &&
    parsed.success &&
    JSON.stringify(analysis.workloads) ===
      JSON.stringify(parsed.data.workloads);
  useEffect(() => {
    const timer = setTimeout(() => {
      try {
        const raw = localStorage.getItem(storageKey);
        const stored = decodeStored(raw);
        if (stored) reset({ workloads: stored });
        const originalCount =
          stored && raw ? JSON.parse(raw).workloads?.length : 0;
        setStorageMessage(
          raw && !stored
            ? "Invalid saved draft recovered. Start a new workload below."
            : stored && originalCount > stored.length
              ? "Saved draft loaded. Unavailable models were removed."
              : "Saved on this device only",
        );
      } catch {
        setStorageMessage(
          "Browser storage unavailable. Your work lasts for this session only.",
        );
      }
      setReady(true);
    }, 0);
    return () => clearTimeout(timer);
  }, [reset]);
  useEffect(() => {
    if (!ready) return;
    const parsed = formSchema.safeParse(values);
    if (parsed.success) {
      try {
        localStorage.setItem(storageKey, encodeStored(parsed.data.workloads));
      } catch {
        const timer = setTimeout(
          () =>
            setStorageMessage(
              "Could not save on this device. Your work lasts for this session only.",
            ),
          0,
        );
        return () => clearTimeout(timer);
      }
    }
  }, [values, ready]);
  useEffect(() => {
    const load = () => {
      setInputMode("manual");
      reset({ workloads: [exampleWorkload(crypto.randomUUID())] });
    };
    window.addEventListener("prefix:example", load);
    return () => window.removeEventListener("prefix:example", load);
  }, [reset]);
  const existingWorkloads = Array.isArray(values?.workloads)
    ? values.workloads
    : [];
  const hasMeaningfulExisting = existingWorkloads.some(
    (w) =>
      (typeof w?.requests === "number" && w.requests > 0) ||
      (typeof w?.name === "string" &&
        w.name.trim().length > 0 &&
        w.name !== "New workload"),
  );
  const handleConfirmedIntake = (
    extractedWorkloads: Workload[],
    mode: "append" | "replace",
  ) => {
    if (mode === "append" && parsed.success) {
      const merged = [...parsed.data.workloads, ...extractedWorkloads].slice(
        0,
        20,
      );
      reset({ workloads: merged });
    } else {
      reset({ workloads: extractedWorkloads });
    }
    setInputMode("manual");
    setStorageMessage(
      `Loaded ${extractedWorkloads.length} reviewed workload${extractedWorkloads.length !== 1 ? "s" : ""}. Saved on this device only.`,
    );
  };
  return (
    <section id="calculator" className="section calculator-section">
      <div className="section-heading">
        <div>
          <span className="eyebrow">YOUR NUMBERS, IN FOCUS</span>
          <h2>Start with what you spend.</h2>
          <p>Add your workloads. See the cost of every token.</p>
        </div>
        <span className="pill">18 models · 6 providers</span>
      </div>
      <div className="calculator-grid">
        <div>
          <div
            className="intake-mode-switch"
            role="tablist"
            aria-label="Workload input method"
          >
            <button
              type="button"
              role="tab"
              id="tab-describe"
              aria-selected={inputMode === "describe"}
              aria-controls="panel-describe"
              className={inputMode === "describe" ? "active" : ""}
              onClick={() => setInputMode("describe")}
            >
              Describe your workload
            </button>
            <button
              type="button"
              role="tab"
              id="tab-manual"
              aria-selected={inputMode === "manual"}
              aria-controls="panel-manual"
              className={inputMode === "manual" ? "active" : ""}
              onClick={() => setInputMode("manual")}
            >
              Enter manually
            </button>
          </div>

          <div
            id="panel-describe"
            role="tabpanel"
            aria-labelledby="tab-describe"
            hidden={inputMode !== "describe"}
          >
            <IntakePanel
              hasExistingWorkloads={hasMeaningfulExisting}
              existingCount={fields.length}
              onConfirm={handleConfirmedIntake}
              onSwitchToManual={() => setInputMode("manual")}
            />
          </div>

          <div
            id="panel-manual"
            role="tabpanel"
            aria-labelledby="tab-manual"
            hidden={inputMode !== "manual"}
          >
            <div className="toolbar">
              <span>
                {fields.length} workload{fields.length !== 1 ? "s" : ""}
              </span>
              <div>
                <button
                  type="button"
                  disabled={!ready}
                  onClick={() =>
                    reset({ workloads: [exampleWorkload(crypto.randomUUID())] })
                  }
                >
                  Load example
                </button>
                <button
                  type="button"
                  disabled={!ready}
                  onClick={() =>
                    reset({ workloads: [emptyWorkload(crypto.randomUUID())] })
                  }
                >
                  <RotateCcw size={14} /> Reset
                </button>
              </div>
            </div>
            <form
              onSubmit={(e) => e.preventDefault()}
              aria-label="Workload calculator"
            >
              <fieldset disabled={!ready} className="workload-fieldset">
                {fields.map((field, index) => (
                  <WorkloadRow
                    key={field.id}
                    form={form}
                    index={index}
                    onRemove={() => remove(index)}
                    canRemove={fields.length > 1}
                    canDuplicate={fields.length < 20}
                    onDuplicate={() =>
                      append({
                        ...getValues(`workloads.${index}`),
                        id: crypto.randomUUID(),
                        name: `${getValues(`workloads.${index}.name`).slice(0, 73)} (copy)`,
                      })
                    }
                  />
                ))}
                <button
                  type="button"
                  className="add-workload"
                  disabled={fields.length >= 20}
                  onClick={() => append(emptyWorkload(crypto.randomUUID()))}
                >
                  <Plus size={17} /> Add workload{" "}
                  <span>{fields.length}/20</span>
                </button>
              </fieldset>
            </form>
          </div>
          <p className="fine storage" role="status">
            <ShieldCheck size={15} />
            {storageMessage}
          </p>
        </div>
        <aside className="cost-summary" aria-label="Cost summary">
          <span className="eyebrow">ESTIMATED MONTHLY SPEND</span>
          <div className="summary-total" aria-live="polite">
            {total ? money(total.monthly) : "—"}
          </div>
          <span className="fine">USD / month · standard API pricing</span>
          <div className="cost-lines">
            <div>
              <span>Input tokens</span>
              <b>{total ? money(total.input) : "—"}</b>
            </div>
            <div>
              <span>Output tokens</span>
              <b>{total ? money(total.output) : "—"}</b>
            </div>
            <div className="annual">
              <span>Annual estimate</span>
              <b>{total ? money(total.annual) : "—"}</b>
            </div>
          </div>
          {!total && (
            <p role="status" className="error">
              Check the highlighted fields to calculate your total. Invalid
              drafts are not saved.
            </p>
          )}
          <div className="summary-note">
            <ShieldCheck size={19} />
            <div>
              <b>Numbers you can inspect.</b>
              <p>
                Published rates. Visible assumptions. No hidden savings
                estimates.
              </p>
            </div>
          </div>
          <a href="#methodology" className="text-link">
            How this is calculated ↗
          </a>
          <p className="fine">
            Excludes taxes, tool charges and existing discounts. Analyze to
            compare eligible strategies.
          </p>
          <button
            type="button"
            className="button analyze-button"
            disabled={!ready || !parsed.success}
            onClick={() => {
              if (!parsed.success) return;
              setAnalysis((current) => ({
                id: (current?.id ?? 0) + 1,
                workloads: parsed.data.workloads,
              }));
              setTimeout(
                () =>
                  document
                    .getElementById("results")
                    ?.scrollIntoView({ behavior: "smooth" }),
                0,
              );
            }}
          >
            Analyze savings ↗
          </button>
        </aside>
      </div>
      {analysis && !analysisCurrent && (
        <p className="analysis-stale" role="status">
          Workload inputs changed. Analyze savings again to refresh the results.
        </p>
      )}
      {analysisCurrent && (
        <ResultsDashboard
          key={analysis.id}
          initialWorkloads={analysis.workloads}
          onEdit={() =>
            document
              .getElementById("calculator")
              ?.scrollIntoView({ behavior: "smooth" })
          }
        />
      )}
    </section>
  );
}
