import ChartCard from './ChartCard'
import { formatCompactCurrency, formatNumber } from '../lib/format'

const BAR_GRADIENTS = [
  'from-brand-500 to-cyan-400',
  'from-violet-500 to-brand-400',
  'from-fuchsia-500 to-violet-400',
  'from-amber-400 to-orange-400',
  'from-emerald-400 to-teal-400',
]

export default function RegionBreakdown({ data = [], delay = 0 }) {
  const total = data.reduce((sum, row) => sum + row.customers, 0)

  return (
    <ChartCard
      title="Customers by Region"
      subtitle="Where your buyers are located"
      delay={delay}
      className="lg:col-span-12"
    >
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        {data.map((row, index) => {
          const share = total ? (row.customers / total) * 100 : 0
          return (
            <div
              key={row.region}
              className="rounded-xl border border-white/[0.08] bg-white/[0.03] p-4"
            >
              <p className="truncate text-xs font-medium text-slate-300" title={row.region}>
                {row.region}
              </p>
              <p className="mt-1 text-xl font-bold text-white">
                {formatNumber(row.customers)}
              </p>
              <p className="text-[11px] text-slate-400">
                {formatCompactCurrency(row.revenue)} revenue
              </p>

              <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                <div
                  className={`h-full rounded-full bg-gradient-to-r ${BAR_GRADIENTS[index % BAR_GRADIENTS.length]}`}
                  style={{ width: `${share}%` }}
                />
              </div>
              <p className="mt-1.5 text-[11px] text-slate-400">{share.toFixed(1)}% of base</p>
            </div>
          )
        })}
      </div>
    </ChartCard>
  )
}
