import { useEffect, useState } from 'react'
import client, { formatInr } from '../api/client'
import { BottomNav } from '../components/BottomNav'
import { FraudScoreMeter } from '../components/FraudScoreMeter'
import { StatusBadge } from '../components/ui/StatusBadge'
import { Card } from '../components/ui/Card'

type ClaimRow = {
  id: number
  status: string
  fraud_score: number
  approved_amount: string
  payout_ref?: string
}

export default function ClaimsPage() {
  const [rows, setRows] = useState<ClaimRow[]>([])

  useEffect(() => {
    client.get('/api/claims/').then((r) => {
      const d = r.data.results ?? r.data
      setRows(Array.isArray(d) ? d : [])
    })
  }, [])

  const approved = rows.filter((c) => c.status === 'APPROVED').length
  const rejected = rows.filter((c) => c.status === 'REJECTED').length

  return (
    <div className="worker-layout pb-24 pt-4 space-y-4">
      <h1 className="text-h2 font-display">Claims</h1>
      <p className="text-body-sm text-[var(--color-text-secondary)]">
        {rows.length} total · {approved} approved · {rejected} rejected
      </p>
      {rows.map((c) => (
        <Card key={c.id}>
          <div className="flex justify-between items-start">
            <div>
              <p className="font-mono text-xs text-[var(--color-text-muted)]">#{c.id}</p>
              <StatusBadge status={c.status as 'APPROVED' | 'REJECTED' | 'PENDING' | 'MANUAL_REVIEW'} />
            </div>
            <FraudScoreMeter score={Math.round(c.fraud_score || 0)} />
          </div>
          <p className="text-mono text-[var(--color-accent)] mt-2">{formatInr(parseFloat(c.approved_amount || '0'))}</p>
          {c.payout_ref ? <p className="text-mono text-xs mt-1">{c.payout_ref}</p> : null}
        </Card>
      ))}
      <BottomNav />
    </div>
  )
}
