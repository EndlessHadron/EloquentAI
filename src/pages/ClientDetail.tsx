import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { ArrowLeft, Building2, Calendar, CreditCard, Mail, Pencil, Save, X } from 'lucide-react'
import { Button } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { Money } from '../components/ui/Money'
import { formatShortDate, fromDateInputValue, toDateInputValue } from '../lib/format'
import { computeClientStats } from '../lib/metrics'
import { usePageTitle } from '../lib/usePageTitle'
import { useClients } from '../state/ClientsContext'
import { SEGMENTS, type Client, type Segment } from '../types'

const FINANCIAL_INPUT_STYLES =
  'bg-gray-50 border border-gray-200 rounded-lg focus:outline-none focus:border-[#57288F] focus:ring-1 focus:ring-[#57288F]'

/**
 * Detail page for one client.
 *
 * Save rules, as in the reference:
 * - The segment is always saved.
 * - Lifetime value, transaction count and last activity are saved only while the Financial
 *   Overview card is in edit mode. An empty date leaves the last activity as it was.
 * - Nothing changes on the dashboard or in the KPIs until the save has completed.
 */
export function ClientDetail() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { clients, transactions, updateClient } = useClients()

  const [client, setClient] = useState<Client>()
  const [segment, setSegment] = useState<Segment>('Individual')
  const [isSaving, setIsSaving] = useState(false)
  const [isEditingFinancials, setIsEditingFinancials] = useState(false)
  const [lifetimeValue, setLifetimeValue] = useState(0)
  const [transactionCount, setTransactionCount] = useState(0)
  const [lastActivityDate, setLastActivityDate] = useState('')

  usePageTitle('Eloquent Case Study')

  // Load the saved record into the form, and again whenever the saved record changes.
  // The client is copied into state, as in the reference, so the page first renders
  // "Loading entity..." and an unknown id stays on that text.
  useEffect(() => {
    const found = clients.find((c) => c.id === id)
    if (!found) return

    const saved = computeClientStats(found, transactions)
    setClient(found)
    setSegment(found.segment)
    setLifetimeValue(saved.totalSpent)
    setTransactionCount(saved.transactionCount)
    setLastActivityDate(toDateInputValue(saved.lastActivityIso))
  }, [id, clients, transactions])

  if (!client) {
    return <div className="p-8 text-center text-gray-500">Loading entity...</div>
  }

  const stats = computeClientStats(client, transactions)

  const handleSave = async () => {
    setIsSaving(true)

    const changes: Partial<Client> = { segment }
    if (isEditingFinancials) {
      changes.lifetimeValueOverride = lifetimeValue
      changes.transactionCountOverride = transactionCount
      if (lastActivityDate) {
        changes.lastActivityOverride = fromDateInputValue(lastActivityDate)
      }
    }

    await updateClient(client.id, changes)
    setIsSaving(false)
    setIsEditingFinancials(false)
    navigate('/')
  }

  const toggleFinancialEdit = () => {
    if (isEditingFinancials) {
      // Cancel: put the saved figures back into the inputs.
      setLifetimeValue(stats.totalSpent)
      setTransactionCount(stats.transactionCount)
      setLastActivityDate(toDateInputValue(stats.lastActivityIso))
    }
    setIsEditingFinancials(!isEditingFinancials)
  }

  return (
    <div className="space-y-6">
      <button
        onClick={() => navigate('/')}
        className="flex items-center text-gray-500 hover:text-[#57288F] transition-colors group"
      >
        <ArrowLeft className="w-4 h-4 mr-2 group-hover:-translate-x-1 transition-transform" />
        Back to Dashboard
      </button>

      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 mb-2">{client.name}</h1>
          <div className="flex items-center text-gray-500 text-sm">
            <span className="bg-gray-200 text-gray-700 px-2 py-0.5 rounded text-xs font-medium mr-3">
              ID: {client.id}
            </span>
            <span>Joined {formatShortDate(client.joinDate)}</span>
          </div>
        </div>
        <Button
          variant="success"
          onClick={handleSave}
          isLoading={isSaving}
          className="shadow-md hover:shadow-lg"
        >
          <Save className="w-4 h-4 mr-2" />
          Save Changes
        </Button>
      </div>

      <div className="grid gap-6">
        <Card className="border-l-4 border-l-[#57288F]">
          <h2 className="text-lg font-semibold text-gray-900 mb-6">Entity Configuration</h2>

          <div className="grid gap-6 md:grid-cols-2">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Client Segment</label>
              <select
                value={segment}
                onChange={(event) => setSegment(event.target.value as Segment)}
                className="w-full px-4 py-2.5 rounded-lg border-gray-200 bg-gray-50 focus:bg-white focus:border-[#57288F] focus:ring-[#57288F] transition-all"
              >
                {SEGMENTS.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Status</label>
              <div className="px-4 py-2.5 bg-gray-50 rounded-lg text-gray-600 border border-gray-100 flex items-center justify-between">
                <span className="capitalize">{client.status}</span>
                <div
                  className={`w-2 h-2 rounded-full ${client.status === 'active' ? 'bg-green-500' : 'bg-gray-400'}`}
                />
              </div>
            </div>
          </div>
        </Card>

        <div className="grid md:grid-cols-2 gap-6">
          <Card>
            <h3 className="text-sm font-medium text-gray-500 mb-4 flex items-center">
              <Building2 className="w-4 h-4 mr-2" /> Contact Details
            </h3>
            <div className="space-y-3">
              <div>
                <div className="text-xs text-gray-400">Email Address</div>
                <div className="text-gray-900 font-medium flex items-center">
                  <Mail className="w-3 h-3 mr-2 text-gray-400" />
                  {client.email}
                </div>
              </div>
            </div>
          </Card>

          <Card
            className={`transition-all duration-300 ${isEditingFinancials ? 'ring-2 ring-[#57288F]/20 shadow-md' : ''}`}
          >
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-medium text-gray-500 flex items-center">
                <CreditCard className="w-4 h-4 mr-2" /> Financial Overview
              </h3>
              <Button variant="ghost" onClick={toggleFinancialEdit} className="h-8 px-2 text-xs">
                {isEditingFinancials ? (
                  <span className="flex items-center text-gray-500">
                    <X className="w-3 h-3 mr-1" /> Cancel
                  </span>
                ) : (
                  <span className="flex items-center text-[#57288F]">
                    <Pencil className="w-3 h-3 mr-1" /> Edit
                  </span>
                )}
              </Button>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <div className="text-xs text-gray-400 mb-1">Lifetime Value</div>
                {isEditingFinancials ? (
                  <div className="relative">
                    <span className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400">
                      $
                    </span>
                    <input
                      type="number"
                      value={lifetimeValue}
                      onChange={(event) => setLifetimeValue(Number(event.target.value))}
                      className={`w-full pl-8 pr-4 py-2 text-sm font-bold text-[#57288F] ${FINANCIAL_INPUT_STYLES}`}
                    />
                  </div>
                ) : (
                  <div className="text-xl font-bold text-[#57288F]">
                    <Money value={stats.totalSpent} />
                  </div>
                )}
              </div>

              <div>
                <div className="text-xs text-gray-400 mb-1">Total Transactions</div>
                {isEditingFinancials ? (
                  <input
                    type="number"
                    value={transactionCount}
                    onChange={(event) => setTransactionCount(Number(event.target.value))}
                    className={`w-full px-4 py-2 text-sm font-bold text-gray-900 ${FINANCIAL_INPUT_STYLES}`}
                  />
                ) : (
                  <div className="text-xl font-bold text-gray-900">{stats.transactionCount}</div>
                )}
              </div>

              <div className="col-span-2 pt-2 border-t border-gray-100">
                <div className="text-xs text-gray-400 mb-1">Last Activity</div>
                {isEditingFinancials ? (
                  <input
                    type="date"
                    value={lastActivityDate}
                    onChange={(event) => setLastActivityDate(event.target.value)}
                    className={`w-full px-4 py-2 text-sm font-bold text-gray-900 ${FINANCIAL_INPUT_STYLES}`}
                  />
                ) : (
                  <div className="text-sm font-medium text-gray-700 flex items-center mt-1">
                    <Calendar className="w-3 h-3 mr-2 text-gray-400" />
                    {stats.lastActivity}
                  </div>
                )}
              </div>
            </div>
          </Card>
        </div>
      </div>
    </div>
  )
}
