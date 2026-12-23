import { afterEach, describe, expect, it, vi } from "vitest";
import {
  REPORT_IMAGE_FILENAME,
  downloadReportPng,
} from "@/lib/reports/download-image";

describe("downloadReportPng", () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("downloads PNG with prefix-savings-report.png filename and revokes object URL", async () => {
    vi.useFakeTimers();
    const click = vi.fn();
    const remove = vi.fn();
    const appendChild = vi.fn();
    const createObjectURL = vi.fn(() => "blob:mock-report-png");
    const revokeObjectURL = vi.fn();

    const mockAnchor = {
      href: "",
      download: "",
      rel: "",
      style: { display: "" },
      click,
      remove,
    };

    vi.stubGlobal("document", {
      createElement: vi.fn(() => mockAnchor),
      body: { appendChild },
    });
    vi.stubGlobal("URL", {
      createObjectURL,
      revokeObjectURL,
    });

    const fetchMock = vi.fn(
      async () =>
        new Response(new Uint8Array([137, 80, 78, 71]), {
          status: 200,
          headers: { "content-type": "image/png" },
        }),
    );

    const result = await downloadReportPng(
      "/report/AbCdEfGhIjKlMnOpQrStUvWx/opengraph-image",
      undefined,
      fetchMock as unknown as typeof fetch,
    );

    expect(result).toEqual({ ok: true });
    expect(mockAnchor.download).toBe(REPORT_IMAGE_FILENAME);
    expect(mockAnchor.href).toBe("blob:mock-report-png");
    expect(appendChild).toHaveBeenCalledWith(mockAnchor);
    expect(click).toHaveBeenCalledTimes(1);
    expect(remove).toHaveBeenCalledTimes(1);

    vi.runAllTimers();
    expect(revokeObjectURL).toHaveBeenCalledWith("blob:mock-report-png");
  });

  it("returns friendly error on HTTP failure, wrong content type, empty blob, or network error", async () => {
    const r500 = await downloadReportPng(
      "/report/x/opengraph-image",
      undefined,
      (async () =>
        new Response("err", { status: 500 })) as unknown as typeof fetch,
    );
    expect(r500.ok).toBe(false);

    const rHtml = await downloadReportPng(
      "/report/x/opengraph-image",
      undefined,
      (async () =>
        new Response("<html></html>", {
          status: 200,
          headers: { "content-type": "text/html" },
        })) as unknown as typeof fetch,
    );
    expect(rHtml.ok).toBe(false);

    const rEmpty = await downloadReportPng(
      "/report/x/opengraph-image",
      undefined,
      (async () =>
        new Response(new Uint8Array([]), {
          status: 200,
          headers: { "content-type": "image/png" },
        })) as unknown as typeof fetch,
    );
    expect(rEmpty.ok).toBe(false);

    const rNet = await downloadReportPng(
      "/report/x/opengraph-image",
      undefined,
      (async () => {
        throw new TypeError("network down");
      }) as unknown as typeof fetch,
    );
    expect(rNet.ok).toBe(false);
  });
});
