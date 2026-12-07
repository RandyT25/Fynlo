-- Add Laundry as a subcategory under Personal Care
-- Safe to run multiple times (idempotent)

INSERT INTO categories (id, user_id, family_id, parent_id, name, icon, color, type, is_system, order_index)
SELECT
  uuid_generate_v4(), NULL, NULL,
  c.id, 'Laundry', 'washing-machine', c.color, 'expense', true, 6
FROM categories c
WHERE c.name = 'Personal Care' AND c.parent_id IS NULL AND c.deleted_at IS NULL
  AND NOT EXISTS (
    SELECT 1 FROM categories WHERE parent_id = c.id AND name = 'Laundry' AND deleted_at IS NULL
  );
