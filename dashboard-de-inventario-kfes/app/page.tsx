'use client'

import { useInventory } from '@/lib/inventory/store'
import { filterByStore, summarize } from '@/lib/inventory/logic'
import { DemoNotice } from '@/components/shared'
import { QuickActions } from '@/components/dashboard/quick-actions'
import { KpiGrid } from '@/components/dashboard/kpi-grid'
import { StoreComparison } from '@/components/dashboard/store-comparison'
import { AlertSummary } from '@/components/dashboard/alert-summary'
import { RecentMovements } from '@/components/dashboard/recent-movements'

export default function ResumenPage() {
  const { state, store, source } = useInventory()
  const s = summarize(filterByStore(state.products, store))

  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-6">
      {source === 'demo' && <DemoNotice />}
      <QuickActions />
      <KpiGrid s={s} />
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-5">
        <div className="xl:col-span-3">
          <AlertSummary />
        </div>
        <div className="flex flex-col gap-6 xl:col-span-2">
          <StoreComparison />
          <RecentMovements />
        </div>
      </div>
    </div>
  )
}
