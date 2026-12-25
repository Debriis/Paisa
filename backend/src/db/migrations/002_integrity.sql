ALTER TABLE jar_allocations ADD COLUMN IF NOT EXISTS request_id text;
CREATE UNIQUE INDEX IF NOT EXISTS allocation_request_unique ON jar_allocations(user_id, request_id);
CREATE TABLE IF NOT EXISTS category_preferences (
  user_id uuid REFERENCES users ON DELETE CASCADE, merchant text, category_id uuid REFERENCES categories,
  PRIMARY KEY(user_id, merchant)
);
-- Legacy jars already include detected rows. Preserve the recorded posting per row
-- so later edits reverse precisely the contribution present at upgrade time.
ALTER TABLE transactions ADD COLUMN posted_amount numeric(12,2);
UPDATE transactions SET posted_amount=CASE type WHEN 'expense' THEN -amount WHEN 'transfer' THEN 0 ELSE amount END;
ALTER TABLE transactions ALTER COLUMN posted_amount SET NOT NULL;
ALTER TABLE transactions ALTER COLUMN posted_amount SET DEFAULT 0;
