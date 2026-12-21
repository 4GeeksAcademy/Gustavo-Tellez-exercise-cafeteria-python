'use client'

import { ArrowLeftRight, Minus, Plus } from 'lucide-react'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { Button } from '@/components/ui/button'
import { useInventory } from '@/lib/inventory/store'
import { currentStock, daysUntil, excess, recommendedOrder, stockStatus, stockValue, storeName } from '@/lib/inventory/logic'
import { formatDateKey, formatDateTime, formatEuro, formatNumber } from '@/lib/format'
import { StatusBadge } from './shared'
import { MovementIcon, MOVEMENT_LABELS } from './movement-icon'

export function ProductSheet() {
  const { state, selectedProductId, openProduct, openAction } = useInventory()
  const product = state.products.find((p) => p.id === selectedProductId)

  function act(kind: 'entrada' | 'salida' | 'transferencia') {
    if (!product) return
    openProduct(null)
    openAction({ kind, productId: product.id })
  }

  return (
    <Sheet open={!!product} onOpenChange={(open) => !open && openProduct(null)}>
      <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-md">
        {product && (
          <>
            <SheetHeader className="border-b pb-4">
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs text-muted-foreground">{product.sku}</span>
                <StatusBadge status={stockStatus(product)} />
              </div>
              <SheetTitle className="text-lg">{product.name}</SheetTitle>
              <SheetDescription>{storeName(product.store)}</SheetDescription>
            </SheetHeader>
            <div className="flex flex-col gap-6 px-4 pb-6">
              <StockGauge stock={currentStock(product)} min={product.min} max={product.max} unit={product.unit} />

              <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
                <Detail label="Stock mínimo" value={`${formatNumber(product.min)} ${product.unit}`} />
                <Detail label="Stock máximo" value={`${formatNumber(product.max)} ${product.unit}`} />
                <Detail label="Coste unitario" value={formatEuro(product.cost)} />
                <Detail label="Valor total" value={formatEuro(stockValue(product))} />
                <Detail
                  label="Caducidad"
                  value={product.expiry ? `${formatDateKey(product.expiry)} (${daysUntil(product.expiry)} días)` : 'Sin caducidad'}
                />
                {stockStatus(product) === 'PEDIR' && <Detail label="Pedido recomendado" value={`${formatNumber(recommendedOrder(product))} ${product.unit}`} highlight />}
                {stockStatus(product) === 'EXCESO' && <Detail label="Exceso sobre máximo" value={`${formatNumber(excess(product))} ${product.unit}`} highlight />}
              </dl>

              <div className="grid grid-cols-2 gap-x-4 gap-y-2 rounded-lg bg-muted px-4 py-3 text-xs">
                <span className="text-muted-foreground">Stock inicial</span>
                <span className="text-right font-mono">{formatNumber(product.stockInicial)}</span>
                <span className="text-muted-foreground">Entradas acumuladas</span>
                <span className="text-right font-mono">+{formatNumber(product.entradas)}</span>
                <span className="text-muted-foreground">Salidas</span>
                <span className="text-right font-mono">−{formatNumber(product.salidas)}</span>
                <span className="text-muted-foreground">Mermas</span>
                <span className="text-right font-mono">−{formatNumber(product.mermas)}</span>
                <span className="text-muted-foreground">Transferencias (neto)</span>
                <span className="text-right font-mono">{formatNumber(product.transferenciasEntrada - product.transferenciasSalida)}</span>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <Button size="lg" onClick={() => act('entrada')}>
                  <Plus className="size-4" aria-hidden="true" /> Entrada
                </Button>
                <Button size="lg" variant="outline" onClick={() => act('salida')}>
                  <Minus className="size-4" aria-hidden="true" /> Salida
                </Button>
                <Button size="lg" variant="outline" onClick={() => act('transferencia')}>
                  <ArrowLeftRight className="size-4" aria-hidden="true" /> Transferir
                </Button>
              </div>

              <div className="flex flex-col gap-2">
                <h3 className="text-sm font-semibold">Últimos movimientos</h3>
                <ul className="flex flex-col divide-y rounded-lg border">
                  {state.movements
                    .filter((m) => m.sku === product.sku && (m.store === product.store || m.toStore === product.store))
                    .slice(0, 6)
                    .map((m) => (
                      <li key={m.id} className="flex items-center gap-3 px-3 py-2 text-sm">
                        <MovementIcon type={m.type} />
                        <span className="flex flex-1 flex-col">
                          <span>{MOVEMENT_LABELS[m.type]}</span>
                          <span className="text-xs text-muted-foreground">
                            {formatDateTime(m.date)} · {m.user}
                          </span>
                        </span>
                        <span className="font-mono text-xs">
                          {formatNumber(m.quantity)} {m.unit}
                        </span>
                      </li>
                    ))}
                  <li className="hidden px-3 py-4 text-center text-xs text-muted-foreground only:block">Sin movimientos registrados</li>
                </ul>
              </div>
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  )
}

function Detail({ label, value, highlight }: { label: string; value: string; highlight?: boolean }) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className={highlight ? 'font-semibold text-terracotta' : 'font-medium'}>{value}</dd>
    </div>
  )
}

export function StockGauge({ stock, min, max, unit }: { stock: number; min: number; max: number; unit: string }) {
  const scale = Math.max(max * 1.25, stock, 1)
  const pct = (v: number) => `${Math.min(100, (v / scale) * 100)}%`
  const color = stock <= min ? 'bg-destructive' : stock > max ? 'bg-warning' : 'bg-success'
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between">
        <span className="text-xs text-muted-foreground">Stock actual</span>
        <span className="font-mono text-2xl font-semibold">
          {formatNumber(stock)} <span className="text-sm font-normal text-muted-foreground">{unit}</span>
        </span>
      </div>
      <div className="relative h-2.5 rounded-full bg-muted" role="img" aria-label={`Stock ${stock} de un rango ${min} a ${max} ${unit}`}>
        <div className={`absolute inset-y-0 left-0 rounded-full ${color}`} style={{ width: pct(stock) }} />
        <div className="absolute -inset-y-1 w-px bg-foreground/40" style={{ left: pct(min) }} />
        <div className="absolute -inset-y-1 w-px bg-foreground/40" style={{ left: pct(max) }} />
      </div>
      <div className="relative h-4 text-[11px] text-muted-foreground">
        <span className="absolute -translate-x-1/2" style={{ left: pct(min) }}>
          mín {formatNumber(min)}
        </span>
        <span className="absolute -translate-x-1/2" style={{ left: pct(max) }}>
          máx {formatNumber(max)}
        </span>
      </div>
    </div>
  )
}
