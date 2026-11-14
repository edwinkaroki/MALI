import { AlertCircle, Check, Clock3, Info } from "lucide-react"
import { formatRelativeTime, isStale } from "../data"

export function PageHeading({ eyebrow, title, description, action }) {
  return (
    <div className="page-heading">
      <div>
        {eyebrow && <p className="eyebrow">{eyebrow}</p>}
        <h1>{title}</h1>
        {description && <p className="page-description">{description}</p>}
      </div>
      {action && <div className="page-heading-action">{action}</div>}
    </div>
  )
}

export function StatCard({ label, value, detail, icon: Icon, tone = "green" }) {
  return (
    <article className={`stat-card stat-${tone}`}>
      <div className="stat-topline">
        <span>{label}</span>
        {Icon && <span className="stat-icon"><Icon size={18} aria-hidden="true" /></span>}
      </div>
      <strong>{value}</strong>
      {detail && <p>{detail}</p>}
    </article>
  )
}

const statusClass = (status) => status.toLowerCase().replaceAll(" ", "-")

export function StatusPill({ status }) {
  const Icon = status === "Confirmed" || status === "Collected" || status === "Verified" ? Check : status === "Requested" || status === "Open" ? Clock3 : status === "Unavailable" || status === "Unverified" ? AlertCircle : Info
  return <span className={`status-pill status-${statusClass(status)}`}><Icon size={13} aria-hidden="true" />{status}</span>
}

export function Freshness({ updatedAt }) {
  const stale = isStale(updatedAt)
  return (
    <span className={`freshness ${stale ? "freshness-stale" : ""}`}>
      <Clock3 size={13} aria-hidden="true" />
      {stale ? "Needs an update" : `Updated ${formatRelativeTime(updatedAt)}`}
    </span>
  )
}

export function EmptyState({ title, description, action }) {
  return (
    <div className="empty-state">
      <span className="empty-state-icon"><Info size={20} aria-hidden="true" /></span>
      <h3>{title}</h3>
      <p>{description}</p>
      {action}
    </div>
  )
}

export function Notice({ children, tone = "info" }) {
  const Icon = tone === "warning" ? AlertCircle : Info
  return <div className={`notice notice-${tone}`} role="note"><Icon size={17} aria-hidden="true" /><span>{children}</span></div>
}
