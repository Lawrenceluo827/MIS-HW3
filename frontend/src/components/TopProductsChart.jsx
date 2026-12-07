import {
  Bar,
  BarChart,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import ChartCard from './ChartCard'
import { formatCompactCurrency, formatCurrency, formatNumber, formatPercent } from '../lib/format'

const BAR_COLORS = ['#6366f1', '#7c6cf5', '#8b5cf6', '#a855f7', '#c084fc']

function ProductTooltip({ active, payload }) {
  if (!active || !payload?.length) return null
  const product = payload[0].payload

  return (
    <div className="rounded-xl border border-white/10 bg-slate-900/95 px-3 py-2 text-xs shadow-xl backdrop-blur">
      <p className="mb-1 font-semibold text-slate-100">{product.name}</p>
      <p className="text-slate-400">
        {product.category} · {formatNumber(product.units)} units
      </p>
      <p className="mt-1 text-brand-300">
        Revenue <span className="font-semibold text-white">{formatCurrency(product.revenue)}</span>
      </p>
      <p className={product.growth >= 0 ? 'text-emerald-300' : 'text-rose-300'}>
        Growth {formatPercent(product.growth)}
      </p>
    </div>
  )
}

export default function TopProductsChart({ data = [], delay = 0 }) {
  const chartData = data.slice(0, 5).map((product) => ({
    ...product,
    shortName:
      product.name.length > 26 ? `${product.name.slice(0, 24)}…` : product.name,
  }))

  return (
    <ChartCard
      title="Top Products"
      subtitle="Best sellers ranked by revenue"
      delay={delay}
      className="lg:col-span-7"
    >
      <div className="h-72 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={chartData}
            layout="vertical"
            margin={{ top: 4, right: 24, left: 8, bottom: 4 }}
            barCategoryGap={14}
          >
            <XAxis
              type="number"
              tickLine={false}
              axisLine={false}
              tickFormatter={formatCompactCurrency}
            />
            <YAxis
              type="category"
              dataKey="shortName"
              tickLine={false}
              axisLine={false}
              width={168}
            />
            <Tooltip
              content={<ProductTooltip />}
              cursor={{ fill: 'rgba(148,163,184,0.08)' }}
            />
            <Bar dataKey="revenue" radius={[0, 8, 8, 0]} barSize={22}>
              {chartData.map((entry, index) => (
                <Cell key={entry.name} fill={BAR_COLORS[index % BAR_COLORS.length]} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>

      <ul className="mt-3 space-y-2">
        {data.slice(5, 8).map((product) => (
          <li
            key={product.name}
            className="flex items-center justify-between gap-3 text-xs text-slate-400"
          >
            <span className="truncate text-slate-300">{product.name}</span>
            <span className="flex shrink-0 items-center gap-3">
              <span className="text-slate-200">{formatCompactCurrency(product.revenue)}</span>
              <span
                className={`w-14 text-right ${
                  product.growth >= 0 ? 'text-emerald-300' : 'text-rose-300'
                }`}
              >
                {formatPercent(product.growth)}
              </span>
            </span>
          </li>
        ))}
      </ul>
    </ChartCard>
  )
}
