import type { Check } from '../api/types'

export type Status = 'up' | 'slow' | 'down' | 'pending'

/** anything slower than this is still up, but flagged as degraded */
export const SLOW_THRESHOLD_MS = 1000

export function statusOf(check: Check | null | undefined): Status {
  if (!check) return 'pending'
  if (!check.is_up) return 'down'
  return (check.response_time_ms ?? 0) >= SLOW_THRESHOLD_MS ? 'slow' : 'up'
}

interface StatusStyle {
  label: string
  /** colour never carries the meaning alone — every use of these pairs with this label */
  dot: string
  text: string
  bar: string
  /** second encoding channel for the status strip, so the bars differ by shape too */
  barHeight: string
}

export const STATUS_STYLES: Record<Status, StatusStyle> = {
  up: { label: 'Up', dot: 'bg-up', text: 'text-up', bar: 'bg-up', barHeight: 'h-full' },
  slow: {
    label: 'Degraded',
    dot: 'bg-slow',
    text: 'text-slow',
    bar: 'bg-slow',
    barHeight: 'h-[70%]',
  },
  down: { label: 'Down', dot: 'bg-down', text: 'text-down', bar: 'bg-down', barHeight: 'h-[42%]' },
  pending: {
    label: 'Pending',
    dot: 'bg-pending',
    text: 'text-ink-muted',
    bar: 'bg-pending',
    barHeight: 'h-[20%]',
  },
}

export function describeCheck(check: Check): string {
  if (check.error) return check.error
  return check.status_code ? `HTTP ${check.status_code}` : 'No response'
}
