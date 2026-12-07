/** Reusable glass card shell used by every panel on the dashboard. */
export default function ChartCard({
  title,
  subtitle,
  action,
  className = '',
  bodyClassName = '',
  delay = 0,
  children,
}) {
  return (
    <section
      className={`card animate-fade-up ${className}`}
      style={{ animationDelay: `${delay}ms` }}
    >
      <header className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="card-title">{title}</h2>
          {subtitle && <p className="card-subtitle mt-1">{subtitle}</p>}
        </div>
        {action}
      </header>
      <div className={bodyClassName}>{children}</div>
    </section>
  )
}
