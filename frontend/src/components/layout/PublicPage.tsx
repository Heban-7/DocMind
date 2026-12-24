import type { ReactNode } from "react";

import GoldEdge from "@/components/landing/GoldEdge";
import Footer from "@/components/layout/Footer";
import Navbar from "@/components/layout/Navbar";

/**
 * The frame of a public page that reads from top to bottom: the header, the
 * dark blue ground, and the sunrise at the end. `dawn` keeps the page dark blue
 * and gold whatever theme the app has (see globals.css).
 */
export default function PublicPage({ closing, children }: { /** the last words before the footer links */ closing?: ReactNode; children: ReactNode }) {
  return (
    <div className="dawn ground flex min-h-dvh flex-col overflow-x-clip text-ink">
      <Navbar />
      <main className="mx-auto w-full max-w-page flex-1 px-(--gutter) pt-32 sm:pt-44">{children}</main>
      <Footer>{closing}</Footer>
      <GoldEdge />
    </div>
  );
}
