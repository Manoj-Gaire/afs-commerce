import { Link } from 'react-router-dom'
import { ArrowRight, Compass } from 'lucide-react'
import Container from '../components/ui/Container'
import SectionHeading from '../components/ui/SectionHeading'
import EmptyState from '../components/ui/EmptyState'
import Button from '../components/ui/Button'

export default function PlaceholderPage({ title, description, icon = Compass }) {
  return (
    <div className="bg-canvas">
      <Container className="py-14 sm:py-20">
        <SectionHeading eyebrow="AFS Commerce" title={title} description={description} />
        <div className="mt-10">
          <EmptyState
            icon={icon}
            title="Nothing to show here"
            description="Try heading back to the home page or browsing the shop instead."
            action={
              <Button as={Link} to="/" variant="secondary">
                Back to home
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Button>
            }
          />
        </div>
      </Container>
    </div>
  )
}
