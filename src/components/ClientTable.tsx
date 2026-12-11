import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { formatStartDate } from '../lib/format'
import { computeClientStats } from '../lib/metrics'
import type { Client, Segment, Transaction } from '../types'
import { Card } from './ui/Card'
import { Money } from './ui/Money'

// Rows per page come from the window height at an assumed 57 px per row (reference logic).
// Wrapped rows are taller, so the table can still run past the window.
const ROW_HEIGHT = 57
const PAGINATION_HEIGHT = 52
const BOTTOM_PADDING = 24
const MIN_ROWS = 3
const DEFAULT_ROWS = 10

const SEGMENT_BADGE_STYLES: Record<Segment, string> = {
  Enterprise: 'bg-purple-100 text-purple-800',
  SME: 'bg-blue-100 text-blue-800',
  Startup: 'bg-gray-100 text-gray-800',
  Individual: 'bg-gray-100 text-gray-800',
}

const PAGE_BUTTON_STYLES =
  'p-2 rounded-lg bg-white shadow-sm border border-gray-100 text-gray-600 hover:bg-gray-50 hover:shadow-md transition-all disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-white disabled:hover:shadow-sm'

function capitalize(text: string) {
  return text.charAt(0).toUpperCase() + text.slice(1)
}

interface ClientTableProps {
  clients: Client[]
  transactions: Transaction[]
}

export function ClientTable({ clients, transactions }: ClientTableProps) {
  const navigate = useNavigate()
  const [currentPage, setCurrentPage] = useState(1)
  const [rowsPerPage, setRowsPerPage] = useState(DEFAULT_ROWS)
  const tableBodyRef = useRef<HTMLTableSectionElement>(null)

  const fitRowsToWindow = useCallback(() => {
    if (!tableBodyRef.current) return
    const tableBodyTop = tableBodyRef.current.getBoundingClientRect().top
    const availableHeight = window.innerHeight - tableBodyTop - PAGINATION_HEIGHT - BOTTOM_PADDING
    setRowsPerPage(Math.max(MIN_ROWS, Math.floor(availableHeight / ROW_HEIGHT)))
  }, [])

  useEffect(() => {
    // Short delay so the layout has settled before measuring.
    const timer = setTimeout(fitRowsToWindow, 50)
    window.addEventListener('resize', fitRowsToWindow)
    return () => {
      clearTimeout(timer)
      window.removeEventListener('resize', fitRowsToWindow)
    }
  }, [fitRowsToWindow])

  const totalPages = Math.ceil(clients.length / rowsPerPage)

  // Return to the first page when a resize leaves the current page out of range.
  useEffect(() => {
    if (currentPage > totalPages) setCurrentPage(1)
  }, [currentPage, totalPages])

  const startIndex = (currentPage - 1) * rowsPerPage
  const endIndex = startIndex + rowsPerPage
  const visibleClients = clients.slice(startIndex, endIndex)

  return (
    <div className="space-y-4">
      <Card noPadding className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-[#F9F6F0] text-gray-600 font-medium border border-gray-200">
              <tr>
                <th className="px-6 py-4">Client Name</th>
                <th className="px-6 py-4">Segment</th>
                <th className="px-6 py-4">Status</th>
                <th className="px-6 py-4">Start Date</th>
                <th className="px-6 py-4 text-right">Total Spent</th>
                <th className="px-6 py-4 text-right">Transactions</th>
                <th className="px-6 py-4">Last Active</th>
                <th className="px-6 py-4"></th>
              </tr>
            </thead>
            <tbody ref={tableBodyRef} className="divide-y divide-gray-50">
              {visibleClients.map((client) => {
                const stats = computeClientStats(client, transactions)
                const isActive = client.status === 'active'
                return (
                  <tr
                    key={client.id}
                    className="hover:bg-gray-50/50 transition-colors cursor-pointer group"
                    onClick={() => navigate(`/user/${client.id}`)}
                  >
                    <td className="px-6 py-4">
                      <div className="font-medium text-gray-900">{client.name}</div>
                      <div className="text-xs text-gray-400">{client.email}</div>
                    </td>
                    <td className="px-6 py-4">
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${SEGMENT_BADGE_STYLES[client.segment]}`}
                      >
                        {client.segment}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium ${isActive ? 'bg-green-50 text-green-700' : 'bg-gray-50 text-gray-600'}`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${isActive ? 'bg-green-500' : 'bg-gray-400'}`}
                        />
                        {capitalize(client.status)}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-gray-600">{formatStartDate(client.joinDate)}</td>
                    <td className="px-6 py-4 text-right font-medium text-gray-900">
                      <Money value={stats.totalSpent} />
                    </td>
                    <td className="px-6 py-4 text-right text-gray-600">{stats.transactionCount}</td>
                    <td className="px-6 py-4 text-gray-600">{stats.lastActivity}</td>
                    <td className="px-6 py-4 text-right">
                      <ChevronRight className="w-4 h-4 text-gray-300 group-hover:text-[#57288F] transition-colors inline-block" />
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </Card>

      {totalPages > 1 && (
        <div className="bg-[#F9F6F0] pt-3 pb-2 -mx-1 px-1">
          <div className="flex items-center justify-between px-2">
            {/* prettier-ignore keeps the reference's text-node split, which affects glyph spacing. */}
            {/* prettier-ignore */}
            <div className="text-sm text-gray-500">
              Showing {startIndex + 1}-{Math.min(endIndex, clients.length)} of{' '}
              {clients.length} entities
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => setCurrentPage(currentPage - 1)}
                disabled={currentPage === 1}
                className={PAGE_BUTTON_STYLES}
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              <div className="flex items-center gap-1">
                {Array.from({ length: totalPages }, (_, index) => index + 1).map((page) => (
                  <button
                    key={page}
                    onClick={() => setCurrentPage(page)}
                    className={`min-w-[2.5rem] px-3 py-2 rounded-lg text-sm font-medium transition-all ${
                      currentPage === page
                        ? 'bg-[#57288F] text-white shadow-md'
                        : 'bg-white text-gray-600 shadow-sm border border-gray-100 hover:bg-gray-50 hover:shadow-md'
                    }`}
                  >
                    {page}
                  </button>
                ))}
              </div>

              <button
                onClick={() => setCurrentPage(currentPage + 1)}
                disabled={currentPage === totalPages}
                className={PAGE_BUTTON_STYLES}
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
