-- Balances now follow edits too: undo the old row, then apply the new one.
CREATE OR REPLACE FUNCTION apply_transaction(t transactions, sign INT)
RETURNS VOID AS $$
BEGIN
  IF t.deleted_at IS NOT NULL THEN RETURN; END IF;
  IF t.type IN ('income', 'refund') THEN
    UPDATE accounts SET balance = balance + sign * t.amount WHERE id = t.account_id;
  ELSE
    UPDATE accounts SET balance = balance - sign * t.amount WHERE id = t.account_id;
    IF t.type = 'transfer' AND t.to_account_id IS NOT NULL THEN
      -- Paying a loan or credit card lowers what is owed.
      UPDATE accounts SET balance = balance
        + sign * t.amount * (CASE WHEN type IN ('loan', 'credit_card') THEN -1 ELSE 1 END)
      WHERE id = t.to_account_id;
    END IF;
  END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Only the trigger may call it; otherwise anyone could change any balance.
REVOKE EXECUTE ON FUNCTION apply_transaction(transactions, INT) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION update_account_balance()
RETURNS TRIGGER AS $$
BEGIN
  IF TG_OP <> 'INSERT' THEN PERFORM apply_transaction(OLD, -1); END IF;
  IF TG_OP <> 'DELETE' THEN PERFORM apply_transaction(NEW, 1); END IF;
  RETURN COALESCE(NEW, OLD);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- A monthly bill can be recorded once per calendar month.
CREATE UNIQUE INDEX IF NOT EXISTS one_bill_per_month ON transactions
  (recurring_id, (EXTRACT(YEAR FROM date)), (EXTRACT(MONTH FROM date)))
  WHERE recurring_id IS NOT NULL AND deleted_at IS NULL;
