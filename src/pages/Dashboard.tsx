import { ClientTable } from '../components/ClientTable'
import { usePageTitle } from '../lib/usePageTitle'
import { useClients } from '../state/ClientsContext'

export function Dashboard() {
  const { clients, transactions } = useClients()
  usePageTitle('Eloquent Case Study')

  return (
    <div className="space-y-6">
      <header className="mb-2">
        <h1 className="text-2xl md:text-3xl font-bold text-gray-900 mb-2">Eloquent Case Study</h1>
      </header>

      <section>
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-xl font-bold text-gray-900">Client Entities</h2>
        </div>
        <ClientTable clients={clients} transactions={transactions} />
      </section>
    </div>
  )
}
