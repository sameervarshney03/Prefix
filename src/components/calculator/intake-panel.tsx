"use client";

import { useRef, useState } from "react";
import { Loader2, ShieldAlert, Sparkles } from "lucide-react";
import { MAX_INTAKE_DESCRIPTION_LENGTH } from "@/features/intake/schema";
import type {
  IntakeApiResponse,
  IntakeExtractionPayload,
} from "@/features/intake/types";
import type { Workload } from "@/features/workloads/schema";
import { IntakeReview } from "./intake-review";

const EXAMPLE_DESCRIPTIONS = [
  {
    label: "Support bot + ticket job",
    text: "We run a support chatbot using GPT models, around 40k requests per month with long system prompts. We also have a nightly classification job processing 200k tickets per month.",
  },
  {
    label: "Daily doc summaries",
    text: "Our internal research app summarises 1,500 uploaded PDFs per day using Claude Sonnet 5.5, averaging about 6,000 input tokens and 450 output tokens. Quality is important but good enough is fine.",
  },
  {
    label: "Code assistant & RAG",
    text: "We have a code generation assistant on Claude Opus 5.5 with ~25k requests/month (must stay frontier), plus a RAG Q&A service answering 120k queries/month with 3,000 input tokens and 300 output tokens.",
  },
] as const;

export function IntakePanel({
  hasExistingWorkloads,
  existingCount,
  onConfirm,
  onSwitchToManual,
}: {
  hasExistingWorkloads: boolean;
  existingCount: number;
  onConfirm: (workloads: Workload[], mode: "append" | "replace") => void;
  onSwitchToManual: () => void;
}) {
  const [description, setDescription] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [extraction, setExtraction] = useState<IntakeExtractionPayload | null>(
    null,
  );
  const inFlightRef = useRef(false);

  const charCount = description.length;
  const trimmedLength = description.trim().length;
  const tooLong = charCount > MAX_INTAKE_DESCRIPTION_LENGTH;

  const handleExtract = async () => {
    if (inFlightRef.current || loading) return;
    if (trimmedLength < 10) {
      setErrorMessage(
        "Please describe your workload in at least 10 characters, or switch to manual entry.",
      );
      setStatusMessage(null);
      return;
    }
    if (tooLong) {
      setErrorMessage(
        `Please keep your description within ${MAX_INTAKE_DESCRIPTION_LENGTH.toLocaleString("en-US")} characters.`,
      );
      setStatusMessage(null);
      return;
    }

    inFlightRef.current = true;
    setLoading(true);
    setErrorMessage(null);
    setStatusMessage("Extracting structured workloads…");

    try {
      const response = await fetch("/api/intake", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ description }),
      });

      let payload: IntakeApiResponse | null = null;
      try {
        payload = (await response.json()) as IntakeApiResponse;
      } catch {
        payload = null;
      }

      if (!response.ok || !payload || !payload.ok) {
        const message =
          payload && !payload.ok
            ? payload.error.message
            : "AI extraction is temporarily unavailable. Your existing workloads are unchanged. You can enter them manually.";
        setErrorMessage(message);
        setStatusMessage(null);
        return;
      }

      setExtraction(payload.data);
      setStatusMessage(
        `Extracted ${payload.data.workloads.length} workload${payload.data.workloads.length !== 1 ? "s" : ""}. Review and confirm before calculating.`,
      );
    } catch {
      setErrorMessage(
        "Could not reach the extraction service. Your existing workloads are unchanged. You can enter them manually.",
      );
      setStatusMessage(null);
    } finally {
      inFlightRef.current = false;
      setLoading(false);
    }
  };

  if (extraction) {
    return (
      <IntakeReview
        initialDrafts={extraction.workloads}
        overallAssumptions={extraction.assumptions}
        overallWarnings={extraction.warnings}
        hasExistingWorkloads={hasExistingWorkloads}
        existingCount={existingCount}
        onConfirm={(workloads, mode) => {
          setExtraction(null);
          setDescription("");
          setStatusMessage(null);
          setErrorMessage(null);
          onConfirm(workloads, mode);
        }}
        onBack={() => {
          setExtraction(null);
          setStatusMessage(null);
        }}
        onSwitchToManual={() => {
          setExtraction(null);
          setStatusMessage(null);
          onSwitchToManual();
        }}
      />
    );
  }

  return (
    <div
      className="intake-panel"
      role="region"
      aria-label="Describe your workload in plain English"
    >
      <div className="intake-header">
        <div>
          <span className="eyebrow">PLAIN-ENGLISH INTAKE</span>
          <h3>Describe your workload</h3>
          <p>
            Paste a short summary of your LLM jobs, volumes, and models. Prefix
            extracts an editable draft — you review every field before any cost
            is calculated.
          </p>
        </div>
      </div>

      <p className="intake-privacy">
        <ShieldAlert size={15} aria-hidden="true" />
        <span>
          Do not enter API keys, passwords, customer names, or confidential
          data. Your description is sent to the extraction service only when you
          click Extract workload and is not saved in browser storage.
        </span>
      </p>

      <div className="field">
        <div className="intake-label-row">
          <label htmlFor="intake-description">Workload description</label>
          <span
            className={`char-counter ${tooLong ? "error" : "fine"}`}
            aria-live="polite"
          >
            {charCount.toLocaleString("en-US")} /{" "}
            {MAX_INTAKE_DESCRIPTION_LENGTH.toLocaleString("en-US")}
          </span>
        </div>
        <textarea
          id="intake-description"
          className="intake-textarea"
          rows={5}
          maxLength={MAX_INTAKE_DESCRIPTION_LENGTH}
          value={description}
          disabled={loading}
          placeholder="Example: We run a support chatbot using GPT models, around 40k requests per month with long system prompts. We also have a nightly classification job processing 200k tickets per month."
          aria-describedby="intake-examples-heading"
          aria-invalid={tooLong || Boolean(errorMessage && trimmedLength < 10)}
          onChange={(e) => {
            setDescription(e.target.value);
            if (errorMessage) setErrorMessage(null);
          }}
        />
      </div>

      <div className="intake-examples">
        <span id="intake-examples-heading" className="fine">
          Try an example:
        </span>
        <div className="example-chips">
          {EXAMPLE_DESCRIPTIONS.map((example) => (
            <button
              key={example.label}
              type="button"
              className="example-chip"
              disabled={loading}
              onClick={() => {
                setDescription(example.text);
                setErrorMessage(null);
                setStatusMessage(null);
              }}
            >
              {example.label}
            </button>
          ))}
        </div>
      </div>

      {errorMessage && (
        <div className="intake-alert intake-alert-error" role="alert">
          <p>{errorMessage}</p>
        </div>
      )}

      {statusMessage && !errorMessage && (
        <p className="intake-alert intake-alert-status" role="status">
          {statusMessage}
        </p>
      )}

      <div className="intake-actions">
        <button
          type="button"
          className="button"
          disabled={loading || tooLong}
          onClick={handleExtract}
        >
          {loading ? (
            <>
              <Loader2 size={16} className="spin" aria-hidden="true" />
              Extracting…
            </>
          ) : (
            <>
              <Sparkles size={16} aria-hidden="true" />
              Extract workload
            </>
          )}
        </button>
        <button
          type="button"
          className="button secondary"
          disabled={loading}
          onClick={onSwitchToManual}
        >
          Enter manually instead
        </button>
      </div>
    </div>
  );
}
