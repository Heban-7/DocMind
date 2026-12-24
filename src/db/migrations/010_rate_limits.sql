-- Counters for a server that strangers can reach (src/api/limits.py).
--
-- One row per thing counted, per caller, per window of time: sign-ups from
-- one address in this hour, questions of one account in this hour, pages one
-- account added today. A caller is an account id or a salted hash of a network
-- address, never the address itself. Rows are deleted once their window is over.
--
-- The table is read before an account is known (sign-up, sign-in), so it has
-- no tenant and no row rule, like users.

CREATE TABLE rate_limits (
    kind text NOT NULL,
    who text NOT NULL,
    window_start timestamptz NOT NULL,
    ends_at timestamptz NOT NULL,
    count integer NOT NULL,
    PRIMARY KEY (kind, who, window_start)
);
CREATE INDEX rate_limits_ends ON rate_limits (ends_at);

GRANT SELECT, INSERT, UPDATE, DELETE ON rate_limits TO docmind_app;
