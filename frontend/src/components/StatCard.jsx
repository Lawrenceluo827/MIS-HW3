import { TrendIcon } from './icons'
import { formatPercent } from '../lib/format'

/**
 * Headline KPI tile: label, big value and a year-over-year delta chip.
 */
export default function StatCard({
  label,
  value,
  delta = 0,
  hint,
  icon: Icon,
  accent = 'from-brand-500/25 to-brand-500/0',
  delay = 0,
}) {
  const positive = delta >= 0

  return (
    <div
      className="card animate-fade-up overflow-hidden"
      style={{ animationDelay: `${delay}ms` }}
    >
      <div
        className={`pointer-events-none absolute -right-10 -top-14 h-36 w-36 rounded-full bg-gradient-to-br ${accent} blur-2xl`}
      />

      <div className="relative flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
            {label}
          </p>
          <p className="mt-2 text-3xl font-bold tracking-tight text-white">{value}</p>
        </div>

        {Icon && (
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-white/10 bg-white/[0.06] text-brand-300">
            <Icon className="h-5 w-5" />
          </span>
        )}
      </div>

      <div className="relative mt-3 flex items-center gap-2">
        <span
          className={`chip ${
            positive
              ? 'bg-emerald-400/10 text-emerald-300'
              : 'bg-rose-400/10 text-rose-300'
          }`}
        >
          <TrendIcon up={positive} className="h-3.5 w-3.5" />
          {formatPercent(delta)}
        </span>
        <span className="text-xs text-slate-400">{hint ?? 'vs. last year'}</span>
      </div>
    </div>
  )
}
