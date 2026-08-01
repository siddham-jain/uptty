import { useEffect } from 'react'

import type { Monitor } from '../api/types'
import { useChecks } from '../hooks/useMonitors'
import { formatClockTime, formatMs, formatUptime } from '../lib/format'
import { STATUS_STYLES, describeCheck, statusOf } from '../lib/status'
import { LatencyChart } from './LatencyChart'
import { StatusPill } from './StatusPill'

const HISTORY_LIMIT = 50

export function MonitorDrawer({ monitor, onClose }: { monitor: Monitor; onClose: () => void }) {
  const { data: checks = [], isLoading } = useChecks(monitor.id, HISTORY_LIMIT)

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => event.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onClose])

  return (
    <div className="fixed inset-0 z-20 flex justify-end">
      <div className="absolute inset-0 bg-black/60" onClick={onClose} aria-hidden />

      <aside
        role="dialog"
        aria-modal="true"
        aria-label={`${monitor.name} details`}
        className="animate-slide-in relative flex w-full max-w-xl flex-col border-l border-hairline bg-surface"
      >
        <header className="flex items-start justify-between gap-4 border-b border-hairline p-6">
          <div className="min-w-0">
            <div className="flex items-center gap-3">
              <h2 className="truncate text-lg font-medium">{monitor.name}</h2>
              <StatusPill status={statusOf(monitor.latest_check)} />
            </div>
            <a
              href={monitor.url}
              target="_blank"
              rel="noreferrer"
              onClick={(event) => event.stopPropagation()}
              className="mt-1 block truncate text-sm text-ink-muted hover:text-accent"
            >
              {monitor.url}
            </a>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close details"
            className="rounded-md border border-hairline px-2.5 py-1 text-sm text-ink-secondary transition-colors hover:bg-raised"
          >
            Close
          </button>
        </header>

        <div className="flex-1 overflow-y-auto p-6">
          <dl className="grid grid-cols-3 gap-4">
            <Stat label="Uptime 24h" value={formatUptime(monitor.uptime_24h)} />
            <Stat label="Avg response 24h" value={formatMs(monitor.avg_response_time_ms)} />
            <Stat label="Latest response" value={formatMs(monitor.latest_check?.response_time_ms)} />
          </dl>

          <section className="mt-8">
            <h3 className="text-sm font-medium text-ink-secondary">
              Response time · last {HISTORY_LIMIT} checks
            </h3>
            <div className="mt-3">
              <LatencyChart checks={[...checks].reverse()} />
            </div>
          </section>

          <section className="mt-8">
            <h3 className="text-sm font-medium text-ink-secondary">Recent checks</h3>
            {isLoading ? (
              <p className="mt-3 text-sm text-ink-muted">Loading…</p>
            ) : (
              <table className="mt-3 w-full text-sm">
                <thead>
                  <tr className="border-b border-hairline text-left text-xs text-ink-muted">
                    <th className="pb-2 font-normal">Time</th>
                    <th className="pb-2 font-normal">Status</th>
                    <th className="pb-2 font-normal">Result</th>
                    <th className="pb-2 text-right font-normal">Response</th>
                  </tr>
                </thead>
                <tbody>
                  {checks.map((check) => {
                    const style = STATUS_STYLES[statusOf(check)]
                    return (
                      <tr key={check.id} className="border-b border-hairline/50">
                        <td className="py-2 tabular-nums text-ink-muted">
                          {formatClockTime(check.checked_at)}
                        </td>
                        <td className={`py-2 ${style.text}`}>{style.label}</td>
                        <td className="max-w-52 truncate py-2 text-ink-secondary">
                          {describeCheck(check)}
                        </td>
                        <td className="py-2 text-right tabular-nums text-ink-secondary">
                          {formatMs(check.response_time_ms)}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            )}
          </section>
        </div>
      </aside>
    </div>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-hairline bg-plane/40 p-3">
      <dt className="text-xs text-ink-muted">{label}</dt>
      <dd className="mt-1 text-lg tabular-nums">{value}</dd>
    </div>
  )
}
