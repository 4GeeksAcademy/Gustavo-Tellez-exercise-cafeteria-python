import { AlertsView } from '@/components/alerts/alerts-view'

export const metadata = { title: 'Alertas · KFES' }

export default function AlertasPage() {
  return (
    <div className="mx-auto max-w-7xl">
      <AlertsView />
    </div>
  )
}
