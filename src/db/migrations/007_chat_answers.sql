-- What each answer cited and cost, kept with the conversation (UI Phase 0).
--
-- The chat text lives in LangGraph's checkpoint tables; the citations, the
-- model, the cost and the status are computed after the graph and were only
-- sent to the browser once. Kept here, a reopened chat shows them again. An
-- answer is matched to its message by a hash of the answer's text, so turns
-- saved before this table existed simply show no citations.

CREATE TABLE chat_answers (
    id           bigserial PRIMARY KEY,
    tenant_id    uuid NOT NULL DEFAULT app_tenant(),
    thread_id    text NOT NULL,
    answer_hash  text NOT NULL,
    status       text NOT NULL DEFAULT 'answered',
    provenance   jsonb NOT NULL DEFAULT '[]'::jsonb,
    usage        jsonb NOT NULL DEFAULT '{}'::jsonb,
    created_at   timestamptz NOT NULL DEFAULT now(),
    FOREIGN KEY (tenant_id, thread_id) REFERENCES threads (tenant_id, id) ON DELETE CASCADE
);
CREATE INDEX chat_answers_thread ON chat_answers (tenant_id, thread_id, created_at);

ALTER TABLE chat_answers ENABLE ROW LEVEL SECURITY;
ALTER TABLE chat_answers FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON chat_answers USING (tenant_id = app_tenant()) WITH CHECK (tenant_id = app_tenant());
GRANT SELECT, INSERT, DELETE ON chat_answers TO docmind_app;
GRANT USAGE ON SEQUENCE chat_answers_id_seq TO docmind_app;
