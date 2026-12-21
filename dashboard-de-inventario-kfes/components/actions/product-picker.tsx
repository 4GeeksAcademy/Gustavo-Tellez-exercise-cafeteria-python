'use client'

import { useId, useState } from 'react'
import { Search } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'
import { currentStock } from '@/lib/inventory/logic'
import type { Product } from '@/lib/inventory/types'
import { formatNumber } from '@/lib/format'

export function ProductPicker({
  products,
  value,
  onChange,
  label = 'Producto',
}: {
  products: Product[]
  value: string | null
  onChange: (id: string) => void
  label?: string
}) {
  const id = useId()
  const [query, setQuery] = useState('')
  const q = query.trim().toLowerCase()
  const results = products
    .filter((p) => !q || p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q))
    .sort((a, b) => a.name.localeCompare(b.name, 'es'))

  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
        <Input id={id} value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Buscar por nombre o SKU" className="h-9 pl-8" autoComplete="off" />
      </div>
      <div role="listbox" aria-label="Resultados de producto" className="flex max-h-44 flex-col overflow-y-auto rounded-md border">
        {results.length === 0 && <p className="px-3 py-4 text-center text-xs text-muted-foreground">Sin resultados</p>}
        {results.map((p) => {
          const selected = p.id === value
          return (
            <button
              type="button"
              role="option"
              aria-selected={selected}
              key={p.id}
              onClick={() => onChange(p.id)}
              className={cn(
                'flex items-center justify-between gap-3 border-b px-3 py-2 text-left text-sm last:border-b-0 hover:bg-muted',
                selected && 'bg-accent text-accent-foreground hover:bg-accent',
              )}
            >
              <span className="flex min-w-0 flex-col">
                <span className="truncate font-medium">{p.name}</span>
                <span className="font-mono text-xs text-muted-foreground">{p.sku}</span>
              </span>
              <span className="shrink-0 font-mono text-xs">
                {formatNumber(currentStock(p))} {p.unit}
              </span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
