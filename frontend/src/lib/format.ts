export const EMPTY = '—'

export function formatMs(ms: number | null | undefined): string {
  if (ms == null) return EMPTY
  return ms >= 1000 ? `${(ms / 1000).toFixed(2)} s` : `${ms} ms`
}

export function formatUptime(percent: number | null | undefined): string {
  if (percent == null) return EMPTY
  return `${Number.isInteger(percent) ? percent : percent.toFixed(2)}%`
}

export function formatClockTime(iso: string): string {
  return new Date(iso).toLocaleTimeString([], { hour12: false })
}

export function formatRelativeTime(iso: string | number): string {
  const seconds = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 1000))
  if (seconds < 5) return 'just now'
  if (seconds < 60) return `${seconds}s ago`
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`
  return `${Math.floor(seconds / 86400)}d ago`
}

export function hostOf(url: string): string {
  try {
    return new URL(url).host
  } catch {
    return url
  }
}
