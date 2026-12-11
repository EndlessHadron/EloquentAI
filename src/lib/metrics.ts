import type { Client, Segment, Transaction } from '../types'
import { formatShortDate } from './format'

const MS_PER_DAY = 1000 * 60 * 60 * 24
const CHURN_RISK_DAYS = 60
const HIGH_VALUE_SEGMENTS: Segment[] = ['Enterprise', 'SME']

export interface ClientStats {
  totalSpent: number
  transactionCount: number
  /** Formatted for display, or "Never". */
  lastActivity: string
  /** ISO timestamp behind `lastActivity`, or an empty string. */
  lastActivityIso: string
}

export interface Kpis {
  averageLifetimeValue: number
  /** Percentage with one decimal, for example "95.5". */
  enterpriseRevenueShare: string
  churnRiskCount: number
}

/** Only completed transactions count anywhere in the app. Failed ones are ignored. */
function completedTransactionsOf(client: Client, transactions: Transaction[]) {
  return transactions.filter((t) => t.clientId === client.id && t.status === 'completed')
}

function sumAmounts(transactions: Transaction[]) {
  return transactions.reduce((sum, t) => sum + t.amount, 0)
}

function lifetimeValueOf(client: Client, completed: Transaction[]) {
  return client.lifetimeValueOverride ?? sumAmounts(completed)
}

/** The saved override, else the date of the latest completed transaction, else "". */
function lastActivityIsoOf(client: Client, completed: Transaction[]) {
  if (client.lastActivityOverride) return client.lastActivityOverride

  let latest = ''
  for (const t of completed) {
    if (!latest || new Date(t.date).getTime() > new Date(latest).getTime()) latest = t.date
  }
  return latest
}

function isWithinDays(isoDate: string, days: number, now: Date) {
  const elapsedMs = Math.abs(now.getTime() - new Date(isoDate).getTime())
  return Math.ceil(elapsedMs / MS_PER_DAY) <= days
}

/** Figures shown for one client in the table and on the detail page. */
export function computeClientStats(client: Client, transactions: Transaction[]): ClientStats {
  const completed = completedTransactionsOf(client, transactions)
  const lastActivityIso = lastActivityIsoOf(client, completed)

  return {
    totalSpent: lifetimeValueOf(client, completed),
    transactionCount: client.transactionCountOverride ?? completed.length,
    lastActivity: lastActivityIso ? formatShortDate(lastActivityIso) : 'Never',
    lastActivityIso,
  }
}

/**
 * The three sidebar KPIs. Each one reproduces the reference calculation, quirks included.
 *
 * `now` defaults to the real current time, as in the reference, so Churn Risk changes as the
 * calendar moves on. Tests pass a fixed date.
 */
export function computeKpis(
  clients: Client[],
  transactions: Transaction[],
  now: Date = new Date(),
): Kpis {
  // Avg Customer LTV: each client's total (saved overrides included), averaged over all clients.
  const totalLifetimeValue = clients.reduce(
    (sum, client) => sum + lifetimeValueOf(client, completedTransactionsOf(client, transactions)),
    0,
  )
  const averageLifetimeValue = clients.length > 0 ? totalLifetimeValue / clients.length : 0

  // Enterprise Revenue: share of completed transaction volume that belongs to clients currently
  // in the Enterprise segment. It reads raw transactions, so lifetime value overrides do not
  // move it, while a segment change does.
  const enterpriseIds = new Set(clients.filter((c) => c.segment === 'Enterprise').map((c) => c.id))
  const completed = transactions.filter((t) => t.status === 'completed')
  const totalRevenue = sumAmounts(completed)
  const enterpriseRevenue = sumAmounts(completed.filter((t) => enterpriseIds.has(t.clientId)))
  const enterpriseShare = totalRevenue > 0 ? (enterpriseRevenue / totalRevenue) * 100 : 0

  // Churn Risk: active Enterprise or SME clients with no activity in the last 60 days.
  // A client with no activity at all counts as at risk.
  const churnRiskCount = clients.filter((client) => {
    if (client.status !== 'active' || !HIGH_VALUE_SEGMENTS.includes(client.segment)) return false
    const lastActivityIso = lastActivityIsoOf(client, completedTransactionsOf(client, transactions))
    return lastActivityIso ? !isWithinDays(lastActivityIso, CHURN_RISK_DAYS, now) : true
  }).length

  return {
    averageLifetimeValue: Math.round(averageLifetimeValue),
    enterpriseRevenueShare: enterpriseShare.toFixed(1),
    churnRiskCount,
  }
}
