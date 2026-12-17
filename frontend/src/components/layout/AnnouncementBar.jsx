import Container from '../ui/Container'

export default function AnnouncementBar({
  message = 'Free delivery on orders over NPR 5,000 · Seasonal sale now on',
}) {
  return (
    <div className="bg-ink text-white">
      <Container className="flex min-h-9 items-center justify-center py-2 text-center">
        <p className="inline-flex items-center gap-2 text-[0.68rem] font-medium uppercase tracking-[0.24em] text-white/90">
          <span className="hidden h-1 w-1 rounded-full bg-bronze sm:inline-block" aria-hidden="true" />
          {message}
        </p>
      </Container>
    </div>
  )
}
