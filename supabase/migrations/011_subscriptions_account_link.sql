-- Add account_id to subscriptions so each subscription can be pre-linked to an account.
-- When set, "Mark as Paid" auto-uses this account without asking.

ALTER TABLE subscriptions
  ADD COLUMN IF NOT EXISTS account_id UUID REFERENCES accounts(id) ON DELETE SET NULL;
