import { Link } from 'react-router-dom'
import { ArrowLeft, Compass } from 'lucide-react'
import Button from '../components/ui/Button'

export default function AuthInfoPage({
  eyebrow = 'Account',
  title,
  description,
  icon: Icon = Compass,
}) {
  return (
    <div className="rounded-2xl border border-line bg-paper p-6 shadow-sm sm:p-8">
      <span className="flex h-12 w-12 items-center justify-center rounded-full bg-canvas text-bronze">
        <Icon className="h-6 w-6" aria-hidden="true" />
      </span>
      <p className="mt-5 text-xs font-semibold uppercase tracking-[0.22em] text-bronze">
        {eyebrow}
      </p>
      <h1 className="mt-2 font-display text-3xl tracking-tight text-ink">{title}</h1>
      <p className="mt-3 text-sm leading-relaxed text-muted">{description}</p>
      <Button as={Link} to="/login" variant="secondary" fullWidth className="mt-6">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Back to sign in
      </Button>
    </div>
  )
}
