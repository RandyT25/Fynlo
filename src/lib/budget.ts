type Cat = { id: string; parent_id: string | null }
type Bud = { category_id: string | null; amount: number }
type Exp = { category_id: string | null; amount: number }

/**
 * Month spending that counts against one budget. A category budget includes its
 * subcategories. A budget with no category is the flexible one: every expense
 * that no category budget claims.
 */
export function spentFor(budget: Bud, budgets: Bud[], expenses: Exp[], categories: Cat[]): number {
  const parent = new Map(categories.map(c => [c.id, c.parent_id]))
  const claimed = new Set(budgets.map(b => b.category_id).filter(Boolean))
  return expenses.reduce((sum, e) => {
    const own = e.category_id
    const up = own ? parent.get(own) ?? null : null
    const counts = budget.category_id
      ? own === budget.category_id || up === budget.category_id
      : !(own && claimed.has(own)) && !(up && claimed.has(up))
    return counts ? sum + Number(e.amount) : sum
  }, 0)
}
