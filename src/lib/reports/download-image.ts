export const REPORT_IMAGE_FILENAME = "prefix-savings-report.png";

/**
 * Fetches the existing dynamic 1200x630 Open Graph PNG and triggers a browser download.
 * Always revokes the created object URL after triggering the download link.
 */
export async function downloadReportPng(
  imageUrl: string,
  filename: string = REPORT_IMAGE_FILENAME,
  fetchImpl: typeof fetch = fetch,
): Promise<{ ok: true } | { ok: false; message: string }> {
  let response: Response;
  try {
    response = await fetchImpl(imageUrl, { cache: "no-store" });
  } catch {
    return {
      ok: false,
      message: "Could not download the image. Please try again.",
    };
  }

  if (!response.ok) {
    return {
      ok: false,
      message: "The savings image is unavailable right now. Please try again.",
    };
  }

  const contentType = response.headers.get("content-type")?.toLowerCase() ?? "";
  if (!contentType.includes("image/png")) {
    return {
      ok: false,
      message: "Unexpected image format returned. Please try again.",
    };
  }

  const blob = await response.blob();
  if (blob.size === 0) {
    return {
      ok: false,
      message: "The savings image was empty. Please try again.",
    };
  }

  const objectUrl = URL.createObjectURL(blob);
  try {
    const anchor = document.createElement("a");
    anchor.href = objectUrl;
    anchor.download = filename;
    anchor.rel = "noopener";
    anchor.style.display = "none";
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    return { ok: true };
  } finally {
    setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
  }
}
