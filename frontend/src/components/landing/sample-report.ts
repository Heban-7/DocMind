/**
 * The four pages of the made-up sample report, as data: the homepage draws them
 * as HTML beside an answer, and on canvas for the pages of the 3D scene. The
 * figures are those of public/demo/sample-annual-report.pdf, which
 * evaluation/demo/sample_report.py writes.
 */

export interface Row {
  label: string;
  now: string;
  before: string;
  /** Names the row in a cell id; a heading has none. */
  id: string;
  kind?: "total" | "heading";
}

export type Block =
  | { kind: "heading"; text: string }
  /** [[id:words]] marks words an answer can cite. */
  | { kind: "text"; text: string }
  | { kind: "table"; unit: string; rows: Row[] };

export interface ReportPageData {
  title?: string;
  subtitle: string;
  blocks: Block[];
}

const row = (label: string, now: string, before: string, id: string, kind?: Row["kind"]): Row => ({ label, now, before, id, kind });
const total = (label: string, now: string, before: string, id: string) => row(label, now, before, id, "total");
const group = (label: string) => row(label, "", "", "", "heading");
const heading = (text: string): Block => ({ kind: "heading", text });
const text = (t: string): Block => ({ kind: "text", text: t });
const table = (unit: string, rows: Row[]): Block => ({ kind: "table", unit, rows });

export const FOOTNOTE = "Made-up sample report. Abay Office Supplies PLC is not a real company.";

export const PAGES: ReportPageData[] = [
  {
    title: "Abay Office Supplies PLC",
    subtitle: "Annual report for the year ended 30 June 2025",
    blocks: [
      heading("Highlights"),
      table("", [
        row("Revenue (ETB thousands)", "412,650", "351,980", "rev"),
        row("Profit for the year (ETB thousands)", "42,430", "30,373", "profit"),
        row("Total assets (ETB thousands)", "277,725", "242,065", "assets"),
        row("Dividend paid per share (ETB)", "2.00", "1.50", "div"),
        row("Employees at year end", "412", "376", "emp"),
      ]),
      heading("Chair's statement"),
      text(
        "[[rev:Revenue rose 17.2% to ETB 412.7 million]], led by [[print:printing services, which grew 23.9%]] as two regional banks and a university moved their printing to us. [[profit:Profit for the year was ETB 42.4 million, up 39.7%]] from ETB 30.4 million, because sales grew faster than our costs and finance costs fell as we repaid ETB 8.3 million of long-term borrowings.",
      ),
      text(
        "We opened a second warehouse in Adama in March and hired 36 people, ending the year with 412 employees. Inventories rose to ETB 58.9 million ahead of the new school year. Cash and cash equivalents ended the year at ETB 36.8 million.",
      ),
      text(
        "For the coming year we expect revenue growth of 10 to 12%, with furniture sales supported by the Adama warehouse. The board will propose a dividend at the annual general meeting.",
      ),
    ],
  },
  {
    subtitle: "Statement of profit or loss for the year ended 30 June 2025",
    blocks: [
      table("ETB thousands", [
        row("Revenue", "412,650", "351,980", "rev"),
        row("Cost of sales", "(268,220)", "(232,310)", "cos"),
        total("Gross profit", "144,430", "119,670", "gross"),
        row("Distribution costs", "(31,480)", "(27,640)", "dist"),
        row("Administrative expenses", "(46,915)", "(41,205)", "admin"),
        row("Other income", "3,210", "2,480", "other"),
        total("Operating profit", "69,245", "53,305", "op"),
        row("Finance costs", "(8,630)", "(9,915)", "fin"),
        total("Profit before tax", "60,615", "43,390", "pbt"),
        row("Income tax expense", "(18,185)", "(13,017)", "tax"),
        total("Profit for the year", "42,430", "30,373", "profit"),
      ]),
      text("Income tax is charged at 30% of profit before tax. Figures in brackets are expenses."),
    ],
  },
  {
    subtitle: "Statement of financial position at 30 June 2025",
    blocks: [
      table("ETB thousands", [
        group("Non-current assets"),
        row("Property, plant and equipment", "128,400", "119,750", "ppe"),
        row("Intangible assets", "6,250", "7,100", "intan"),
        total("Total non-current assets", "134,650", "126,850", "nca"),
        group("Current assets"),
        row("Inventories", "58,920", "51,230", "inv"),
        row("Trade and other receivables", "47,310", "39,870", "recv"),
        row("Cash and cash equivalents", "36,845", "24,115", "cash"),
        total("Total current assets", "143,075", "115,215", "ca"),
        total("Total assets", "277,725", "242,065", "assets"),
        group("Equity"),
        row("Share capital", "100,000", "100,000", "cap"),
        row("Retained earnings", "92,640", "70,210", "ret"),
        total("Total equity", "192,640", "170,210", "eq"),
        group("Liabilities"),
        row("Long-term borrowings", "41,500", "49,800", "debt"),
        row("Trade and other payables", "25,400", "9,038", "pay"),
        row("Income tax payable", "18,185", "13,017", "taxp"),
        total("Total liabilities", "85,085", "71,855", "liab"),
        total("Total equity and liabilities", "277,725", "242,065", "eql"),
      ]),
    ],
  },
  {
    subtitle: "Note 4. Revenue by segment",
    blocks: [
      table("ETB thousands", [
        row("Office supplies", "236,480", "214,060", "office"),
        row("Printing services", "98,350", "79,410", "print"),
        row("Furniture", "77,820", "58,510", "furn"),
        total("Total revenue", "412,650", "351,980", "rev"),
      ]),
      text(
        "Office supplies are sold through our three shops in Addis Ababa and to institutional customers on contract. Printing services cover reports, forms and packaging. Furniture is made to order in our Bole workshop.",
      ),
      heading("Note 5. Employees"),
      text(
        "The company employed 412 people at 30 June 2025 (2024: 376). Staff costs of ETB 38.2 million are included in administrative expenses and distribution costs.",
      ),
      heading("Note 6. Dividends"),
      text(
        "A dividend of ETB 2.00 per share on 10,000,000 shares, ETB 20.0 million in total, was paid in December 2024 for the year ended 30 June 2024.",
      ),
    ],
  },
];

