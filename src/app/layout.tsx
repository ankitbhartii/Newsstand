import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Newsstand — Digital Newspaper & Magazine Archive",
  description:
    "Interactive digital newspaper and magazine reader supporting multi-edition archives, section mapping, high-res zoom, article view, dictionary lookup, highlights, and PDF uploads",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="flex min-h-full flex-col font-sans">{children}</body>
    </html>
  );
}
