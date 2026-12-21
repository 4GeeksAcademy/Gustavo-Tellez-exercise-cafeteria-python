import { TransferPanel } from '@/components/transfers/transfer-panel'
import { MovementsView } from '@/components/movements/movements-view'

export const metadata = { title: 'Transferencias · KFES' }

export default function TransferenciasPage() {
  return (
    <div className="mx-auto grid max-w-7xl grid-cols-1 gap-6 xl:grid-cols-[28rem_1fr] xl:items-start">
      <TransferPanel />
      <div className="flex flex-col gap-3">
        <h2 className="text-sm font-semibold">Historial de transferencias</h2>
        <MovementsView onlyType="transferencia" />
      </div>
    </div>
  )
}
