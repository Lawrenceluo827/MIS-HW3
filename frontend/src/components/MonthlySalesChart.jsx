import { useState } from 'react'
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import ChartCard from './ChartCard'
import { formatCompactCurrency, formatCurrency, formatNumber } from '../lib/format'

function SalesTooltip({ active, payload, label, metric }) {
  if (!active || !payload?.length) return null
  const row = payload[0].payload

  return (
    <div className="rounded-xl border border-white/10 bg-slate-900/95 px-3 py-2 text-xs shadow-xl backdrop-blur">
      <p className="mb-1 font-semibold text-slate-100">{label}</p>
      <p className="flex items-center gap-2 text-brand-300">
        <span className="h-2 w-2 rounded-full bg-brand-400" />
        This year
        <span className="font-semibold text-white">
          {metric === 'revenue' ? formatCurrency(row.revenue) : formatNumber(row.orders)}
        </span>
      </p>
      {metric === 'revenue' && (
        <>
          <p className="mt-0.5 flex items-center gap-2 text-cyan-300">
            <span className="h-2 w-2 rounded-full bg-cyan-400" />
            Last year
            <span className="font-semibold text-white">
              {formatCurrency(row.lastYear)}
            </span>
          </p>
          <p className="mt-1 text-slate-400">
            Avg. order {formatCurrency(row.avgOrderValue)}
          </p>
        </>
      )}
    </div>
  )
}

const METRICS = [
  { id: 'revenue', label: 'Revenue' },
  { id: 'orders', label: 'Orders' },
]

export default function MonthlySalesChart({ data = [], delay = 0 }) {
  const [metric, setMetric] = useState('revenue')
  const primaryKey = metric === 'revenue' ? 'revenue' : 'orders'
  const compact = metric === 'revenue' ? formatCompactCurrency : (v) => formatNumber(v)

  return (
    <ChartCard
      title="Monthly Sales"
      subtitle="Revenue trend across the year, compared with the previous year"
      delay={delay}
      className="lg:col-span-8"
      action={
        <div className="flex rounded-xl border border-white/10 bg-white/[0.04] p-0.5">
          {METRICS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setMetric(item.id)}
              className={`rounded-lg px-3 py-1 text-xs font-medium transition ${
                metric === item.id
                  ? 'bg-brand-500 text-white shadow-glow'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      }
    >
      <div className="h-72 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
            <defs>
              <linearGradient id="fillPrimary" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#6366f1" stopOpacity={0.55} />
                <stop offset="100%" stopColor="#6366f1" stopOpacity={0.02} />
              </linearGradient>
              <linearGradient id="fillLastYear" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#22d3ee" stopOpacity={0.22} />
                <stop offset="100%" stopColor="#22d3ee" stopOpacity={0.02} />
              </linearGradient>
            </defs>

            <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.14)" vertical={false} />
            <XAxis dataKey="month" tickLine={false} axisLine={false} dy={8} />
            <YAxis
              tickLine={false}
              axisLine={false}
              width={62}
              tickFormatter={compact}
            />
            <Tooltip
              content={<SalesTooltip metric={metric} />}
              cursor={{ stroke: 'rgba(148,163,184,0.3)', strokeWidth: 1 }}
            />

            {metric === 'revenue' && (
              <Area
                type="monotone"
                dataKey="lastYear"
                stroke="#22d3ee"
                strokeWidth={2}
                strokeDasharray="5 4"
                fill="url(#fillLastYear)"
              />
            )}
            <Area
              type="monotone"
              dataKey={primaryKey}
              stroke="#818cf8"
              strokeWidth={2.5}
              fill="url(#fillPrimary)"
              activeDot={{ r: 4, strokeWidth: 0 }}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>

      <div className="mt-2 flex items-center gap-4 text-xs text-slate-400">
        <span className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full bg-brand-400" />
          This year
        </span>
        {metric === 'revenue' && (
          <span className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full bg-cyan-400" />
            Last year
          </span>
        )}
      </div>
    </ChartCard>
  )
}
