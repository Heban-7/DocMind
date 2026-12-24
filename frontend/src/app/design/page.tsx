import type { Metadata } from "next";
import { notFound } from "next/navigation";

import Specimen from "./Specimen";

export const metadata: Metadata = { title: "Design system · DocMind" };

/** The design system's specimen: every token and component, light and dark side by side. Development only. */
export default function DesignPage() {
  if (process.env.NODE_ENV === "production") notFound();
  return <Specimen />;
}
