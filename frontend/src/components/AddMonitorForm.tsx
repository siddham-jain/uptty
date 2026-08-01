import { useState, type FormEvent } from 'react'

interface Props {
  onSubmit: (url: string, name: string) => Promise<unknown>
  isPending: boolean
  error: string | null
}

export function AddMonitorForm({ onSubmit, isPending, error }: Props) {
  const [url, setUrl] = useState('')
  const [name, setName] = useState('')

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    const trimmed = url.trim()
    if (!trimmed || isPending) return
    // the backend is the single source of truth on url validity; it just needs a scheme
    const withScheme = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`
    try {
      await onSubmit(withScheme, name.trim())
      setUrl('')
      setName('')
    } catch {
      /* surfaced through the error prop */
    }
  }

  return (
    <form onSubmit={handleSubmit} className="mt-8">
      <div className="flex flex-col gap-2 sm:flex-row">
        <input
          value={url}
          onChange={(event) => setUrl(event.target.value)}
          placeholder="https://example.com"
          aria-label="URL to monitor"
          className="flex-1 rounded-lg border border-hairline bg-surface px-3.5 py-2.5 text-sm placeholder:text-ink-muted focus:border-accent focus:outline-none"
        />
        <input
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder="Name (optional)"
          aria-label="Display name"
          className="rounded-lg border border-hairline bg-surface px-3.5 py-2.5 text-sm placeholder:text-ink-muted focus:border-accent focus:outline-none sm:w-52"
        />
        <button
          type="submit"
          disabled={isPending || !url.trim()}
          className="rounded-lg bg-accent px-4 py-2.5 text-sm font-medium text-white transition-opacity hover:opacity-90 disabled:opacity-40"
        >
          {isPending ? 'Adding…' : 'Add monitor'}
        </button>
      </div>
      {error && <p className="mt-2 text-sm text-down">{error}</p>}
    </form>
  )
}
