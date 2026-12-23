import { loadPublicReport } from "@/lib/reports/report-service";

export const runtime = "nodejs";

function json(status: number, body: unknown) {
  return Response.json(body, {
    status,
    headers: {
      "Cache-Control": "public, max-age=60, s-maxage=300",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ publicId: string }> },
): Promise<Response> {
  const { publicId } = await context.params;
  const result = await loadPublicReport(publicId);

  if (result.status === "ok") {
    return json(200, { ok: true, data: result.report });
  }
  if (result.status === "invalid_id") {
    return json(400, {
      ok: false,
      error: { code: "INVALID_REQUEST", message: "Invalid report link." },
    });
  }
  if (result.status === "not_found") {
    return json(404, {
      ok: false,
      error: { code: "NOT_FOUND", message: "Report not found." },
    });
  }
  if (result.status === "revoked") {
    return json(410, {
      ok: false,
      error: {
        code: "REVOKED",
        message: "This report link has been revoked.",
      },
    });
  }
  if (
    result.status === "unsupported_version" ||
    result.status === "invalid_snapshot"
  ) {
    return json(422, {
      ok: false,
      error: {
        code: "UNSUPPORTED_VERSION",
        message:
          result.status === "invalid_snapshot"
            ? "This report snapshot could not be read."
            : "This report snapshot version is no longer supported.",
      },
    });
  }
  return json(503, {
    ok: false,
    error: {
      code: "SERVICE_UNAVAILABLE",
      message: "Could not load this report right now.",
    },
  });
}
