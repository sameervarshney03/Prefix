import { EXTRACTION_RESPONSE_JSON_SCHEMA } from "@/features/intake/schema";
import { INTAKE_LIMITS } from "./config";
import {
  buildIntakeSystemPrompt,
  wrapUntrustedUserDescription,
} from "./prompt";

export type ProviderErrorKind =
  | "auth"
  | "timeout"
  | "unavailable"
  | "invalid_response"
  | "response_too_large";

export class ExtractionProviderError extends Error {
  readonly kind: ProviderErrorKind;

  constructor(kind: ProviderErrorKind, message: string) {
    super(message);
    this.name = "ExtractionProviderError";
    this.kind = kind;
  }
}

export interface ProviderExtractionResult {
  rawJsonText: string;
  model: string;
  finishReason: string | null;
  usage?: {
    promptTokenCount?: number;
    candidatesTokenCount?: number;
    thoughtsTokenCount?: number;
    totalTokenCount?: number;
  };
}

export interface ExtractionProvider {
  readonly name: string;
  readonly model: string;
  extract(userDescription: string): Promise<ProviderExtractionResult>;
}

/**
 * Reads a Fetch Response body incrementally and aborts once maxBytes is exceeded,
 * preventing unbounded memory consumption on oversized provider responses.
 */
async function readBoundedText(
  response: Response,
  maxBytes: number,
): Promise<string> {
  const contentLength = response.headers.get("content-length");
  if (contentLength) {
    const parsedLength = Number(contentLength);
    if (Number.isFinite(parsedLength) && parsedLength > maxBytes) {
      throw new ExtractionProviderError(
        "response_too_large",
        "Provider response exceeded maximum allowed size.",
      );
    }
  }

  if (!response.body) {
    const text = await response.text();
    if (Buffer.byteLength(text, "utf8") > maxBytes) {
      throw new ExtractionProviderError(
        "response_too_large",
        "Provider response exceeded maximum allowed size.",
      );
    }
    return text;
  }

  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel();
        throw new ExtractionProviderError(
          "response_too_large",
          "Provider response exceeded maximum allowed size.",
        );
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }

  const merged = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder("utf-8", { fatal: false }).decode(merged);
}

/**
 * Google Gemini REST API adapter (zero extra SDK dependencies, zero automatic retries).
 * Uses `x-goog-api-key` header so credentials never appear in URLs or access logs.
 */
export function createGeminiExtractionProvider(options: {
  apiKey: string;
  model: string;
  timeoutMs?: number;
  maxOutputTokens?: number;
  maxResponseBytes?: number;
  fetchImpl?: typeof fetch;
}): ExtractionProvider {
  const timeoutMs = options.timeoutMs ?? INTAKE_LIMITS.providerTimeoutMs;
  const maxOutputTokens =
    options.maxOutputTokens ?? INTAKE_LIMITS.maxOutputTokens;
  const maxResponseBytes =
    options.maxResponseBytes ?? INTAKE_LIMITS.maxProviderResponseBytes;
  const fetchFn = options.fetchImpl ?? fetch;
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(options.model)}:generateContent`;

  return {
    name: "google-gemini",
    model: options.model,

    async extract(userDescription: string): Promise<ProviderExtractionResult> {
      const body = {
        systemInstruction: {
          parts: [{ text: buildIntakeSystemPrompt() }],
        },
        contents: [
          {
            role: "user",
            parts: [{ text: wrapUntrustedUserDescription(userDescription) }],
          },
        ],
        generationConfig: {
          maxOutputTokens,
          responseMimeType: "application/json",
          responseJsonSchema: EXTRACTION_RESPONSE_JSON_SCHEMA,
          // Gemini 3.5 Flash-Lite defaults to minimal thinking; set explicitly to minimize
          // reasoning overhead. Do NOT pass temperature/topK/topP or penalties (ignored/unsupported).
          thinkingConfig: {
            thinkingLevel: "minimal",
          },
        },
      };

      let response: Response;
      try {
        response = await fetchFn(endpoint, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": options.apiKey,
          },
          body: JSON.stringify(body),
          cache: "no-store",
          signal: AbortSignal.timeout(timeoutMs),
        });
      } catch (error) {
        if (
          error instanceof Error &&
          (error.name === "TimeoutError" || error.name === "AbortError")
        ) {
          throw new ExtractionProviderError(
            "timeout",
            "AI extraction timed out.",
          );
        }
        throw new ExtractionProviderError(
          "unavailable",
          "AI provider is temporarily unavailable.",
        );
      }

      if (response.status === 401 || response.status === 403) {
        throw new ExtractionProviderError(
          "auth",
          "AI provider authentication failed.",
        );
      }

      if (!response.ok) {
        throw new ExtractionProviderError(
          "unavailable",
          `AI provider returned HTTP ${response.status}.`,
        );
      }

      const rawBody = await readBoundedText(response, maxResponseBytes);

      let envelope: unknown;
      try {
        envelope = JSON.parse(rawBody);
      } catch {
        throw new ExtractionProviderError(
          "invalid_response",
          "AI provider returned malformed JSON.",
        );
      }

      if (typeof envelope !== "object" || envelope === null) {
        throw new ExtractionProviderError(
          "invalid_response",
          "AI provider returned an unexpected response shape.",
        );
      }

      const record = envelope as {
        candidates?: Array<{
          finishReason?: string;
          content?: { parts?: Array<{ text?: string }> };
        }>;
        usageMetadata?: {
          promptTokenCount?: number;
          candidatesTokenCount?: number;
          thoughtsTokenCount?: number;
          totalTokenCount?: number;
        };
      };

      const candidate = record.candidates?.[0];
      const text = candidate?.content?.parts
        ?.map((part) => (typeof part.text === "string" ? part.text : ""))
        .join("")
        .trim();

      if (!text) {
        throw new ExtractionProviderError(
          "invalid_response",
          "AI provider returned an empty response.",
        );
      }

      return {
        rawJsonText: text,
        model: options.model,
        finishReason:
          typeof candidate?.finishReason === "string"
            ? candidate.finishReason
            : null,
        usage: record.usageMetadata,
      };
    },
  };
}
