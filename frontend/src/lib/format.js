/** Compact currency, e.g. 1250000 -> "$1.25M". */
export function formatCompactCurrency(value) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    notation: 'compact',
    maximumFractionDigits: 1,
  }).format(value ?? 0)
}

/** Full currency, e.g. 189 -> "$189.00". */
export function formatCurrency(value) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(value ?? 0)
}

/** Thousands separator, e.g. 18640 -> "18,640". */
export function formatNumber(value) {
  return new Intl.NumberFormat('en-US').format(value ?? 0)
}

/** Signed percentage, e.g. 12.4 -> "+12.4%". */
export function formatPercent(value, digits = 1) {
  const sign = (value ?? 0) > 0 ? '+' : ''
  return `${sign}${(value ?? 0).toFixed(digits)}%`
}
