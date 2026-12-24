import demo from "@/app/demo/demo-answers.json";

/** One piece of evidence: its page of the sample report and the cells or words that hold it. */
export interface Evidence {
  page: number;
  /** Cell ids on that page, as "row.25", "row.24", "row.label" or "row.text"; the first is where the line points. */
  cells: string[];
}

export interface SavedAnswer {
  question: string;
  /** The question on a button. */
  short: string;
  /** Words that, typed in a question, mean this one. */
  words: string[];
  /** The answer with [[n]] after each figure that evidence n supports. */
  marked: string;
  evidence: Evidence[];
  model: string;
  seconds: number;
  cost: number;
}

/** The demo's saved answers shown on the homepage, and where the report prints what each one cites. */
const SHOWN: { question: string; short: string; words: string[]; cells: string[][] }[] = [
  {
    question: "What was revenue in 2025, and how much did it grow?",
    short: "How much did revenue grow?",
    words: ["revenue", "sales", "grow", "turnover", "income"],
    cells: [["rev.25", "rev.label"], ["rev.24", "rev.label"], ["rev.text"]],
  },
  {
    question: "What was the profit for the year in 2025 compared with 2024?",
    short: "Was it a better year for profit?",
    words: ["profit", "earn", "better", "loss", "margin"],
    cells: [["profit.25", "profit.24", "profit.label"], ["profit.text"]],
  },
  {
    question: "How much cash did the company hold at 30 June 2025?",
    short: "How much cash is left?",
    words: ["cash", "bank", "hold", "liquid", "money"],
    cells: [["cash.25", "cash.label"]],
  },
  {
    question: "Which segment grew fastest in 2025?",
    short: "Which segment grew fastest?",
    words: ["segment", "fastest", "printing", "furniture", "office", "division"],
    cells: [["print.text"], ["print.24", "print.25", "print.label"]],
  },
];

function find(question: string) {
  const saved = demo.answers.find((a) => a.question === question);
  if (!saved) throw new Error(`demo-answers.json has no answer to "${question}"`);
  return saved;
}

export const ANSWERS: SavedAnswer[] = SHOWN.map(({ question, short, words, cells }) => {
  const saved = find(question);
  if (saved.provenance.length !== cells.length) throw new Error(`"${question}" cites ${saved.provenance.length} places, not ${cells.length}`);
  return {
    question,
    short,
    words,
    marked: saved.marked,
    evidence: saved.provenance.map((p, i) => ({ page: p.page_number, cells: cells[i] })),
    model: saved.usage.model,
    seconds: saved.usage.seconds,
    cost: saved.usage.cost_usd,
  };
});

/** Where the first answer's time went, in seconds. */
export const FIRST_STAGES = find(SHOWN[0].question).usage.stages;
