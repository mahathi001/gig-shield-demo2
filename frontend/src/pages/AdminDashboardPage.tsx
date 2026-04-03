import { useEffect, useState } from 'react'
import axios from 'axios'
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import client, { formatInr } from '../api/client'
import { TriggerSimulator } from '../components/TriggerSimulator'
import { Card } from '../components/ui/Card'
import { Button } from '../components/ui/Button'
import { KPICard } from '../components/ui/KPICard'
import { AdminBottomNav } from '../components/AdminBottomNav'
type Dash = {
  premiums_collected: string
  claims_paid: string
  loss_ratio: number
  solvency_margin_latest: number | null
  actuarial_recent: { week_start: string; loss_ratio: number }[]
  active_workers_with_policy: number
  active_policies: number
  fraud_flagged: number
  triggers_fired_7d: number
  awaiting_review: number
  claims_queue: {
    id: number
    worker: { id: number; name: string; city: string; zone: string; platform: string }
    trigger: { type: string | null; city: string; zone: string }
    fraud_score: number
    fraud_flags: string[]
    claimed_amount: string
    created_at: string
  }[]
  risk_leaderboard: { worker_id: number; name: string; city: string; platform: string; claims: number; score: number }[]
  recent_triggers: {
    id: number
    trigger_type: string
    city: string
    zone: string
    severity: number
    triggered_at: string
    affected_workers_count: number
    total_payout_triggered: string
  }[]
  weekly_premium_vs_payouts: { week_start: string; premiums: string; payouts: string }[]
  claim_outcomes: { APPROVED: number; REJECTED: number }
  fraud_heatmap_by_zone: { zone: string; claims: number; flagged: number; heat_score: number; category: string }[]
  actuarial_health: {
    loss_ratio: number
    expense_ratio: number | null
    profit_margin: number | null
    combined_ratio: number
    over_target: boolean | null
  }
}

