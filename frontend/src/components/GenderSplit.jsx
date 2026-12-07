import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts'
import ChartCard from './ChartCard'
import { formatNumber } from '../lib/format'

const COLORS = ['#6366f1', '#22d3ee', '#a855f7']

function GenderTooltip({ active, payload }) {
  if (!active || !payload?.length) return null
  const row = payload[0].payload

  return (
    <div className="rounded-xl border border-white/10 bg-slate-900/95 px-3 py-2 text-xs shadow-xl backdrop-blur">
      <p className="font-semibold text-slate-100">{row.name}</p>
      <p className="text-slate-300">{formatNumber(row.value)} customers</p>
    </div>
  )
}

export default function GenderSplit({ data = [], delay = 0 }) {
  const total = data.reduce((sum, item) => sum + item.value, 0)

  return (
    <ChartCard
      title="Gender Split"
      subtitle="Share of total customer base"
      delay={delay}
      className="lg:col-span-4"
    >
      <div className="relative h-56 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={data}
              dataKey="value"
              nameKey="name"
              innerRadius={62}
              outerRadius={92}
              paddingAngle={3}
              stroke="none"
            >
              {data.map((entry, index) => (
                <Cell key={entry.name} fill={COLORS[index % COLORS.length]} />
              ))}
            </Pie>
            <Tooltip content={<GenderTooltip />} />
          </PieChart>
        </ResponsiveContainer>

        <div className="pointer-events-none absolute inset-0 grid place-items-center">
          <div className="text-center">
            <p className="text-2xl font-bold text-white">{formatNumber(total)}</p>
            <p className="text-[11px] uppercase tracking-wider text-slate-400">Customers</p>
          </div>
        </div>
      </div>

      <ul className="mt-2 space-y-2">
        {data.map((item, index) => {
          const share = total ? (item.value / total) * 100 : 0
          return (
            <li key={item.name} className="flex items-center justify-between text-xs">
              <span className="flex items-center gap-2 text-slate-300">
                <span
                  className="h-2.5 w-2.5 rounded-full"
                  style={{ backgroundColor: COLORS[index % COLORS.length] }}
                />
                {item.name}
              </span>
              <span className="text-slate-400">
                <span className="mr-2 font-semibold text-slate-100">
                  {formatNumber(item.value)}
                </span>
                {share.toFixed(1)}%
              </span>
            </li>
          )
        })}
      </ul>
    </ChartCard>
  )
}
