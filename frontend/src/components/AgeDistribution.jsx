import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import ChartCard from './ChartCard'
import { formatCompactCurrency, formatNumber } from '../lib/format'

const COLORS = ['#22d3ee', '#6366f1', '#8b5cf6', '#a855f7', '#ec4899', '#f97316']

function AgeTooltip({ active, payload }) {
  if (!active || !payload?.length) return null
  const row = payload[0].payload

  return (
    <div className="rounded-xl border border-white/10 bg-slate-900/95 px-3 py-2 text-xs shadow-xl backdrop-blur">
      <p className="mb-1 font-semibold text-slate-100">Age {row.group}</p>
      <p className="text-slate-300">{formatNumber(row.customers)} customers</p>
      <p className="text-brand-300">{formatCompactCurrency(row.revenue)} revenue</p>
    </div>
  )
}

export default function AgeDistribution({ data = [], delay = 0 }) {
  return (
    <ChartCard
      title="Customer Age Groups"
      subtitle="Customer count by age bracket"
      delay={delay}
      className="lg:col-span-5"
    >
      <div className="h-72 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 20, right: 8, left: 0, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.14)" vertical={false} />
            <XAxis dataKey="group" tickLine={false} axisLine={false} dy={8} />
            <YAxis
              tickLine={false}
              axisLine={false}
              width={48}
              tickFormatter={(value) => `${Math.round(value / 1000)}k`}
            />
            <Tooltip content={<AgeTooltip />} cursor={{ fill: 'rgba(148,163,184,0.08)' }} />
            <Bar dataKey="customers" radius={[8, 8, 0, 0]} barSize={30}>
              <LabelList
                dataKey="customers"
                position="top"
                formatter={(value) => `${Math.round(value / 1000)}k`}
                className="fill-slate-400"
                fontSize={11}
              />
              {data.map((entry, index) => (
                <Cell key={entry.group} fill={COLORS[index % COLORS.length]} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </ChartCard>
  )
}
