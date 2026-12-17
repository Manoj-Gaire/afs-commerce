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

  const value = useMemo(() => ({ toasts, toast, dismiss }), [
    toasts,
    toast,
    dismiss,
  ])

  const IconByType = (type) => {
    switch (type) {
      case 'success':
        return <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
      case 'error':
        return <AlertCircle className="h-5 w-5 shrink-0 text-red-600" />
      default:
        return <CheckCircle2 className="h-5 w-5 shrink-0 text-bronze" />
    }
  }

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="fixed top-5 right-5 z-50 flex flex-col gap-2 pointer-events-none">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={cn(
              'pointer-events-auto flex w-full max-w-xs items-start gap-3 rounded-xl border p-4 text-sm shadow-lg',
              t.type === 'success'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                : t.type === 'error'
                ? 'border-red-200 bg-red-50 text-red-800'
                : 'border-bronze-soft bg-bronze-soft text-ink',
            )}
          >
            <div className="mt-0.5 shrink-0">{IconByType(t.type)}</div>
            <div className="flex-1">
              {t.title ? <p className="font-semibold">{t.title}</p> : null}
              {t.message ? (
                <p className="mt-0.5 leading-relaxed">{t.message}</p>
              ) : null}
            </div>
            <button
              type="button"
              onClick={() => dismiss(t.id)}
              className="ml-2 shrink-0 opacity-60 hover:opacity-100 transition-colors"
              aria-label="Dismiss"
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