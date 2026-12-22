import { INTAKE_LIMITS } from "@/lib/ai/config";
import { processIntakeRequest } from "@/lib/ai/intake-service";
import type { IntakeApiResponse } from "@/features/intake/types";

export const runtime = "nodejs";

function jsonResponse(
  status: number,
  body: IntakeApiResponse,
  extraHeaders: Record<string, string> = {},
) {
  return Response.json(body, {
    status,
    headers: {
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      ...extraHeaders,
    },
  });
}

async function readBoundedBody(
  request: Request,
  maxBytes: number,
): Promise<{ ok: true; text: string } | { ok: false }> {
  const contentLength = request.headers.get("content-length");
  if (contentLength) {
    const parsedLength = Number(contentLength);
    if (Number.isFinite(parsedLength) && parsedLength > maxBytes) {
      return { ok: false };
    }
  }

  if (!request.body) {
    const text = await request.text();
    if (Buffer.byteLength(text, "utf8") > maxBytes) return { ok: false };
    return { ok: true, text };
  }

  const reader = request.body.getReader();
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
        return { ok: false };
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

  return {
    ok: true,
    text: new TextDecoder("utf-8", { fatal: false }).decode(merged),
  };
}

export async function POST(request: Request): Promise<Response> {
  const contentType = request.headers.get("content-type")?.toLowerCase() ?? "";
  if (!contentType.includes("application/json")) {
    return jsonResponse(415, {
      ok: false,
      error: {
        code: "UNSUPPORTED_MEDIA_TYPE",
        message: "Content-Type must be application/json.",
      },
    });
  }

  let bodyText: string;
  try {
    const bodyResult = await readBoundedBody(
      request,
      INTAKE_LIMITS.maxRequestBodyBytes,
    );
    if (!bodyResult.ok) {
      return jsonResponse(413, {
        ok: false,
        error: {
          code: "PAYLOAD_TOO_LARGE",
          message: "Request body is too large.",
        },
      });
    }
    bodyText = bodyResult.text;
  } catch {
    return jsonResponse(400, {
      ok: false,
      error: {
        code: "INVALID_REQUEST",
        message: "Could not read request body.",
      },
    });
  }

  if (!bodyText.trim()) {
    return jsonResponse(400, {
      ok: false,
      error: {
        code: "INVALID_REQUEST",
        message: "Request body cannot be empty.",
      },
    });
  }

  let rawBody: unknown;
  try {
    rawBody = JSON.parse(bodyText);
  } catch {
    return jsonResponse(400, {
      ok: false,
      error: {
        code: "INVALID_REQUEST",
        message: "Request body must be valid JSON.",
      },
    });
  }

  const result = await processIntakeRequest(rawBody, request.headers);
  return jsonResponse(result.status, result.body, result.headers);
}
