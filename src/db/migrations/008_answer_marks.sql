-- The answer text with numbered evidence marks (UI Phase 3).
--
-- The chat history stores the answer as shown while it streamed, with
-- "[Page 16]" labels. The marked text puts [[n]] where a sentence cites
-- citation n under the answer, so a reopened chat shows the same numbered
-- marks as the live one. Answers kept before this have none.

ALTER TABLE chat_answers ADD COLUMN answer_marked text NOT NULL DEFAULT '';
