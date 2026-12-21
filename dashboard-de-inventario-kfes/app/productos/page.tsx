import { CatalogView } from '@/components/products/catalog-view'

export const metadata = { title: 'Productos · KFES' }

export default function ProductosPage() {
  return (
    <div className="mx-auto max-w-7xl">
      <CatalogView />
    </div>
  )
}
