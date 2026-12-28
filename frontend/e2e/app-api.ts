import type { Page, Route } from "@playwright/test";

import demo from "../src/app/demo/demo-answers.json" with { type: "json" };

/**
 * A stand-in for the API, so the signed-in pages can be checked without a
 * server: one account with two reports and one chat, whose answer is the
 * public demo's first one.
 */
export const API = "http://127.0.0.1:8000";
export const DOC = "11111111-1111-4111-8111-111111111111";
export const THREAD = "22222222-2222-4222-8222-222222222222";
const FILE = "sample-annual-report.pdf";

export const report = {
  document_id: DOC,
  file_name: FILE,
  page_count: 4,
  strategy_tier: "standard",
  status: "indexed",
  stage: "done",
  pages_done: 4,
  progress: 1,
  searchable: true,
};
const documents = [
  report,
  { ...report, document_id: "33333333-3333-4333-8333-333333333333", file_name: "bank-audited-statements-2024.pdf", page_count: 95 },
];

export const answer = demo.answers[0];
const provenance = answer.provenance.map((c) => ({ ...c, doc_id: DOC }));
const model = (id: string, label: string, provider: string, available: boolean, price: number, right: number | null) => ({
  id,
  label,
  provider,
  available,
  configured: available,
  default: id === "gpt-4o-mini",
  status: "current",
  price: { input_per_m: price, output_per_m: price * 4, checked_on: "2026-11-24" },
  capabilities: { vision: true, reasoning: false, streaming: true, context_window: 128_000 },
  free_tier: false,
  benchmark: right === null ? null : { correct_pct: right, first_token_p50_s: 1.1 },
  estimate: { usd: price * 0.0037, basis: right === null ? "price" : "measured" },
});

const field = (name: string, label: string, value: unknown, printed: string, status: string, page: number, reasons: string[] = []) => ({
  field: name,
  label,
  type: typeof value === "number" ? "money" : "text",
  value,
  printed,
  unit: typeof value === "number" ? "ETB thousands" : null,
  page,
  bbox: [300, 300, 360, 314],
  confidence: status === "auto" ? 0.97 : 0.58,
  grounded: true,
  status,
  reasons,
  alternatives: status === "auto" ? [] : [42_340],
});
export const fields = [
  field("entity_name", "Entity", "Abay Office Supplies PLC", "Abay Office Supplies PLC", "auto", 1),
  field("revenue", "Revenue", 412_650, "412,650", "auto", 2),
  field("net_income", "Profit for the year", 42_430, "42,430", "needs_review", 2, ["Two figures on the page could be this one."]),
  field("total_assets", "Total assets", 298_110, "298,110", "confirmed", 3),
];
export const schema = {
  name: "financial_statement_summary",
  label: "Financial statement summary",
  description: "Headline figures of an annual report.",
  version: 1,
  rules: [],
  fields: fields.map((f) => ({ name: f.field, label: f.label, type: f.type, required: true, description: "", columns: null })),
};

