import { useMemo } from 'react'
import { AlertCircle, DollarSign, TrendingUp } from 'lucide-react'
import { formatMoney } from '../lib/format'
import { computeKpis } from '../lib/metrics'
import { useClients } from '../state/ClientsContext'
import { KpiCard } from './KpiCard'

function KeyMetricsHeading({ className }: { className: string }) {
  return (
    <div className={`flex items-center ${className}`}>
      <div className="w-8 h-8 bg-[#F9F6F0] rounded-lg flex items-center justify-center mr-3">
        <TrendingUp className="w-4 h-4 text-[#57288F]" />
      </div>
      <h2 className="text-lg font-bold text-gray-900">Key Metrics</h2>
    </div>
  )
}

/**
 * The three KPIs. On desktop they sit in a fixed left sidebar. Below the `md` breakpoint the
 * sidebar is hidden and the same cards appear as a horizontally scrolling row above the page.
 */
export function Sidebar() {
  const { clients, transactions } = useClients()
  const kpis = useMemo(() => computeKpis(clients, transactions), [clients, transactions])

  const cards = [
    {
      title: 'Avg Customer LTV',
      value: formatMoney(kpis.averageLifetimeValue),
      subtitle: 'Average lifetime value per customer',
      icon: DollarSign,
    },
    {
      title: 'Enterprise Revenue',
      value: `${kpis.enterpriseRevenueShare}%`,
      subtitle: 'Share of total transaction volume',
      icon: TrendingUp,
    },
    {
      title: 'Churn Risk (High Value)',
      value: kpis.churnRiskCount,
      subtitle: 'Enterprise/SME > 60 days',
      icon: AlertCircle,
    },
  ]

  return (
    <>
      <aside className="hidden md:flex fixed left-0 top-0 h-screen w-[280px] lg:w-[300px] bg-[#F9F6F0] border-r border-gray-200 flex-col z-40">
        <div className="p-5 flex-1 overflow-y-auto">
          <KeyMetricsHeading className="mb-6" />
          <div className="flex flex-col gap-4">
            {cards.map((card) => (
              <KpiCard key={card.title} {...card} />
            ))}
          </div>
        </div>
      </aside>

      <div className="md:hidden p-4 pb-0">
        <KeyMetricsHeading className="mb-4" />
        <div className="flex gap-4 overflow-x-auto pb-4 snap-x">
          {cards.map((card) => (
            <div key={card.title} className="min-w-[260px] snap-start">
              <KpiCard {...card} />
            </div>
          ))}
        </div>
      </div>
    </>
  )
}
