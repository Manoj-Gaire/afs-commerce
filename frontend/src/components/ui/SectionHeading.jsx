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
        'flex flex-col gap-3.5',
        centered ? 'mx-auto items-center text-center' : 'items-start text-left',
        className,
      )}
    >
      {eyebrow ? (
        <span className={cn('eyebrow', centered && 'eyebrow-center')}>{eyebrow}</span>
      ) : null}
      <Heading
        className={cn(
          'font-display font-medium leading-[1.08] tracking-[-0.02em] text-ink',
          'text-3xl sm:text-4xl lg:text-[2.65rem]',
        )}
      >
        {title}
      </Heading>
      {description ? (
        <p
          className={cn(
            'max-w-2xl text-[0.95rem] leading-relaxed text-muted',
            centered && 'mx-auto',
          )}
        >
          {description}
        </p>
      ) : null}
      {children}
    </div>
  )
}
