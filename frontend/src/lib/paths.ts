/** The addresses inside the signed-in app that carry where you came from. */

function address(path: string, query: Record<string, string | undefined>): string {
  const set = Object.entries(query).filter((pair): pair is [string, string] => !!pair[1]);
  return set.length ? `${path}?${new URLSearchParams(set)}` : path;
}

/** The chat page: one conversation, a report nobody has asked about yet, or a new chat. */
export const chatPath = (at: { thread?: string; report?: string } = {}) => address("/dashboard", at);

interface FieldsPageQuery {
  tab?: "pages";
  schema?: string;
  field?: string;
  /** the conversation it was opened from, for the way back */
  chat?: string;
  /** another page it was opened from */
  from?: "review" | "usage";
}

/** A report's fields and pages. */
export const fieldsPath = (docId: string, query: FieldsPageQuery = {}) => address(`/documents/${encodeURIComponent(docId)}`, { ...query });

/** Where the X on a report's fields and pages leads: the page it was opened from, or the chat about that report. */
export function wayBack(docId: string, query: { get(name: string): string | null }): { href: string; label: string } {
  const from = query.get("from");
  if (from === "review") return { href: "/review", label: "Close and go back to Review" };
  if (from === "usage") return { href: "/usage", label: "Close and go back to Usage" };
  const thread = query.get("chat");
  return { href: chatPath(thread ? { thread } : { report: docId }), label: "Close and go back to the chat" };
}
