'use client'

import { useState } from 'react'
import { TransferForm } from '../actions/transfer-form'
import { Panel } from '../shared'

export function TransferPanel() {
  const [formKey, setFormKey] = useState(0)
  return (
    <Panel title="Nueva transferencia" description="Traslada mercancía entre las dos sedes. No cuenta como venta ni merma.">
      <div className="px-5 py-5">
        <TransferForm key={formKey} onDone={() => setFormKey((k) => k + 1)} />
      </div>
    </Panel>
  )
}
