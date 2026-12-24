import { cn } from '../../lib/cn'

export default function EmptyState({ icon: Icon, title, description, action, className }) {
  return (
    <div
      className={cn(
        'relative flex flex-col items-center justify-center overflow-hidden rounded-3xl border border-dashed border-line-strong bg-paper/70 px-6 py-16 text-center',
        className,
      )}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 left-1/2 h-48 w-48 -translate-x-1/2 rounded-full bg-bronze/10 blur-3xl"
      />
      {Icon ? (
        <span className="relative mb-5 flex h-16 w-16 items-center justify-center rounded-2xl border border-bronze/20 bg-bronze-soft/70 text-bronze-dark shadow-[inset_0_1px_0_rgba(255,255,255,0.6)]">
          <Icon className="h-7 w-7" aria-hidden="true" />
        </span>
      ) : null}
      <h3 className="relative font-display text-2xl tracking-tight text-ink">{title}</h3>
      {description ? (
        <p className="relative mt-2.5 max-w-md text-sm leading-relaxed text-muted">{description}</p>
      ) : null}
      {action ? <div className="relative mt-7">{action}</div> : null}
    </div>
  )
}
