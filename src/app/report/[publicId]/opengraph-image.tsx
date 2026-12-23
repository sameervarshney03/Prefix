import { loadPublicReport } from "@/lib/reports/report-service";
import {
  OG_IMAGE_CONTENT_TYPE,
  OG_IMAGE_SIZE,
  renderReportOgImage,
} from "@/lib/reports/og-image";

export const runtime = "nodejs";
export const alt = "Prefix estimated LLM cost savings preview";
export const size = OG_IMAGE_SIZE;
export const contentType = OG_IMAGE_CONTENT_TYPE;

export default async function ReportOpenGraphImage({
  params,
}: {
  params: Promise<{ publicId: string }>;
}) {
  const { publicId } = await params;
  const result = await loadPublicReport(publicId);
  return renderReportOgImage(result);
}
