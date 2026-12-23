import {
  OG_IMAGE_CONTENT_TYPE,
  OG_IMAGE_SIZE,
  renderHomeOgImage,
} from "@/lib/reports/og-image";

export const alt = "Prefix — Spend less on AI. See exactly how.";
export const size = OG_IMAGE_SIZE;
export const contentType = OG_IMAGE_CONTENT_TYPE;

export default function OpenGraphImage() {
  return renderHomeOgImage();
}
