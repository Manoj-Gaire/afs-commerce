import {
  createContext,
  useCallback,
  useMemo,
  useRef,
  useState,
  useContext,
} from 'react'
import { X, CheckCircle2, AlertCircle } from 'lucide-react'
import { cn } from '../../lib/cn'

const ToastContext = createContext(null)

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([])
  const nextIdRef = useRef(1)

  const toast = useCallback(
    ({ type = 'success', title, message, duration = 4000 } = {}) => {
      const id = nextIdRef.current++
      setToasts((prev) => [...prev, { id, type, title, message }])
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id))
      }, duration)
      return id
    },
    [],
  )

  const dismiss = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id))
  }, [])

  const value = useMemo(() => ({ toasts, toast, dismiss }), [toasts, toast, dismiss])

  const IconByType = (type) => {
    switch (type) {
      case 'success':
        return <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" aria-hidden="true" />
      case 'error':
        return <AlertCircle className="h-5 w-5 shrink-0 text-red-600" aria-hidden="true" />
      default:
        return <CheckCircle2 className="h-5 w-5 shrink-0 text-bronze" aria-hidden="true" />
    }
  }

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        className="pointer-events-none fixed bottom-5 right-5 z-[90] flex w-[calc(100vw-2.5rem)] max-w-sm flex-col gap-2.5 sm:top-5 sm:bottom-auto"
        aria-live="polite"
      >
        {toasts.map((t) => (
          <div
            key={t.id}
            role="status"
            className={cn(
              'animate-fade-up pointer-events-auto flex w-full items-start gap-3 rounded-2xl border bg-paper/95 p-4 text-sm shadow-card backdrop-blur',
              t.type === 'success'
                ? 'border-emerald-200/80'
                : t.type === 'error'
                  ? 'border-red-200/80'
                  : 'border-bronze/30',
            )}
          >
            <span
              className={cn(
                'flex h-9 w-9 shrink-0 items-center justify-center rounded-xl',
                t.type === 'success'
                  ? 'bg-emerald-50'
                  : t.type === 'error'
                    ? 'bg-red-50'
                    : 'bg-bronze-soft',
              )}
            >
              {IconByType(t.type)}
            </span>
            <div className="min-w-0 flex-1 pt-0.5">
              {t.title ? <p className="font-semibold text-ink">{t.title}</p> : null}
              {t.message ? (
                <p className="mt-0.5 leading-relaxed text-muted">{t.message}</p>
              ) : null}
            </div>
            <button
              type="button"
              onClick={() => dismiss(t.id)}
              className="ml-1 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-muted transition-colors hover:bg-ink/5 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bronze/60"
              aria-label="Dismiss notification"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  )
}

export function useToast() {
  const context = useContext(ToastContext)
  if (!context) {
    throw new Error('useToast must be used within a ToastProvider')
  }
  return context
}
