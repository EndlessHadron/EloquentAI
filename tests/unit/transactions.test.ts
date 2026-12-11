import { describe, expect, it } from 'vitest'
import { INITIAL_CLIENTS } from '../../src/data/clients'
import { TRANSACTIONS } from '../../src/data/transactions'
import { computeClientStats } from '../../src/lib/metrics'

// Figures read from the reference site's table. If the seeded generator drifts by a single
// random draw, these stop matching.
const REFERENCE_TABLE: Record<string, { totalSpent: number; transactions: number }> = {
  u1: { totalSpent: 45248, transactions: 13 },
  u2: { totalSpent: 920, transactions: 3 },
  u3: { totalSpent: 783, transactions: 3 },
  u4: { totalSpent: 48693, transactions: 13 },
  u5: { totalSpent: 1681, transactions: 7 },
  u6: { totalSpent: 799, transactions: 3 },
  u7: { totalSpent: 1097, transactions: 3 },
  u8: { totalSpent: 55946, transactions: 15 },
  u10: { totalSpent: 2193, transactions: 7 },
  u11: { totalSpent: 842, transactions: 3 },
  u12: { totalSpent: 689, transactions: 3 },
  u13: { totalSpent: 60411, transactions: 14 },
  u14: { totalSpent: 1850, transactions: 8 },
  u17: { totalSpent: 43694, transactions: 13 },
  u23: { totalSpent: 987, transactions: 3 },
}

describe('seeded transaction data', () => {
  it('generates 120 transactions, 111 of them completed', () => {
    expect(TRANSACTIONS).toHaveLength(120)
    expect(TRANSACTIONS.filter((t) => t.status === 'completed')).toHaveLength(111)
  })

  it('gives every client the totals shown on the reference site', () => {
    for (const client of INITIAL_CLIENTS) {
      const stats = computeClientStats(client, TRANSACTIONS)
      expect({ totalSpent: stats.totalSpent, transactions: stats.transactionCount }).toEqual(
        REFERENCE_TABLE[client.id],
      )
    }
  })

  it('dates the latest completed transaction of each client like the reference', () => {
    const latestDay = (id: string) => {
      const client = INITIAL_CLIENTS.find((c) => c.id === id)!
      return computeClientStats(client, TRANSACTIONS).lastActivityIso.slice(0, 10)
    }
    expect(latestDay('u1')).toBe('2026-03-03')
    expect(latestDay('u4')).toBe('2026-02-15')
    expect(latestDay('u5')).toBe('2025-12-18')
    expect(latestDay('u17')).toBe('2025-12-17')
  })
})
