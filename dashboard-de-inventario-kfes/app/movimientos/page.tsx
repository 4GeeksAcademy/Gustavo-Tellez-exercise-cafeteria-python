import { MovementsView } from '@/components/movements/movements-view'

export const metadata = { title: 'Movimientos · KFES' }

export default function MovimientosPage() {
  return (
    <div className="mx-auto max-w-7xl">
      <MovementsView />
    </div>
  )
}
