# Check of the whole app: the golden set again

Golden set v1: 25 documents, 1237 pages, 184 figures, 142 questions (0 figures confirmed by a person so far).
Generated 2026-12-24T17:06:31+00:00 on Intel64 Family 6 Model 186 Stepping 2, GenuineIntel, for commit 14eb923; answers by gpt-4o-mini, one call per question, each question asked once.

The pages were rebuilt from the stored raw results of the layout, OCR and vision engines, so this run did not measure reading time; the last real measurement is in [m9-citation-boxes.md](m9-citation-boxes.md). The small corrections made after 14eb923 are not in these numbers.

## Before and after

Both runs on the same machine, with the same model, questions and scoring.

| Metric | Before (290a5d0) | After (14eb923) |
| --- | --- | --- |
| Questions answered correctly | 119 of 142 (83.8%) | 122 of 142 (85.9%) |
| ... right before and wrong now | | 0 |
| Answerable questions answered plainly, without "Not found" | 89 of 117 | 90 of 117 |
| Unanswerable questions correctly refused | 92.0% | 96.0% |
| False refusals on answerable questions | 6.8% | 6.8% |
| Scanned documents (35 questions) | 74.3% | 80.0% |
| Percentage changes (14 questions) | 71.4% | 78.6% |
| FactTable holds the right value | 94.6% | 95.1% |

8 of the 122 right answers say "Not found in the document" and then state a figure that counts as right. In one of them (dbe_audit_2023-q02) it is a neighbouring figure that passes on the 0.5% tolerance.

On the scans, 86 table cells with a mark beside the figure were compared with the page by eye: 51 right, 6 wrong and 29 marked `[unreadable]`, against 45, 23 and 18 with an earlier version of the scan rules (a92bc61).

## Extraction

| Metric | Value |
| --- | --- |
| Pages with extracted content | 1226 of 1237 (99.1%) |
| Pages silently missing (no content, no failure flag) | 0 |
| Gold figures intact on the right page | 97.3% |
| Gold figures with digits split by spaces | 0.0% |
| Gold figures missing from the whole extraction | 2.2% |
| Gold figures found only on another page | 0.5% |
| Label and value on the same row (table row integrity) | 81.0% |
| FactTable holds the right value | 95.1% |
| FactTable holds the figure with a wrong value | 0.0% |
| ...with the right sign, scale and unit (typed facts, M5) | 90.2% |
| ...of the figures intact on their page | 92.7% |
| ...and labels and period that identify it | 70.1% |

| Class | Figures | Intact on page | Split digits | Missing | Row intact | Fact correct |
| --- | --- | --- | --- | --- | --- | --- |
| A_annual_report | 76 | 100.0% | 0.0% | 0.0% | 94.7% | 98.7% |
| B_scanned | 34 | 94.1% | 0.0% | 2.9% | 61.8% | 88.2% |
| C_mixed_technical | 26 | 100.0% | 0.0% | 0.0% | 92.3% | 100.0% |
| D_table_heavy | 39 | 100.0% | 0.0% | 0.0% | 82.1% | 100.0% |
| E_amharic_scanned | 9 | 66.7% | 0.0% | 33.3% | 0.0% | 55.6% |

Pages flagged for a person to check: 178

## Retrieval and answers

| Metric | Value |
| --- | --- |
| Questions answered correctly | 85.9% of 142 |
| Answerable questions answered correctly | 83.8% |
| False refusals on answerable questions | 6.8% |
| Unanswerable questions correctly refused | 96.0% |
| Retrieval: a gold page in the top 5 | 84.6% |
| Citation precision (share of citations on a gold page) | 0.634 |
| Citation support (share of citations on a page that prints the answer) | 0.9 |
| Box on the printed figure (right answers whose figure has a box: 46) | 95.7 |
| Answers citing at least one gold page | 71.8% |
| "Not found" answers that still state the right figure | 8 |
| Latency p50 / p95 | 2.26 s / 3.41 s |
| Time to first token, p50 | 1.13 s |
| LLM calls per question | 1 |
| Cost per question | $0.000565 |
| Errors | 0 |

| Question type | Questions | Correct | False refusals | Retrieval hit@5 | Citation precision |
| --- | --- | --- | --- | --- | --- |
| change_percent | 14 | 78.6% | 7.1% | 78.6% | 0.489 |
| list | 6 | 50.0% | 33.3% | 83.3% | 0.361 |
| lookup_number | 97 | 86.6% | 5.2% | 85.6% | 0.672 |
| unanswerable | 25 | 96.0% | n/a | n/a | n/a |

| Document class | Questions | Correct | Retrieval hit@5 |
| --- | --- | --- | --- |
| A_annual_report | 42 | 88.1% | 85.7% |
| B_scanned | 35 | 80.0% | 79.3% |
| C_mixed_technical | 21 | 90.5% | 88.2% |
| D_table_heavy | 30 | 96.7% | 80.0% |
| E_amharic_scanned | 14 | 64.3% | 100.0% |

## How to reproduce

```
python -m evaluation.run extract --run runs/<name>
python -m evaluation.run qa --run runs/<name>
python -m evaluation.run score --run runs/<name>
```

Scores are deterministic (no LLM judge). Golden figures marked `draft` have not yet been confirmed by a person.