export default function AdminDashboardPage() {
  const [dash, setDash] = useState<Dash | null>(null)
  const [err, setErr] = useState('')

  const load = () => {
    client
      .get('/api/admin/dashboard/')
      .then((r) => {
        setDash(r.data)
        setErr('')
      })
      .catch((e) => {
        if (axios.isAxiosError(e)) {
          const st = e.response?.status
          if (st === 403) setErr('Admin only — sign in as admin / admin123.')
          else if (!e.response) setErr('Could not reach the server.')
          else {
            const d = e.response.data as { detail?: string }
            setErr(typeof d?.detail === 'string' ? d.detail : `Request failed (${st ?? 'error'}).`)
          }
        } else setErr('Request failed.')
      })
  }

  useEffect(() => {
    load()
  }, [])

  const chartData =
    dash?.actuarial_recent?.map((x) => ({
      week: x.week_start.slice(5),
      ratio: Math.round(x.loss_ratio * 1000) / 10,
    })) ?? []

  async function reviewClaim(id: number, action: 'approve' | 'reject') {
    await client.patch(`/api/admin/claims/${id}/review/`, { action })
    load()
  }

  const weeklyChartData =
    dash?.weekly_premium_vs_payouts?.map((x) => ({
      week: x.week_start.slice(5),
      premiums: Number(x.premiums || 0),
      payouts: Number(x.payouts || 0),
    })) ?? []

  return (
    <div className="min-h-screen bg-[var(--color-bg-base)] text-[var(--color-text-primary)] p-6 space-y-6 pb-24">
      <header className="flex justify-between items-center">
        <div>
          <h1 className="text-h1 font-display">Admin Dashboard</h1>
          <p className="text-body-sm text-[var(--color-text-secondary)]">Platform overview · DEVTrails 2026</p>
        </div>
        <Button variant="ghost" onClick={load}>
          Refresh
        </Button>
      </header>
      {err ? <p className="text-amber-400 text-sm">{err}</p> : null}
      {dash ? (
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <KPICard label="Premiums (week)" value={formatInr(parseFloat(dash.premiums_collected))} />
          <KPICard label="Claims paid" value={formatInr(parseFloat(dash.claims_paid))} />
          <KPICard
            label="Loss ratio"
            value={`${Math.round(dash.loss_ratio * 1000) / 10}%`}
            delta={dash.loss_ratio * 100 - 62.5}
          />
          <KPICard label="Solvency ×" value={dash.solvency_margin_latest ?? '—'} />
          <KPICard label="Active workers" value={dash.active_workers_with_policy ?? '—'} />
          <KPICard label="Active policies" value={dash.active_policies ?? '—'} />
          <KPICard label="Fraud flagged" value={dash.fraud_flagged ?? '—'} />
          <KPICard label="Triggers (7d)" value={dash.triggers_fired_7d ?? '—'} />
        </div>
      ) : null}

      <Card>
        <h2 className="text-h3 font-display mb-4">Loss ratio vs target</h2>
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData}>
              <CartesianGrid stroke="#1e2d40" />
              <XAxis dataKey="week" stroke="#64748b" />
              <YAxis stroke="#64748b" domain={[0, 100]} />
              <Tooltip contentStyle={{ background: '#111827', border: '1px solid #1e2d40' }} />
              <ReferenceLine y={65} stroke="#00d4aa" strokeDasharray="4 4" label="Target" />
              <Area type="monotone" dataKey="ratio" stroke="#00d4aa" fill="rgba(0,212,170,0.15)" />
              <Line type="monotone" dataKey="ratio" stroke="#00d4aa" dot={false} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </Card>

      <Card>
        <h2 className="text-h3 font-display mb-4">Weekly Premiums vs Payouts</h2>
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={weeklyChartData}>
              <CartesianGrid stroke="#1e2d40" />
              <XAxis dataKey="week" stroke="#64748b" />
              <YAxis stroke="#64748b" />
              <Tooltip contentStyle={{ background: '#111827', border: '1px solid #1e2d40' }} />
              <Area type="monotone" dataKey="premiums" name="Premiums" stroke="#22c55e" fill="rgba(34,197,94,0.15)" />
              <Area type="monotone" dataKey="payouts" name="Payouts" stroke="#f97316" fill="rgba(249,115,22,0.15)" />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </Card>

      <div className="grid lg:grid-cols-2 gap-6">
        <Card>
          <h2 className="text-h3 font-display mb-4">Claim Outcomes</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={[{ status: 'APPROVED', value: dash?.claim_outcomes?.APPROVED ?? 0 }, { status: 'REJECTED', value: dash?.claim_outcomes?.REJECTED ?? 0 }]}>
                <CartesianGrid stroke="#1e2d40" />
                <XAxis dataKey="status" stroke="#64748b" />
                <YAxis stroke="#64748b" />
                <Tooltip contentStyle={{ background: '#111827', border: '1px solid #1e2d40' }} />
                <Bar dataKey="value" fill="#4ade80" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card>
          <h2 className="text-h3 font-display mb-4">Fraud Heatmap by Zone</h2>
          <div className="space-y-2">
            {dash?.fraud_heatmap_by_zone?.length ? (
              dash.fraud_heatmap_by_zone.map((r) => {
                const badge =
                  r.category === 'SAFE'
                    ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                    : r.category === 'WATCH'
                      ? 'bg-amber-500/15 text-amber-400 border border-amber-500/30'
                      : r.category === 'ALERT'
                        ? 'bg-orange-500/15 text-orange-400 border border-orange-500/30'
                        : 'bg-red-500/15 text-red-400 border border-red-500/30'
                return (
                  <div key={r.zone} className="flex items-center justify-between gap-4 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg-elevated)] p-3">
                    <div className="min-w-0">
                      <p className="font-display font-semibold truncate">{r.zone}</p>
                      <p className="text-body-sm text-[var(--color-text-secondary)]">
                        {r.claims} claims · {r.flagged} flagged
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className={`px-3 py-1 rounded-full text-xs font-semibold ${badge}`}>{r.heat_score}</span>
                    </div>
                  </div>
                )
              })
            ) : (
              <p className="text-body-sm text-[var(--color-text-muted)]">No heatmap data.</p>
            )}
          </div>
        </Card>
      </div>

      {dash?.actuarial_health ? (
        <Card>
          <h2 className="text-h3 font-display mb-4">Actuarial Health</h2>
          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-4">
            <KPICard
              label="Over Target"
              value={dash.actuarial_health.over_target ? 'Yes' : 'No'}
              delta={0}
            />
            <KPICard
              label="Loss Ratio"
              value={`${Math.round(dash.actuarial_health.loss_ratio * 1000) / 10}%`}
              delta={dash.loss_ratio * 100 - 62.5}
            />
            <KPICard
              label="Expense Ratio"
              value={dash.actuarial_health.expense_ratio == null ? '—' : `${Math.round(dash.actuarial_health.expense_ratio * 1000) / 10}%`}
            />
            <KPICard
              label="Profit Margin"
              value={
                dash.actuarial_health.profit_margin == null ? '—' : `${Math.round((dash.actuarial_health.profit_margin || 0) * 1000) / 10}%`
              }
            />
          </div>
        </Card>
      ) : null}

      <TriggerSimulator onFired={load} />

      {dash ? (
        <div className="grid lg:grid-cols-2 gap-6">
          <Card>
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-h3 font-display">Claims Queue</h2>
              <span className="text-body-sm text-amber-400">{dash.awaiting_review} awaiting review</span>
            </div>
            <div className="space-y-3">
              {dash.claims_queue?.length ? (
                dash.claims_queue.map((c) => (
                  <div key={c.id} className="rounded-xl border border-[var(--color-border)] bg-[var(--color-bg-elevated)] p-4">
                    <div className="flex justify-between gap-4">
                      <div className="min-w-0">
                        <p className="font-display font-semibold truncate">{c.worker.name}</p>
                        <p className="text-body-sm text-[var(--color-text-secondary)]">
                          {c.worker.city} • {c.worker.zone} • {String(c.trigger?.type || '')}
                        </p>
                        <p className="text-body-sm text-[var(--color-text-muted)] mt-1">
                          {formatInr(parseFloat(c.claimed_amount || '0'))} • Flags:{' '}
                          {c.fraud_flags?.length ? c.fraud_flags.join(', ') : '—'}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-mono text-[var(--color-accent)]">{Math.round(c.fraud_score || 0)}</p>
                        <p className="text-body-sm text-[var(--color-text-secondary)]">Risk</p>
                      </div>
                    </div>
                    <div className="flex gap-2 mt-3">
                      <Button variant="primary" onClick={() => reviewClaim(Number(c.id), 'approve')}>
                        Approve
                      </Button>
                      <Button variant="danger" onClick={() => reviewClaim(Number(c.id), 'reject')}>
                        Reject
                      </Button>
                    </div>
                  </div>
                ))
              ) : (
                <p className="text-body-sm text-[var(--color-text-muted)]">No claims awaiting review.</p>
              )}
            </div>
          </Card>

          <Card>
            <h2 className="text-h3 font-display mb-3">Risk Leaderboard</h2>
            <div className="space-y-3">
              {dash.risk_leaderboard?.length ? (
                dash.risk_leaderboard.slice(0, 8).map((w, idx) => (
                  <div key={w.worker_id} className="flex items-center justify-between gap-4">
                    <div className="min-w-0">
                      <p className="text-body-sm font-semibold truncate">
                        {idx + 1}. {w.name}
                      </p>
                      <p className="text-body-sm text-[var(--color-text-secondary)]">
                        {w.city} · {w.platform} · {w.claims} claims
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-mono text-[var(--color-accent)]">{Math.round(w.score || 0)}</p>
                      <p className="text-body-sm text-[var(--color-text-secondary)]">Risk</p>
                    </div>
                  </div>
                ))
              ) : (
                <p className="text-body-sm text-[var(--color-text-muted)]">No recent claims.</p>
              )}
            </div>
          </Card>
        </div>
      ) : null}

      {dash ? (
        <Card>
          <h2 className="text-h3 font-display mb-3">Recent Triggers</h2>
          <div className="grid md:grid-cols-2 gap-3">
            {dash.recent_triggers?.slice(0, 10).map((t) => (
              <div key={t.id} className="rounded-xl border border-[var(--color-border)] bg-[var(--color-bg-elevated)] p-4">
                <div className="flex justify-between">
                  <p className="font-mono text-xs text-[var(--color-text-muted)]">{t.trigger_type}</p>
                  <p className="text-body-sm text-[var(--color-text-secondary)]">Sev: {t.severity}/5</p>
                </div>
                <p className="text-body-sm mt-1">
                  {t.city} — {t.zone}
                </p>
                <p className="text-body-sm text-[var(--color-text-secondary)] mt-1">
                  Workers: {t.affected_workers_count} · {formatInr(parseFloat(t.total_payout_triggered || '0'))}
                </p>
              </div>
            ))}
          </div>
        </Card>
      ) : null}

      <AdminBottomNav />
    </div>
  )
}