const REPLIES: [RegExp, unknown][] = [
  [/^\/health$/, { status: "ok", version: "0.1.0" }],
  [/^\/api\/auth\/login$/, { access_token: "test", token_type: "bearer" }],
  [/^\/api\/auth\/me$/, { id: "u1", email: "analyst@docmind.test", is_admin: true }],
  [/^\/documents$/, { documents }],
  [/^\/documents\/[^/]+$/, report],
  [
    /^\/documents\/[^/]+\/questions$/,
    { questions: ["What was the profit for the year in 2025?", "How much cash was held at the end of the year?", "What does the report say about leases?"] },
  ],
  [
    /^\/documents\/[^/]+\/fields$/,
    {
      extraction_id: "x1",
      document_id: DOC,
      file_name: FILE,
      schema: schema.name,
      schema_version: 1,
      status: "done",
      model: "gpt-4o-mini",
      pages_read: [1, 2, 3],
      rules: [{ name: "Assets equal liabilities plus equity", passed: true }],
      cost_usd: 0.0019,
      seconds: 8.4,
      created_at: "2026-12-20T08:00:00Z",
      fields,
      needs_review: ["net_income"],
    },
  ],
  [
    /^\/documents\/[^/]+\/ledger$/,
    {
      document_id: DOC,
      file_name: FILE,
      engines: { docling: 3, text_layer: 1 },
      seconds: 9.2,
      cost_usd: 0,
      needs_review: 1,
      pages: [1, 2, 3, 4].map((page) => ({
        page,
        engine: page === 4 ? "text_layer" : "docling",
        attempts: ["text_layer"],
        confidence: page === 4 ? 0.52 : 0.91,
        seconds: 2.3,
        cost_usd: 0,
        flags: page === 4 ? ["low_text"] : [],
        needs_review: page === 4,
        blocks: 9,
        tables: 1,
      })),
    },
  ],
  [/^\/documents\/[^/]+\/link$/, { url: `/documents/${DOC}/pdf` }],
  [/^\/schemas$/, { schemas: [schema] }],
  [
    /^\/threads$/,
    { threads: [{ thread_id: THREAD, title: answer.question, message_count: 2, document_id: DOC, document_info: report }] },
  ],
  [
    /^\/history\//,
    {
      thread_id: THREAD,
      document_id: DOC,
      document_info: report,
      messages: [
        { role: "human", content: answer.question },
        { role: "ai", content: answer.answer, marked: answer.marked, provenance, status: answer.status, usage: answer.usage },
      ],
    },
  ],
  [
    /^\/models$/,
    {
      default: "gpt-4o-mini",
      prices_checked_on: "2026-11-24",
      models: [
        model("gpt-4o-mini", "GPT-4o mini", "openai", true, 0.15, 85.2),
        model("gemini-flash", "Gemini Flash", "gemini", true, 0.3, null),
        model("llama-70b", "Llama 70B", "groq", false, 0.6, null),
      ],
    },
  ],
  [
    /^\/usage$/,
    {
      month: "2026-12-01",
      spent_usd: 0.42,
      cap_usd: 1,
      service_spent_usd: 0.9,
      service_cap_usd: 5,
      questions: 64,
      cost_per_question_usd: 0.00056,
      by_model: [{ provider: "openai", model: "gpt-4o-mini", kind: "chat", calls: 64, input_tokens: 216_000, output_tokens: 5_400, cost_usd: 0.036 }],
      by_purpose: [
        { purpose: "answer", calls: 64, cost_usd: 0.036 },
        { purpose: "fields", calls: 2, cost_usd: 0.004 },
      ],
      by_provider: [{ provider: "openai", calls: 66, cost_usd: 0.04 }],
      by_day: [3, 8, 5, 12, 9].map((n, i) => ({ day: `2026-12-${18 + i}`, calls: n, cost_usd: n * 0.0006 })),
      documents: [{ document_id: DOC, file_name: FILE, page_count: 4, ingest_usd: 0, fields_usd: 0.0019, calls: 2 }],
      latest: [
        {
          created_at: "2026-12-22T09:30:00Z",
          purpose: "answer",
          provider: "openai",
          model: "gpt-4o-mini",
          input_tokens: 3_389,
          output_tokens: 84,
          cost_usd: 0.00056,
          latency_ms: 2_350,
          ok: true,
          error_kind: null,
        },
      ],
    },
  ],
  [/^\/review$/, { fields: [{ ...fields[2], document_id: DOC, file_name: FILE, schema: schema.name }] }],
  [
    /^\/contact\/messages$/,
    {
      messages: [
        {
          id: "m1",
          name: "Hana Bekele",
          email: "hana@example.com",
          organisation: "Example Audit Services",
          topic: "A demo for my team",
          message: "We read about forty audited statements a year. Could you show us how DocMind handles scans?",
          created_at: "2026-12-21T07:15:00Z",
          read_at: null,
        },
      ],
    },
  ],
];

const CORS = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" };

/** Answers one request in a test's own route, registered after mockApi so it is asked first. */
export function reply(route: Route, json: unknown, status = 200): Promise<void> {
  return route.request().method() === "OPTIONS" ? route.fulfill({ status: 204, headers: CORS }) : route.fulfill({ status, headers: CORS, json });
}

/** The events of POST /chat/stream for one answer. */
export function streamed(route: Route, text = answer.answer, marked: string | null = answer.marked): Promise<void> {
  if (route.request().method() === "OPTIONS") return route.fulfill({ status: 204, headers: CORS });
  const events = [
    { type: "stage", stage: "answer" },
    { type: "token", token: text.slice(0, 40) },
    { type: "done", answer: text, answer_marked: marked, provenance, status: answer.status, usage: answer.usage },
  ];
  return route.fulfill({ headers: CORS, contentType: "text/event-stream", body: events.map((e) => `data: ${JSON.stringify(e)}\n\n`).join("") });
}

export async function mockApi(page: Page, options: { noReports?: boolean } = {}): Promise<void> {
  await page.route(`${API}/**`, async (route: Route) => {
    const headers = CORS;
    if (route.request().method() === "OPTIONS") return route.fulfill({ status: 204, headers });
    const { pathname } = new URL(route.request().url());
    if (options.noReports && /^\/(documents|threads)$/.test(pathname)) return route.fulfill({ headers, json: { documents: [], threads: [] } });
    if (/\/pdf$/.test(pathname)) return route.fulfill({ headers, contentType: "application/pdf", path: "public/demo/sample-annual-report.pdf" });
    if (pathname === "/chat/stream") return streamed(route);
    const known = REPLIES.find(([path]) => path.test(pathname));
    return known ? route.fulfill({ headers, json: known[1] }) : route.fulfill({ status: 404, headers, json: { detail: `No mock for ${pathname}` } });
  });
}

/** Opens the app as somebody who has signed in before. */
export async function signIn(page: Page): Promise<void> {
  await page.addInitScript(() => window.localStorage.setItem("docmind_access_token", "test"));
}

export const APP_PAGES = [
  { path: "/dashboard", name: "chat-opening", ready: "What do you want to know?" },
  { path: `/dashboard?thread=${THREAD}`, name: "chat-conversation", ready: "It grew from" },
  { path: `/documents/${DOC}`, name: "document-fields", ready: "Profit for the year" },
  { path: `/documents/${DOC}?tab=pages`, name: "document-pages", ready: "Read by" },
  { path: "/review", name: "review", ready: "Profit for the year" },
  { path: "/usage", name: "usage", ready: "$0.42" },
  { path: "/messages", name: "messages", ready: "Hana Bekele" },
];
