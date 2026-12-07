-- Remove duplicate "Loan Payment" system categories, keeping the oldest one.
UPDATE categories
SET deleted_at = NOW()
WHERE name = 'Loan Payment'
  AND is_system = true
  AND parent_id IS NULL
  AND deleted_at IS NULL
  AND id NOT IN (
    SELECT id FROM categories
    WHERE name = 'Loan Payment'
      AND is_system = true
      AND parent_id IS NULL
      AND deleted_at IS NULL
    ORDER BY created_at ASC
    LIMIT 1
  );
