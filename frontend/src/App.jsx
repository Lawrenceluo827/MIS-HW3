import { useCallback, useEffect, useState } from 'react'
import { fetchDashboard, fetchRecentOrders } from './lib/api'
import { formatCompactCurrency, formatCurrency, formatNumber } from './lib/format'
import ChartCard from './components/ChartCard'
import OrdersFeed from './components/OrdersFeed'
import StatCard from './components/StatCard'
import MonthlySalesChart from './components/MonthlySalesChart'
import TopProductsChart from './components/TopProductsChart'
import AgeDistribution from './components/AgeDistribution'
import GenderSplit from './components/GenderSplit'
import RegionBreakdown from './components/RegionBreakdown'
import { BasketIcon, OrdersIcon, RefreshIcon, RevenueIcon, UsersIcon } from './components/icons'

function Skeleton() {
  return (
    <div className="grid animate-pulse gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {Array.from({ length: 4 }).map((_, index) => (
        <div key={index} className="card h-32">
          <div className="h-3 w-24 rounded bg-white/10" />
          <div className="mt-4 h-8 w-32 rounded bg-white/10" />
          <div className="mt-4 h-5 w-20 rounded-full bg-white/10" />
        </div>
      ))}
    </div>
  )
}

function ErrorState({ message, onRetry }) {
  return (
    <div className="card flex flex-col items-start gap-3 border-rose-400/20 bg-rose-500/[0.06]">
      <h2 className="text-sm font-semibold text-rose-200">Could not reach the API</h2>
      <p className="text-xs text-slate-300">{message}</p>
      <p className="text-xs text-slate-400">
        Make sure the API and database containers are running:{' '}
        <code className="rounded bg-black/40 px-1.5 py-0.5 text-[11px] text-brand-300">
          docker compose up -d db backend
        </code>
      </p>
      <button
        type="button"
        onClick={onRetry}
        className="mt-1 inline-flex items-center gap-2 rounded-lg bg-brand-500 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-brand-600"
      >
        <RefreshIcon className="h-4 w-4" />
        Retry
      </button>
    </div>
  )
}

export default function App() {
  const [data, setData] = useState(null)
  const [orders, setOrders] = useState(null)
  const [error, setError] = useState(null)
  const [loading, setLoading] = useState(true)

  const load = useCallback(async (signal) => {
    setLoading(true)
    setError(null)
    try {
      const [payload, recent] = await Promise.all([
        fetchDashboard(signal),
        fetchRecentOrders(signal, 6).catch(() => []),
      ])
      setData(payload)
      setOrders(recent)
    } catch (err) {
      if (err.name !== 'AbortError') setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    load(controller.signal)
    return () => controller.abort()
  }, [load])

  const summary = data?.summary
  const updatedAt = data?.generatedAt
    ? new Date(data.generatedAt).toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      })
    : null

  return (
    <div className="mx-auto max-w-[1400px] px-4 py-8 sm:px-6 lg:px-8">
      <header className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-gradient-to-br from-brand-500 to-cyan-400 text-sm font-bold text-white shadow-glow">
              SD
            </span>
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
                Sales Analytics Dashboard
              </h1>
              <p className="text-sm text-slate-400">
                Monthly sales · Top products · Customer demographics
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {updatedAt && (
            <span className="hidden text-xs text-slate-400 sm:block">
              Updated {updatedAt}
            </span>
          )}
          <button
            type="button"
            onClick={() => load()}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.05] px-3.5 py-2 text-xs font-semibold text-slate-200 transition hover:bg-white/[0.1] disabled:opacity-50"
          >
            <RefreshIcon className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </header>

      {error && (
        <div className="mb-6">
          <ErrorState message={error} onRetry={() => load()} />
        </div>
      )}

      {loading && !data && <Skeleton />}

      {data && (
        <div className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label="Total Revenue"
              value={formatCompactCurrency(summary.totalRevenue)}
              delta={summary.revenueGrowth}
              icon={RevenueIcon}
              accent="from-brand-500/30 to-brand-500/0"
              delay={0}
            />
            <StatCard
              label="Total Orders"
              value={formatNumber(summary.totalOrders)}
              delta={summary.ordersGrowth}
              icon={OrdersIcon}
              accent="from-cyan-400/30 to-cyan-400/0"
              delay={60}
            />
            <StatCard
              label="Avg. Order Value"
              value={formatCurrency(summary.avgOrderValue)}
              delta={summary.avgOrderGrowth}
              icon={BasketIcon}
              accent="from-violet-500/30 to-violet-500/0"
              delay={120}
            />
            <StatCard
              label="Active Customers"
              value={formatNumber(summary.activeCustomers)}
              delta={summary.customersGrowth}
              icon={UsersIcon}
              accent="from-emerald-400/30 to-emerald-400/0"
              delay={180}
            />
          </div>

          <div className="grid gap-5 lg:grid-cols-12">
            <MonthlySalesChart data={data.monthlySales} delay={60} />
            <GenderSplit data={data.demographics.gender} delay={120} />
            <TopProductsChart data={data.topProducts} delay={60} />
            <AgeDistribution data={data.demographics.age} delay={120} />
            <RegionBreakdown data={data.demographics.region} delay={60} />
          </div>

          <OrdersFeed orders={orders} loading={loading} delay={100} />

          <ChartCard
            title="Highlights"
            subtitle="What the numbers are telling you this period"
            delay={80}
            className="lg:col-span-12"
          >
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="rounded-xl border border-white/[0.08] bg-white/[0.03] p-4">
                <p className="text-xs uppercase tracking-wider text-slate-400">
                  Best seller
                </p>
                <p className="mt-1 text-sm font-semibold text-white">
                  {summary.topProduct}
                </p>
              </div>
              <div className="rounded-xl border border-white/[0.08] bg-white/[0.03] p-4">
                <p className="text-xs uppercase tracking-wider text-slate-400">
                  Peak month
                </p>
                <p className="mt-1 text-sm font-semibold text-white">
                  {data.monthlySales.reduce(
                    (best, row) => (row.revenue > best.revenue ? row : best),
                    data.monthlySales[0],
                  ).month}{' '}
                  ·{' '}
                  {formatCompactCurrency(
                    data.monthlySales.reduce(
                      (best, row) => (row.revenue > best.revenue ? row : best),
                      data.monthlySales[0],
                    ).revenue,
                  )}
                </p>
              </div>
              <div className="rounded-xl border border-white/[0.08] bg-white/[0.03] p-4">
                <p className="text-xs uppercase tracking-wider text-slate-400">
                  Core segment
                </p>
                <p className="mt-1 text-sm font-semibold text-white">
                  Age{' '}
                  {data.demographics.age.reduce(
                    (best, row) => (row.customers > best.customers ? row : best),
                    data.demographics.age[0],
                  ).group}{' '}
                  · {data.demographics.region[0].region}
                </p>
              </div>
            </div>
          </ChartCard>
        </div>
      )}
    </div>
  )
}
