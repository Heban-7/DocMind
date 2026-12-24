import type { Metadata } from "next";

import DemoConversation from "./DemoConversation";

export const metadata: Metadata = {
  title: "Demo | DocMind",
  description: "Real answers DocMind gave about a sample annual report, each figure boxed on the page that prints it. No account needed.",
};

export default function DemoPage() {
  return <DemoConversation />;
}
