import { cn } from '../../lib/cn'

export default function SectionHeading({
  eyebrow,
  title,
  description,
  align = 'left',
  as: Heading = 'h2',
  className,
  children,
}) {
  const centered = align === 'center'

  return (
    <div
      className={cn(
        'flex flex-col gap-3',
        centered ? 'mx-auto items-center text-center' : 'items-start text-left',
        className,
      )}
    >
      {eyebrow ? (
        <span className="text-xs font-semibold uppercase tracking-[0.22em] text-bronze">
          {eyebrow}
        </span>
      ) : null}
      <Heading className="font-display text-3xl leading-tight tracking-tight text-ink sm:text-4xl">
        {title}
      </Heading>
      {description ? (
        <p className="max-w-2xl text-base leading-relaxed text-muted">{description}</p>
      ) : null}
      {children}
    </div>
  )
}