/** The figures that drift behind the question box: every amount the report prints. */
export const FIGURES = PAGES.flatMap((p) =>
  p.blocks.flatMap((b) => (b.kind === "table" ? b.rows.flatMap((r) => [r.now, r.before]) : [])),
).filter((f) => f.length > 4);

/** Splits a paragraph at its [[id:words]] marks. */
export function splitMarks(t: string): { id?: string; words: string }[] {
  return t
    .split(/(\[\[\w+:[^\]]+\]\])/)
    .filter(Boolean)
    .map((part) => {
      const m = part.match(/^\[\[(\w+):([^\]]+)\]\]$/);
      return m ? { id: m[1], words: m[2] } : { words: part };
    });
}

interface DrawOptions {
  ink: string;
  paper: string;
  highlight: string;
  /** Cells to mark, as "row.25" for this year or "row.24" for last year. */
  hit: string[];
}

/** Draws page n (1 to 4) on a canvas, in points: the page is 595 by 842. */
export function drawPage(c: CanvasRenderingContext2D, n: number, { ink, paper, highlight, hit }: DrawOptions) {
  const page = PAGES[n - 1];
  const left = 62;
  const right = 533;
  const colNow = 416;
  const colBefore = 507;
  const font = (size: number, bold = false) => `${bold ? "700 " : ""}${size}px Arial, Helvetica, sans-serif`;
  const put = (s: string, x: number, y: number, size: number, bold = false, alignRight = false) => {
    c.font = font(size, bold);
    c.textAlign = alignRight ? "right" : "left";
    c.fillText(s, x, y);
  };

  c.fillStyle = paper;
  c.fillRect(0, 0, 595, 842);
  c.textBaseline = "alphabetic";
  c.fillStyle = ink;
  let y = 70;
  if (page.title) {
    put(page.title, left, y, 19, true);
    put(page.subtitle, left, y + 22, 12, true);
    y += 48;
  } else {
    put(page.subtitle, left, y, 13.5, true);
    y += 24;
  }

  for (const [i, block] of page.blocks.entries()) {
    if (block.kind === "heading") {
      put(block.text, left, y + 10, 11.5, true);
      y += 28;
      continue;
    }
    if (block.kind === "text") {
      if (page.blocks[i - 1]?.kind === "table") y += 21;
      c.font = font(9.2);
      let line = "";
      for (const word of splitMarks(block.text).map((p) => p.words).join("").split(" ")) {
        if (c.measureText(line + word).width > right - left) {
          put(line, left, y, 9.2);
          y += 14;
          line = "";
        }
        line += `${word} `;
      }
      put(line, left, y, 9.2);
      y += 21;
      continue;
    }
    put(block.unit, left + 5, y, 9.2, true);
    put("2025", colNow, y, 9.2, true, true);
    put("2024", colBefore, y, 9.2, true, true);
    c.fillRect(left, y + 6, right - left - 12, 1);
    y += 19;
    for (const r of block.rows) {
      if (r.kind === "heading") {
        put(r.label, left + 5, y + 6, 9.2, true);
        y += 23;
        continue;
      }
      const bold = r.kind === "total";
      if (bold) {
        c.globalAlpha = 0.35;
        c.fillRect(left, y - 11.5, right - left - 12, 0.7);
        c.globalAlpha = 1;
      }
      for (const [year, x, value] of [["25", colNow, r.now], ["24", colBefore, r.before]] as const) {
        if (!hit.includes(`${r.id}.${year}`)) continue;
        c.font = font(9.2, bold);
        const w = c.measureText(value).width;
        c.fillStyle = highlight;
        c.fillRect(x - w - 3, y - 9.5, w + 6, 13);
        c.fillStyle = ink;
      }
      put(r.label, left + 5, y, 9.2, bold);
      put(r.now, colNow, y, 9.2, bold, true);
      put(r.before, colBefore, y, 9.2, bold, true);
      y += 17;
    }
    y += 6;
  }
  c.globalAlpha = 0.6;
  put(FOOTNOTE, left, 806, 6.6);
  put(String(n), right, 806, 6.6, false, true);
  c.globalAlpha = 1;
}
