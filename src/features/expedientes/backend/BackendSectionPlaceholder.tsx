import { Clock } from 'lucide-react'
import { Card } from '../../../shared/ui/Card'
import { EmptyState } from '../../../shared/ui/EmptyState'

export function BackendSectionPlaceholder() {
  return (
    <Card>
      <EmptyState
        icon={Clock}
        title="Sección aún no disponible"
        description="Esta sección se habilitará en una entrega posterior (S9-10)."
      />
    </Card>
  )
}
