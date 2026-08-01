export function EmptyState() {
  return (
    <div className="mt-8 rounded-xl border border-dashed border-hairline p-12 text-center">
      <p className="text-ink-secondary">Nothing is being monitored yet.</p>
      <p className="mt-1 text-sm text-ink-muted">
        Add a URL above — it gets checked immediately, then on every sweep.
      </p>
    </div>
  )
}

export function ErrorBanner({ message }: { message: string }) {
  return (
    <div className="mt-8 rounded-xl border border-down/40 bg-down/10 p-4 text-sm text-ink-secondary">
      <span className="font-medium text-down">Cannot reach the API</span> · {message}
    </div>
  )
}

export function LoadingState() {
  return <p className="mt-8 text-sm text-ink-muted">Loading monitors…</p>
}
