import type { Monitor } from '../api/types'
import { EMPTY, formatMs, formatRelativeTime, formatUptime, hostOf } from '../lib/format'
import { describeCheck, statusOf } from '../lib/status'
import { StatusPill } from './StatusPill'
import { StatusStrip } from './StatusStrip'

interface Props {
  monitor: Monitor
  onOpen: () => void
  onCheckNow: () => void
  onDelete: () => void
  isChecking: boolean
}

export function MonitorCard({ monitor, onOpen, onCheckNow, onDelete, isChecking }: Props) {
  const latest = monitor.latest_check
  const status = statusOf(latest)

  return (
    <article
      role="button"
      tabIndex={0}
      onClick={onOpen}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault()
          onOpen()
        }
      }}
      className="animate-rise-in cursor-pointer rounded-xl border border-hairline bg-surface p-5 text-left transition-colors hover:border-white/20 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
    >
      <header className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="truncate font-medium">{monitor.name}</h2>
          <p className="truncate text-sm text-ink-muted">{hostOf(monitor.url)}</p>
        </div>
        <StatusPill status={status} />
      </header>

      <dl className="mt-5 grid grid-cols-3 gap-3">
        <Metric label="Response" value={formatMs(latest?.response_time_ms)} />
        <Metric label="Uptime 24h" value={formatUptime(monitor.uptime_24h)} />
        <Metric label="Avg 24h" value={formatMs(monitor.avg_response_time_ms)} />
      </dl>

      <div className="mt-5">
        <StatusStrip checks={monitor.recent_checks} />
        <p className="mt-2 truncate text-xs text-ink-muted">
          {latest
            ? `${describeCheck(latest)} · checked ${formatRelativeTime(latest.checked_at)}`
            : 'Waiting for the first check'}
        </p>
      </div>

      <footer className="mt-5 flex gap-2">
        <CardAction
          onClick={onCheckNow}
          disabled={isChecking}
          label={isChecking ? 'Checking…' : 'Check now'}
        />
        <CardAction onClick={onDelete} label="Remove" danger />
      </footer>
    </article>
  )
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs text-ink-muted">{label}</dt>
      <dd
        className={`mt-0.5 tabular-nums ${value === EMPTY ? 'text-ink-muted' : 'text-ink-secondary'}`}
      >
        {value}
      </dd>
    </div>
  )
}

function CardAction({
  onClick,
  label,
  disabled,
  danger,
}: {
  onClick: () => void
  label: string
  disabled?: boolean
  danger?: boolean
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={(event) => {
        event.stopPropagation()
        onClick()
      }}
      className={`rounded-md border border-hairline px-2.5 py-1 text-xs text-ink-muted transition-colors disabled:opacity-50 ${
        danger ? 'hover:border-down/40 hover:text-down' : 'hover:bg-raised hover:text-ink-secondary'
      }`}
    >
      {label}
    </button>
  )
}
