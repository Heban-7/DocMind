-- Messages sent from the public contact page.
--
-- They belong to no account, so the table has no tenant and no row rule:
-- the app adds a message, and only the site's owner (an email listed in
-- DOCMIND_ADMIN_EMAILS) reads them through the API. The sender's network
-- address is kept only as a salted hash, to limit how often one sender can
-- write.

CREATE TABLE contact_messages (
    id uuid PRIMARY KEY,
    name text NOT NULL,
    email text NOT NULL,
    organisation text NOT NULL DEFAULT '',
    topic text NOT NULL DEFAULT '',
    message text NOT NULL,
    sender_hash text NOT NULL DEFAULT '',
    created_at timestamptz NOT NULL DEFAULT now(),
    read_at timestamptz
);
CREATE INDEX contact_messages_created ON contact_messages (created_at DESC);
CREATE INDEX contact_messages_sender ON contact_messages (sender_hash, created_at DESC);

GRANT SELECT, INSERT, UPDATE ON contact_messages TO docmind_app;
