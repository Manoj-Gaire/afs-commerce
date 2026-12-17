import { useId, useState } from 'react'
import { Search, X } from 'lucide-react'
import { cn } from '../../lib/cn'

export default function SearchBar({
  defaultValue = '',
  onSubmit,
  onClear,
  placeholder = 'Search products',
  autoFocus = false,
  className,
}) {
  const [value, setValue] = useState(defaultValue)
  const inputId = useId()

  const handleSubmit = (event) => {
    event.preventDefault()
    const query = value.trim()
    if (!query) return
    onSubmit?.(query)
  }

  const handleClear = () => {
    setValue('')
    onClear?.()
  }

  return (
    <form role="search" onSubmit={handleSubmit} className={cn('relative w-full', className)}>
      <label htmlFor={inputId} className="sr-only">
        Search products
      </label>
      <Search
        className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
        aria-hidden="true"
      />
      <input
        id={inputId}
        type="search"
        value={value}
        onChange={(event) => setValue(event.target.value)}
        placeholder={placeholder}
        autoFocus={autoFocus}
        className="h-11 w-full rounded-full border border-line bg-paper pl-10 pr-10 text-sm text-ink placeholder:text-muted/80 transition-colors hover:border-line-strong focus:border-bronze focus:outline-none focus:ring-2 focus:ring-bronze/25"
      />
      {value ? (
        <button
          type="button"
          onClick={handleClear}
          aria-label="Clear search"
          className="absolute right-2 top-1/2 inline-flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full text-muted transition-colors hover:bg-ink/5 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bronze/60"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      ) : null}
    </form>
  )
}
