import { describe, expect, it } from 'vitest'
import { INITIAL_CLIENTS } from '../../src/data/clients'
import { TRANSACTIONS } from '../../src/data/transactions'
import { computeClientStats, computeKpis } from '../../src/lib/metrics'
import type { Client } from '../../src/types'

/** The day the reference data was generated. Its preview image shows Churn Risk 2. */
const GENERATION_DAY = new Date('2026-03-04T12:00:00Z')
/** The day this clone was built. The live reference showed Churn Risk 7. */
const BUILD_DAY = new Date('2026-12-10T12:00:00Z')

function withChanges(id: string, changes: Partial<Client>): Client[] {
  return INITIAL_CLIENTS.map((client) => (client.id === id ? { ...client, ...changes } : client))
}

describe('KPIs on untouched data', () => {
  it('matches the reference on the day the data was generated', () => {
    expect(computeKpis(INITIAL_CLIENTS, TRANSACTIONS, GENERATION_DAY)).toEqual({
      averageLifetimeValue: 17722,
      enterpriseRevenueShare: '95.5',
      churnRiskCount: 2,
    })
  })

  it('counts every active Enterprise and SME client as at risk once 60 days have passed', () => {
    expect(computeKpis(INITIAL_CLIENTS, TRANSACTIONS, BUILD_DAY).churnRiskCount).toBe(7)
  })

  it('never counts an inactive client as at risk', () => {
    const allActive = withChanges('u5', { status: 'active' })
    expect(computeKpis(allActive, TRANSACTIONS, BUILD_DAY).churnRiskCount).toBe(8)
  })
})

describe('KPIs after edits (values observed on the reference site)', () => {
  it('lifetime value override moves Avg Customer LTV and leaves Enterprise Revenue alone', () => {
    const kpis = computeKpis(withChanges('u1', { lifetimeValueOverride: 100000 }), TRANSACTIONS)
    expect(kpis.averageLifetimeValue).toBe(21372)
    expect(kpis.enterpriseRevenueShare).toBe('95.5')
  })

  it('moving an Enterprise client to SME lowers Enterprise Revenue only', () => {
    const kpis = computeKpis(withChanges('u1', { segment: 'SME' }), TRANSACTIONS, BUILD_DAY)
    expect(kpis).toEqual({
      averageLifetimeValue: 17722,
      enterpriseRevenueShare: '78.5',
      churnRiskCount: 7,
    })
  })

  it('moving a Startup client to Enterprise raises Enterprise Revenue and Churn Risk', () => {
    const kpis = computeKpis(withChanges('u2', { segment: 'Enterprise' }), TRANSACTIONS, BUILD_DAY)
    expect(kpis.enterpriseRevenueShare).toBe('95.9')
    expect(kpis.churnRiskCount).toBe(8)
  })

  it('a recent last activity takes a client out of Churn Risk', () => {
    const edited = withChanges('u1', { lastActivityOverride: '2026-12-10T00:00:00.000Z' })
    expect(computeKpis(edited, TRANSACTIONS, BUILD_DAY).churnRiskCount).toBe(6)
  })

  it('transaction count override changes no KPI', () => {
    const edited = withChanges('u1', { transactionCountOverride: 99 })
    expect(computeKpis(edited, TRANSACTIONS, BUILD_DAY)).toEqual(
      computeKpis(INITIAL_CLIENTS, TRANSACTIONS, BUILD_DAY),
    )
  })
})

describe('Churn Risk window', () => {
  const client: Client = { ...INITIAL_CLIENTS[0], lastActivityOverride: '2026-03-03T12:00:00.000Z' }
  const atRisk = (now: string) =>
    computeKpis([client], TRANSACTIONS, new Date(now)).churnRiskCount === 1

  it('keeps a client safe up to and including day 60', () => {
    expect(atRisk('2026-05-02T12:00:00.000Z')).toBe(false)
  })

  it('flags the client as soon as day 61 starts', () => {
    expect(atRisk('2026-05-02T12:00:00.001Z')).toBe(true)
  })

  it('measures the distance in either direction, so a date in the future also counts', () => {
    expect(atRisk('2026-01-03T12:00:00.000Z')).toBe(false)
    expect(atRisk('2026-01-01T12:00:00.000Z')).toBe(true)
  })
})

describe('client figures', () => {
  const acme = INITIAL_CLIENTS[0]

  it('counts completed transactions only', () => {
    const all = TRANSACTIONS.filter((t) => t.clientId === acme.id)
    expect(all).toHaveLength(15)
    expect(computeClientStats(acme, TRANSACTIONS).transactionCount).toBe(13)
  })

  it('prefers saved overrides, including zero', () => {
    const stats = computeClientStats(
      { ...acme, lifetimeValueOverride: 0, transactionCountOverride: 0 },
      TRANSACTIONS,
    )
    expect(stats.totalSpent).toBe(0)
    expect(stats.transactionCount).toBe(0)
  })

  it('shows "Never" for a client without completed transactions', () => {
    const stats = computeClientStats({ ...acme, id: 'nobody' }, TRANSACTIONS)
    expect(stats).toEqual({
      totalSpent: 0,
      transactionCount: 0,
      lastActivity: 'Never',
      lastActivityIso: '',
    })
  })
})
