import type { Metadata } from "next";
import { resolveAppOrigin } from "@/lib/reports/config";
import "./globals.css";

const DEFAULT_TITLE = "Prefix — Spend less on AI. See exactly how.";
const DEFAULT_DESCRIPTION =
  "Understand your LLM API spend with a transparent workload calculator, deterministic optimization engine, and published multi-provider pricing.";

export const metadata: Metadata = {
  metadataBase: new URL(resolveAppOrigin() ?? "http://localhost:4317"),
  title: DEFAULT_TITLE,
  description: DEFAULT_DESCRIPTION,
  openGraph: {
    type: "website",
    siteName: "Prefix",
    title: DEFAULT_TITLE,
    description: DEFAULT_DESCRIPTION,
    url: "/",
  },
  twitter: {
    card: "summary_large_image",
    title: DEFAULT_TITLE,
    description: DEFAULT_DESCRIPTION,
  },
};
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" data-scroll-behavior="smooth">
      <body>{children}</body>
    </html>
  );
}
