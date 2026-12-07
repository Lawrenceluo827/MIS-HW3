import ChartCard from './ChartCard'
import { formatCurrency } from '../lib/format'

const CHANNEL_LABELS = {
  web: 'Web',
  'mobile app': 'Mobile',
  'retail store': 'Retail',
  partner: 'Partner',
}

/**
 * Latest rows of the `orders` table. This panel is the visible proof that the
 * stack really is frontend -> API -> PostgreSQL, not a static mock-up.
 */
export default function OrdersFeed({ orders, loading, delay = 0 }) {
  return (
    <ChartCard
      title="Latest orders"
      subtitle="Live rows from the PostgreSQL orders table"
      delay={delay}
      className="lg:col-span-12"
      bodyClassName="overflow-x-auto"
      action={
        <span className="rounded-full border border-emerald-400/20 bg-emerald-400/10 px-2.5 py-1 text-[11px] font-semibold text-emerald-300">
          database
        </span>
      }
    >
      {loading && !orders && (
        <div className="space-y-2">
          {Array.from({ length: 4 }).map((_, index) => (
            <div key={index} className="h-9 animate-pulse rounded-lg bg-white/[0.04]" />
          ))}
        </div>
      )}

      {orders && (
        <table className="w-full min-w-[640px] border-collapse text-left text-xs">
          <thead>
            <tr className="text-[11px] uppercase tracking-wider text-slate-400">
              <th className="pb-2 pr-4 font-medium">Order</th>
              <th className="pb-2 pr-4 font-medium">Product</th>
              <th className="pb-2 pr-4 font-medium">Region</th>
              <th className="pb-2 pr-4 font-medium">Channel</th>
              <th className="pb-2 pr-4 font-medium">Date</th>
              <th className="pb-2 text-right font-medium">Amount</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/[0.06]">
            {orders.map((order) => (
              <tr key={order.id} className="transition-colors hover:bg-white/[0.03]">
                <td className="py-2.5 pr-4 font-mono text-[11px] text-slate-400">
                  #{String(order.id).padStart(5, '0')}
                </td>
                <td className="py-2.5 pr-4">
                  <p className="font-medium text-slate-100">{order.product}</p>
                  <p className="text-[11px] text-slate-500">
                    {order.category} · ×{order.quantity}
                  </p>
                </td>
                <td className="py-2.5 pr-4 text-slate-300">{order.region}</td>
                <td className="py-2.5 pr-4">
                  <span className="rounded-md bg-white/[0.06] px-2 py-0.5 text-[11px] text-slate-300">
                    {CHANNEL_LABELS[order.channel] ?? order.channel}
                  </span>
                </td>
                <td className="py-2.5 pr-4 text-slate-400">{order.orderedOn}</td>
                <td className="py-2.5 text-right font-semibold text-slate-100">
                  {formatCurrency(order.amount)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </ChartCard>
  )
}
