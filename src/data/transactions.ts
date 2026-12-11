import type { Client, Transaction } from '../types'
import { INITIAL_CLIENTS } from './clients'

/** The reference generates every transaction relative to this fixed moment. */
const GENERATION_DATE = '2026-03-04T12:00:00Z'
const SEED = 42

/** Clients whose transactions are all 75 to 104 days older than the generation date. */
const STALE_CLIENT_IDS = ['u5', 'u13', 'u17']

/**
 * Linear congruential generator with the same constants as the reference.
 * The same seed gives the same sequence, so every amount, date and status matches.
 */
function createSeededRandom(seed: number) {
  let state = seed
  return () => {
    state = (state * 1664525 + 1013904223) & 0xffffffff
    return (state >>> 0) / 0xffffffff
  }
}

function transactionsPerClient(client: Client) {
  if (client.segment === 'Enterprise') return 15
  if (client.segment === 'SME') return 8
  return 3
}

/**
 * Rebuilds the reference data set. The order of the random draws matters:
 * days back, amount, status, category, for each transaction of each client in table order.
 */
export function generateTransactions(clients: Client[]): Transaction[] {
  const random = createSeededRandom(SEED)
  const transactions: Transaction[] = []

  for (const client of clients) {
    const isEnterprise = client.segment === 'Enterprise'
    const isStale = STALE_CLIENT_IDS.includes(client.id)

    for (let index = 0; index < transactionsPerClient(client); index++) {
      const daysBack = isStale ? 75 + Math.floor(random() * 30) : Math.floor(random() * 90)
      // Local-time date arithmetic, as in the reference.
      const date = new Date(GENERATION_DATE)
      date.setDate(date.getDate() - daysBack)

      const amount = isEnterprise
        ? Math.floor(random() * 5000) + 1000
        : Math.floor(random() * 500) + 50
      const status = random() > 0.1 ? 'completed' : 'failed'
      const category = random() > 0.7 ? 'Add-on' : 'Subscription'

      transactions.push({
        id: `tx_${client.id}_${index}`,
        clientId: client.id,
        amount,
        date: date.toISOString(),
        status,
        category,
      })
    }
  }

  return transactions
}

/** Generated once from the initial segments. Later segment edits do not change transactions. */
export const TRANSACTIONS: Transaction[] = generateTransactions(INITIAL_CLIENTS)
