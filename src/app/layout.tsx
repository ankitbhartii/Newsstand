import type { Metadata } from "next";
import { DEFAULT_PUBLICATION_NAME } from "@/data/epaper";
import "./globals.css";

export const metadata: Metadata = {
  title: `${DEFAULT_PUBLICATION_NAME} — ePaper Reader`,
  description:
    "Interactive digital newspaper reader supporting multi-edition navigation, section tabs, zoom and pan, article view, and local PDF uploads",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="flex min-h-full flex-col font-sans">{children}</body>
    </html>
  );
}
