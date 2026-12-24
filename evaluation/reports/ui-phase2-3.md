# UI Phases 2 and 3: one app shell, and evidence you can follow

Phase 2 (commits c28d5de, bf89a3e) put every signed-in page in one frame.
Phase 3 (this commit) numbers the evidence: each figure in an answer carries
a mark, the same number sits on the chip under the answer and on the box
drawn on the source page, and the page opens beside the conversation.

## Phase 2: one app shell

| Change | Where |
| --- | --- |
| One rail for Chat, Review (with its count) and Usage, the library of documents with their chats, upload, and an account menu (theme, Benchmarks, how DocMind works, About, sign out) | `components/layout/AppShell.tsx`, `Rail.tsx`, `Library.tsx` |
| Phones: a top bar and the rail as a drawer | `AppShell.tsx`, `ui/Modal.tsx` (`drawer`) |
| The health dot became a banner shown only when the server cannot be reached | `layout/OfflineBanner.tsx`, `hooks/useHealth.ts` |
| Plain names: "Open DocMind", "This report / All reports" in the composer, "Strict citations" (was Audit) with its meaning one tap away | `layout/Navbar.tsx`, `chat/ChatInput.tsx` |
| One upload indicator: steps, the reason when it fails, and Try again; the finished upload becomes a document chip | `chat/ProcessingProgressMessage.tsx`, `chat/DocumentChip.tsx` |
| Retired: the dashboard sidebar and header, the health indicator, two list hooks | |

## Phase 3: numbered evidence

| Change | Where |
| --- | --- |
| The answer engine reports the step it is on (`understand`, `retrieve`, `answer`, `check`); the stream sends each as a `stage` event, and the chat shows it as one line while it waits | `src/agents/query_agent.py` (`_stage`), `src/api/services.py`, `hooks/useChat.ts` |
| The checked answer comes back a second time with `[[n]]` where it cites evidence n, n being its chip under the answer; duplicate evidence shares a number | `marked_text` in `query_agent.py`, `index_out` in `src/query/provenance.py`, `answer_marked` on `QueryAnswer` and `ChatResponse` |
| Each citation lists the figures of the answer the number checker matched in it | `checked_numbers` on `Citation` |
| The marked answer is stored with the chat and comes back when it is reopened | `src/db/migrations/008_answer_marks.sql`, `src/db/repos.py`, `HistoryMessage.marked` |
| Marks in the answer text: a numbered highlighter tab with a tick when its figure was matched; numbered chips under the answer | `chat/ChatMessage.tsx`, `chat/ProvenanceBadge.tsx`, `ui/Evidence.tsx` |
| The evidence pane: docked beside the conversation from 1280 px, a dialog on tablets, a full-screen sheet on phones. The page with the numbered box (drawn in 200 ms), what the checker matched, the passage in serif opening at the matched figure with the figure highlighted, and how that page was read (engine and confidence, from the page ledger) | `chat/EvidenceView.tsx`, `pdf/PdfPageViewer.tsx` (`mark`, `fileUrl`), `ui/Modal.tsx` (`sheet`) |
| Model, time and cost moved into a small Details disclosure under the answer | `chat/ChatMessage.tsx` |
| Retired: the citation dialog | `chat/PDFViewerModal.tsx` |

Answers saved before this change have no marks: their `[Page N]` text is
linked to the citation of that page when the chat kept its citations, and
left as text otherwise.

## Checked

| Check | Result |
| --- | --- |
| Backend tests | 305 passed (`uv run pytest`), including new `tests/test_answer_marks.py` and the stage and marked-answer assertions in `tests/test_api.py` and `tests/test_api_security.py` |
| A real question on the sample report (gpt-4o-mini, $0.00084) | stages shown in order (reading the question, finding the evidence, writing the answer, checking); the answer came back with mark 1, ticked; the pane opened page 16 with the box numbered 1 around the paragraph that prints ETB 35 billion |
| Reopened chat | the same mark and chip |
| 1440, 768 and 390 px | docked pane, dialog, full-screen sheet |
| `npx tsc --noEmit`, `npx eslint src`, `npm run lint:tokens`, `npm run build` | pass |
