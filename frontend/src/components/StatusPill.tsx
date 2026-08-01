import { STATUS_STYLES, type Status } from '../lib/status'

export function StatusPill({ status }: { status: Status }) {
  const style = STATUS_STYLES[status]
  return (
    <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-hairline bg-plane/60 px-2.5 py-1 text-xs font-medium">
      <span className={`size-1.5 rounded-full ${style.dot}`} aria-hidden />
      <span className={style.text}>{style.label}</span>
    </span>
  )
}
