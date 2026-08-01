export interface Check {
  id: string
  is_up: boolean
  status_code: number | null
  response_time_ms: number | null
  error: string | null
  checked_at: string
}

export interface Monitor {
  id: string
  name: string
  url: string
  created_at: string
  latest_check: Check | null
  /** oldest first, so the status strip reads left to right */
  recent_checks: Check[]
  uptime_24h: number | null
  avg_response_time_ms: number | null
}

export interface Health {
  status: string
  check_interval_seconds: number
}
