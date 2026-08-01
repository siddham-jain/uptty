import { useState } from 'react'

import type { Check } from '../api/types'
import { formatClockTime, formatMs } from '../lib/format'
import { STATUS_STYLES, describeCheck, statusOf } from '../lib/status'

const SLOTS = 30

/** oldest-first strip of the recent checks; state is carried by colour *and* bar height */
export function StatusStrip({ checks }: { checks: Check[] }) {
  const [hovered, setHovered] = useState<Check | null>(null)
  const visible = checks.slice(-SLOTS)
  const placeholders = SLOTS - visible.length

  return (
    <div className="relative">
      <div className="flex h-9 items-end gap-[2px]" role="img" aria-label="Recent check history">
        {Array.from({ length: placeholders }, (_, index) => (
          <div key={`empty-${index}`} className="h-[20%] flex-1 rounded-[2px] bg-white/5" />
        ))}
        {visible.map((check) => {
          const style = STATUS_STYLES[statusOf(check)]
          return (
            <div
              key={check.id}
              className="flex h-full flex-1 cursor-default items-end"
              onMouseEnter={() => setHovered(check)}
              onMouseLeave={() => setHovered(null)}
            >
              <div
                className={`w-full rounded-[2px] transition-opacity ${style.bar} ${style.barHeight} ${
                  hovered && hovered.id !== check.id ? 'opacity-45' : 'opacity-100'
                }`}
              />
            </div>
          )
        })}
      </div>

      {hovered && <StripTooltip check={hovered} index={visible.indexOf(hovered) + placeholders} />}
    </div>
  )
}

function StripTooltip({ check, index }: { check: Check; index: number }) {
  const style = STATUS_STYLES[statusOf(check)]
  const left = Math.min(88, Math.max(12, ((index + 0.5) / SLOTS) * 100))

  return (
    <div
      className="pointer-events-none absolute bottom-full z-10 mb-2 w-max -translate-x-1/2 rounded-lg border border-hairline bg-raised px-2.5 py-2 text-xs shadow-lg shadow-black/40"
      style={{ left: `${left}%` }}
    >
      <div className="flex items-center gap-1.5 font-medium">
        <span className={`size-1.5 rounded-full ${style.dot}`} aria-hidden />
        <span className={style.text}>{style.label}</span>
        <span className="text-ink-muted">· {describeCheck(check)}</span>
      </div>
      <div className="mt-0.5 text-ink-muted tabular-nums">
        {formatClockTime(check.checked_at)} · {formatMs(check.response_time_ms)}
      </div>
    </div>
  )
}
