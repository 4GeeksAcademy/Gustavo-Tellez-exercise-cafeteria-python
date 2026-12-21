import { addDays, round, toDateKey } from './logic'
import type { InventoryState, Movement, MovementType, Product, StoreId, Unit } from './types'

interface CatalogItem {
  sku: string
  name: string
  unit: Unit
  min: number
  max: number
  cost: number
  expiry: Record<StoreId, number> | null
  stock: Record<StoreId, number>
}

const CATALOG: CatalogItem[] = [
  { sku: 'CAF-001', name: 'Café en grano arábica', unit: 'kg', min: 8, max: 25, cost: 18.5, expiry: { espana: 120, ramon: 135 }, stock: { espana: 6, ramon: 14 } },
  { sku: 'CAF-002', name: 'Café descafeinado', unit: 'kg', min: 3, max: 10, cost: 21, expiry: { espana: 90, ramon: 75 }, stock: { espana: 5, ramon: 2 } },
  { sku: 'LAC-001', name: 'Leche entera', unit: 'L', min: 24, max: 60, cost: 0.95, expiry: { espana: 6, ramon: 3 }, stock: { espana: 18, ramon: 30 } },
  { sku: 'LAC-002', name: 'Bebida de avena', unit: 'L', min: 10, max: 30, cost: 1.85, expiry: { espana: 40, ramon: 26 }, stock: { espana: 12, ramon: 6 } },
  { sku: 'LAC-003', name: 'Nata para montar', unit: 'L', min: 4, max: 12, cost: 3.2, expiry: { espana: 12, ramon: 20 }, stock: { espana: 4, ramon: 7 } },
  { sku: 'AZU-001', name: 'Azúcar en sobres', unit: 'paq', min: 5, max: 15, cost: 4.5, expiry: null, stock: { espana: 9, ramon: 3 } },
  { sku: 'AZU-002', name: 'Sirope de caramelo', unit: 'ud', min: 3, max: 8, cost: 7.9, expiry: { espana: 200, ramon: 210 }, stock: { espana: 11, ramon: 4 } },
  { sku: 'CHO-001', name: 'Cacao en polvo', unit: 'kg', min: 2, max: 8, cost: 9.8, expiry: { espana: 180, ramon: 160 }, stock: { espana: 3, ramon: 1 } },
  { sku: 'TEA-001', name: 'Té verde (caja 50)', unit: 'paq', min: 3, max: 10, cost: 6.4, expiry: { espana: 365, ramon: 340 }, stock: { espana: 0, ramon: 5 } },
  { sku: 'BOL-001', name: 'Croissant congelado', unit: 'ud', min: 40, max: 120, cost: 0.42, expiry: { espana: 28, ramon: 14 }, stock: { espana: 85, ramon: 150 } },
  { sku: 'BOL-002', name: 'Bizcocho de limón', unit: 'ud', min: 6, max: 20, cost: 2.1, expiry: { espana: 4, ramon: 9 }, stock: { espana: 8, ramon: 0 } },
  { sku: 'ENV-001', name: 'Vaso para llevar 12 oz', unit: 'paq', min: 10, max: 30, cost: 5.6, expiry: null, stock: { espana: 7, ramon: 18 } },
  { sku: 'ENV-002', name: 'Tapa vaso 12 oz', unit: 'paq', min: 10, max: 30, cost: 3.1, expiry: null, stock: { espana: 14, ramon: 12 } },
  { sku: 'LIM-001', name: 'Servilletas', unit: 'paq', min: 8, max: 24, cost: 2.3, expiry: null, stock: { espana: 20, ramon: 30 } },
]

type SeedMovement = [sku: string, store: StoreId, type: Exclude<MovementType, 'alta' | 'transferencia'>, qty: number, daysAgo: number, user: string, notes: string]

const HISTORY: SeedMovement[] = [
  ['CAF-001', 'espana', 'entrada', 10, 6, 'Lucía', 'Pedido semanal proveedor'],
  ['CAF-001', 'espana', 'salida', 7, 3, 'Lucía', ''],
  ['LAC-001', 'espana', 'entrada', 36, 4, 'Marcos', 'Reparto lácteos'],
  ['LAC-001', 'espana', 'salida', 30, 1, 'Marcos', ''],
  ['LAC-001', 'ramon', 'merma', 2, 2, 'Irene', 'Bricks dañados en el reparto'],
  ['BOL-001', 'ramon', 'entrada', 60, 5, 'Irene', ''],
  ['BOL-002', 'ramon', 'salida', 12, 1, 'Irene', ''],
  ['BOL-002', 'ramon', 'merma', 2, 1, 'Irene', 'Caducado'],
  ['TEA-001', 'espana', 'salida', 2, 2, 'Lucía', ''],
  ['ENV-001', 'ramon', 'entrada', 10, 3, 'Irene', ''],
]

const SEED_TRANSFERS: [sku: string, from: StoreId, to: StoreId, qty: number, daysAgo: number, user: string][] = [
  ['LIM-001', 'espana', 'ramon', 4, 2, 'Lucía'],
]

export function createDemoState(now = new Date()): InventoryState {
  const products: Product[] = CATALOG.flatMap((item) =>
    (['espana', 'ramon'] as StoreId[]).map((store) => ({
      id: `${item.sku}@${store}`,
      sku: item.sku,
      name: item.name,
      store,
      unit: item.unit,
      stockInicial: item.stock[store],
      entradas: 0,
      salidas: 0,
      mermas: 0,
      transferenciasEntrada: 0,
      transferenciasSalida: 0,
      min: item.min,
      max: item.max,
      cost: item.cost,
      expiry: item.expiry ? toDateKey(addDays(now, item.expiry[store])) : null,
    })),
  )
  const byId = new Map(products.map((p) => [p.id, p]))
  const movements: Movement[] = []
  const dateFor = (daysAgo: number, i: number) => {
    const d = addDays(now, -daysAgo)
    d.setHours(9 + (i % 8), (i * 17) % 60, 0, 0)
    return d.toISOString()
  }

  HISTORY.forEach(([sku, store, type, qty, daysAgo, user, notes], i) => {
    const p = byId.get(`${sku}@${store}`)!
    if (type === 'entrada') p.entradas += qty
    if (type === 'salida') p.salidas += qty
    if (type === 'merma') p.mermas += qty
    movements.push({ id: `seed-${i}`, date: dateFor(daysAgo, i), productId: p.id, sku, productName: p.name, store, type, quantity: qty, unit: p.unit, user, notes })
  })

  SEED_TRANSFERS.forEach(([sku, from, to, qty, daysAgo, user], i) => {
    const origin = byId.get(`${sku}@${from}`)!
    const dest = byId.get(`${sku}@${to}`)!
    origin.transferenciasSalida += qty
    dest.transferenciasEntrada += qty
    movements.push({ id: `seed-t-${i}`, date: dateFor(daysAgo, i + 3), productId: origin.id, sku, productName: origin.name, store: from, toStore: to, type: 'transferencia', quantity: qty, unit: origin.unit, user, notes: 'Reparto entre sedes' })
  })

  // Back-calculate the initial stock so the current stock matches the catalog after replaying history.
  for (const p of products) {
    const target = CATALOG.find((c) => c.sku === p.sku)!.stock[p.store]
    p.stockInicial = round(target - p.entradas + p.salidas + p.mermas - p.transferenciasEntrada + p.transferenciasSalida)
  }

  movements.sort((a, b) => b.date.localeCompare(a.date))
  return { products, movements, updatedAt: now.toISOString() }
}
