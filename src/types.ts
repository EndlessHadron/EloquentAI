export type Segment = 'Enterprise' | 'SME' | 'Startup' | 'Individual'

export const SEGMENTS: Segment[] = ['Enterprise', 'SME', 'Startup', 'Individual']

export interface Client {
  id: string
  name: string
  email: string
  segment: Segment
  /** Date only, for example "2023-01-15". */
  joinDate: string
  status: 'active' | 'inactive'
  /** Values saved from the detail page. When unset, the figure is computed from transactions. */
  lifetimeValueOverride?: number
  transactionCountOverride?: number
  /** Full ISO timestamp. */
  lastActivityOverride?: string
}

export interface Transaction {
  id: string
  clientId: string
  amount: number
  /** Full ISO timestamp. */
  date: string
  status: 'completed' | 'failed'
  category: 'Subscription' | 'Add-on'
}
