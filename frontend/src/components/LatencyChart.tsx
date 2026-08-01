import { useEffect, useRef, useState } from 'react'

import type { Check } from '../api/types'
import { formatClockTime, formatMs } from '../lib/format'
import { STATUS_STYLES, describeCheck, statusOf } from '../lib/status'

const HEIGHT = 190
const PADDING = { top: 14, right: 10, bottom: 22, left: 48 }

interface Props {
  /** oldest first */
  checks: Check[]
}

export function LatencyChart({ checks }: Props) {
  const [container, width] = useMeasuredWidth()
  const [hoverIndex, setHoverIndex] = useState<number | null>(null)

  const plotWidth = Math.max(0, width - PADDING.left - PADDING.right)
  const plotHeight = HEIGHT - PADDING.top - PADDING.bottom
  const maxMs = niceCeiling(Math.max(1, ...checks.map((c) => c.response_time_ms ?? 0)))

  const xAt = (index: number) =>
    PADDING.left + (checks.length < 2 ? plotWidth / 2 : (index / (checks.length - 1)) * plotWidth)
  const yAt = (ms: number) => PADDING.top + plotHeight - (ms / maxMs) * plotHeight

  const hovered = hoverIndex == null ? null : checks[hoverIndex]

  return (
    <div ref={container} className="relative">
      {checks.length < 2 ? (
        <p className="flex h-[190px] items-center justify-center text-sm text-ink-muted">
          Not enough checks yet to draw a trend.
        </p>
      ) : (
        width > 0 && (
          <svg
            width={width}
            height={HEIGHT}
            role="img"
            aria-label="Response time over recent checks"
            onMouseLeave={() => setHoverIndex(null)}
            onMouseMove={(event) => {
              const bounds = event.currentTarget.getBoundingClientRect()
              const ratio = (event.clientX - bounds.left - PADDING.left) / plotWidth
              const index = Math.round(ratio * (checks.length - 1))
              setHoverIndex(Math.min(checks.length - 1, Math.max(0, index)))
            }}
          >
            {[0, 0.5, 1].map((fraction) => {
              const y = PADDING.top + plotHeight * (1 - fraction)
              return (
                <g key={fraction}>
                  <line
                    x1={PADDING.left}
                    x2={width - PADDING.right}
                    y1={y}
                    y2={y}
                    stroke="var(--color-grid)"
                    strokeWidth={1}
                  />
                  <text
                    x={PADDING.left - 8}
                    y={y + 4}
                    textAnchor="end"
                    fontSize={11}
                    fill="var(--color-ink-muted)"
                    style={{ fontVariantNumeric: 'tabular-nums' }}
                  >
                    {Math.round(maxMs * fraction)}
                  </text>
                </g>
              )
            })}

            {checks.map((check, index) =>
              check.is_up ? null : (
                <line
                  key={check.id}
                  x1={xAt(index)}
                  x2={xAt(index)}
                  y1={PADDING.top}
                  y2={PADDING.top + plotHeight}
                  stroke="var(--color-down)"
                  strokeWidth={2}
                  opacity={0.3}
                />
              ),
            )}

            {segmentsOf(checks).map((segment, index) => (
              <g key={index}>
                <path
                  d={areaPath(segment, xAt, yAt, PADDING.top + plotHeight)}
                  fill="var(--color-accent)"
                  opacity={0.12}
                />
                <path
                  d={linePath(segment, xAt, yAt)}
                  fill="none"
                  stroke="var(--color-accent)"
                  strokeWidth={2}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </g>
            ))}

            <text x={PADDING.left} y={HEIGHT - 6} fontSize={11} fill="var(--color-ink-muted)">
              {formatClockTime(checks[0].checked_at)}
            </text>
            <text
              x={width - PADDING.right}
              y={HEIGHT - 6}
              textAnchor="end"
              fontSize={11}
              fill="var(--color-ink-muted)"
            >
              {formatClockTime(checks[checks.length - 1].checked_at)}
            </text>

            {hovered && hoverIndex != null && (
              <g pointerEvents="none">
                <line
                  x1={xAt(hoverIndex)}
                  x2={xAt(hoverIndex)}
                  y1={PADDING.top}
                  y2={PADDING.top + plotHeight}
                  stroke="var(--color-ink-muted)"
                  strokeWidth={1}
                />
                {hovered.response_time_ms != null && (
                  <circle
                    cx={xAt(hoverIndex)}
                    cy={yAt(hovered.response_time_ms)}
                    r={4}
                    fill="var(--color-accent)"
                    stroke="var(--color-surface)"
                    strokeWidth={2}
                  />
                )}
              </g>
            )}
          </svg>
        )
      )}

      {hovered && hoverIndex != null && (
        <ChartTooltip check={hovered} left={(xAt(hoverIndex) / Math.max(width, 1)) * 100} />
      )}
    </div>
  )
}

function ChartTooltip({ check, left }: { check: Check; left: number }) {
  const style = STATUS_STYLES[statusOf(check)]
  return (
    <div
      className="pointer-events-none absolute top-0 z-10 w-max -translate-x-1/2 rounded-lg border border-hairline bg-raised px-2.5 py-2 text-xs shadow-lg shadow-black/40"
      style={{ left: `${Math.min(85, Math.max(15, left))}%` }}
    >
      <div className="flex items-center gap-1.5 font-medium">
        <span className={`size-1.5 rounded-full ${style.dot}`} aria-hidden />
        <span className={style.text}>{style.label}</span>
        <span className="text-ink-muted">· {describeCheck(check)}</span>
      </div>
      <div className="mt-0.5 tabular-nums text-ink-muted">
        {formatClockTime(check.checked_at)} · {formatMs(check.response_time_ms)}
      </div>
    </div>
  )
}

interface Point {
  index: number
  ms: number
}

/** unreachable checks have no latency, so the line breaks rather than interpolating over them */
function segmentsOf(checks: Check[]): Point[][] {
  const segments: Point[][] = []
  let current: Point[] = []
  checks.forEach((check, index) => {
    if (check.response_time_ms == null) {
      if (current.length) segments.push(current)
      current = []
      return
    }
    current.push({ index, ms: check.response_time_ms })
  })
  if (current.length) segments.push(current)
  return segments
}

type Scale = (value: number) => number

function linePath(points: Point[], xAt: Scale, yAt: Scale): string {
  if (points.length === 1) {
    const { index, ms } = points[0]
    return `M ${xAt(index) - 3} ${yAt(ms)} L ${xAt(index) + 3} ${yAt(ms)}`
  }
  return points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${xAt(p.index)} ${yAt(p.ms)}`).join(' ')
}

function areaPath(points: Point[], xAt: Scale, yAt: Scale, baseline: number): string {
  if (points.length < 2) return ''
  const first = points[0]
  const last = points[points.length - 1]
  return `${linePath(points, xAt, yAt)} L ${xAt(last.index)} ${baseline} L ${xAt(first.index)} ${baseline} Z`
}

function niceCeiling(value: number): number {
  const magnitude = 10 ** Math.floor(Math.log10(value))
  return Math.ceil(value / magnitude) * magnitude
}

function useMeasuredWidth() {
  const ref = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(0)

  useEffect(() => {
    const element = ref.current
    if (!element) return
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width))
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  return [ref, width] as const
}
