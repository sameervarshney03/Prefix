import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = {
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
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
