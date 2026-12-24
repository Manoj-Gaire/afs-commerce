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
    <div className="animate-fade-up rounded-3xl border border-line bg-paper p-6 shadow-card sm:p-9">
      <span className="flex h-12 w-12 items-center justify-center rounded-2xl border border-bronze/20 bg-bronze-soft/70 text-bronze-dark">
        <Icon className="h-6 w-6" aria-hidden="true" />
      </span>
      <span className="eyebrow mt-5">{eyebrow}</span>
      <h1 className="mt-3 font-display text-[2.1rem] leading-[1.08] tracking-[-0.02em] text-ink">
        {title}
      </h1>
      <p className="mt-2.5 text-sm leading-relaxed text-muted">{description}</p>
      <Button as={Link} to="/login" variant="secondary" fullWidth className="mt-6">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Back to sign in
      </Button>
    </div>
  )
}
