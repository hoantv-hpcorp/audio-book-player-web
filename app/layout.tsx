import type { Metadata } from "next";
import { books } from "@/lib/catalog";
import { PlaybackProvider } from "@/lib/player";
import { Header } from "./ui";
import "@fontsource-variable/lora";
import "./styles.css";

export const metadata: Metadata = {
  title: { default: "Folio — Audiobook library", template: "%s | Folio" },
  description: "Browse your audiobook library and pick up where you left off.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>
        <PlaybackProvider books={books}>
          <a className="skip-link" href="#main">Skip to content</a>
          <Header />
          {children}
        </PlaybackProvider>
      </body>
    </html>
  );
}
