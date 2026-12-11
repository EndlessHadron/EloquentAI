import { createContext, useContext, useState, type ReactNode } from 'react'
import { INITIAL_CLIENTS } from '../data/clients'
import { TRANSACTIONS } from '../data/transactions'
import type { Client, Transaction } from '../types'

/** The reference simulates a slow API call on save. */
const SAVE_DELAY_MS = 800

interface ClientsContextValue {
  clients: Client[]
  transactions: Transaction[]
  updateClient: (id: string, changes: Partial<Client>) => Promise<void>
}

const ClientsContext = createContext<ClientsContextValue | undefined>(undefined)

/**
 * Holds the client list for both pages. State lives in memory only, as in the reference,
 * so a page reload restores the initial data.
 */
export function ClientsProvider({ children }: { children: ReactNode }) {
  const [clients, setClients] = useState<Client[]>(INITIAL_CLIENTS)

  const updateClient = (id: string, changes: Partial<Client>) =>
    new Promise<void>((resolve) => {
      setTimeout(() => {
        setClients((current) =>
          current.map((client) => (client.id === id ? { ...client, ...changes } : client)),
        )
        resolve()
      }, SAVE_DELAY_MS)
    })

  return (
    <ClientsContext.Provider value={{ clients, transactions: TRANSACTIONS, updateClient }}>
      {children}
    </ClientsContext.Provider>
  )
}

export function useClients() {
  const context = useContext(ClientsContext)
  if (context === undefined) {
    throw new Error('useClients must be used within a ClientsProvider')
  }
  return context
}
