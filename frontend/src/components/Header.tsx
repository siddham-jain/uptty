import type { Monitor } from '../api/types'
import { formatRelativeTime } from '../lib/format'
import { statusOf } from '../lib/status'

interface Props {
  monitors: Monitor[]
  checkIntervalSeconds: number | undefined
  updatedAt: number
}

export function Header({ monitors, checkIntervalSeconds, updatedAt }: Props) {
  const down = monitors.filter((monitor) => statusOf(monitor.latest_check) === 'down').length
  const up = monitors.length - down

  return (
    <header className="flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-2xl font-medium tracking-tight">Uptime Monitor</h1>
        <p className="mt-1 flex items-center gap-2 text-sm text-ink-muted">
          <span className="animate-pulse-dot size-1.5 rounded-full bg-up" aria-hidden />
          {checkIntervalSeconds ? `Checking every ${checkIntervalSeconds}s` : 'Connecting…'}
          {updatedAt > 0 && <span>· updated {formatRelativeTime(updatedAt)}</span>}
        </p>
      </div>

      {monitors.length > 0 && (
        <dl className="flex gap-6 text-sm">
          <Count label="Monitors" value={monitors.length} />
          <Count label="Up" value={up} tone="text-up" />
          <Count label="Down" value={down} tone={down > 0 ? 'text-down' : undefined} />
        </dl>
      )}
    </header>
  )
}

function Count({ label, value, tone }: { label: string; value: number; tone?: string }) {
  return (
    <div className="text-right">
      <dt className="text-xs text-ink-muted">{label}</dt>
      <dd className={`mt-0.5 text-lg tabular-nums ${tone ?? 'text-ink'}`}>{value}</dd>
    </div>
  )
}
