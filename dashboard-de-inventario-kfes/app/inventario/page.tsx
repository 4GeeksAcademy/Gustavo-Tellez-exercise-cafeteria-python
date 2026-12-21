import { InventoryTable } from '@/components/inventory/inventory-table'

export const metadata = { title: 'Inventario · KFES' }

export default function InventarioPage() {
  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-6">
      <InventoryTable />
    </div>
  )
}
