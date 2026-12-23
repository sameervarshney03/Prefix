import type { Metadata } from "next";
import { resolveAppOrigin } from "@/lib/reports/config";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(resolveAppOrigin() ?? "http://localhost:4317"),
  title: "Prefix — Spend less on AI. See exactly how.",
  description:
    "Understand your LLM API spend with a transparent, local-first workload calculator by Meterline.",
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
