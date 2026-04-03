import { useEffect, useState } from 'react'
import axios from 'axios'
import confetti from 'canvas-confetti'
import { motion } from 'framer-motion'
import client from '../api/client'
import { BottomNav } from '../components/BottomNav'
import { ExclusionsPanel } from '../components/ExclusionsPanel'
import { PremiumBreakdown } from '../components/PremiumBreakdown'
import { Button } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { useAuth } from '../context/AuthContext'

const tierSpring = { type: 'spring' as const, stiffness: 420, damping: 32, mass: 0.85 }

const TIERS = [
  { id: 'basic', label: 'Basic', weekly: 25, cover: 300, claims: 2 },
  { id: 'standard', label: 'Standard', weekly: 35, cover: 500, claims: 3, popular: true },
  { id: 'premium', label: 'Premium', weekly: 50, cover: 800, claims: 5 },
]

export default function PurchasePage() {
  const { user, refreshProfile } = useAuth()
  const [step, setStep] = useState(0)
  const [tier, setTier] = useState('standard')
  const [breakdown, setBreakdown] = useState<Record<string, unknown> | null>(null)
  const [exclusions, setExclusions] = useState<{ exclusions: { id: string; name: string; description: string; category: string }[] } | null>(null)
  const [exAck, setExAck] = useState(false)
  const [upi, setUpi] = useState(user?.upi_id || '')
  const [busy, setBusy] = useState(false)
  const [payErr, setPayErr] = useState('')

  useEffect(() => {
    if (user?.upi_id) setUpi(user.upi_id)
  }, [user?.upi_id])

  useEffect(() => {
    client.get('/api/exclusions/').then((r) => setExclusions(r.data))
  }, [])

  useEffect(() => {
    if (step >= 1)
      client.get('/api/policies/preview/', { params: { tier } }).then((r) => setBreakdown(r.data))
  }, [tier, step])

  async function pay() {
    setBusy(true)
    setPayErr('')
    try {
      await client.post('/api/policies/purchase/', {
        tier,
        exclusions_acknowledged: true,
        exclusions_version: 'v1.0',
        ip_address: '127.0.0.1',
        device_fingerprint: 'demo',
        upi_id: upi.trim(),
      })
      await refreshProfile()
      confetti({ particleCount: 120, spread: 70, origin: { y: 0.6 } })
      setStep(4)
    } catch (e) {
      if (axios.isAxiosError(e)) {
        const d = e.response?.data as { error?: string; detail?: string }
        const msg = d?.error || (typeof d?.detail === 'string' ? d.detail : null) || e.response?.statusText
        setPayErr(msg ? String(msg) : 'Payment failed. Please try again.')
      } else {
        setPayErr('Something went wrong.')
      }
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="worker-layout min-h-screen pt-4 space-y-4">
      <div className="flex gap-2 text-label text-[10px] uppercase text-[var(--color-text-muted)]">
        {['Plan', 'Exclusions', 'Pay'].map((s, i) => (
          <span key={s} className={step >= i ? 'text-[var(--color-accent)]' : ''}>
            {i + 1}:{s}
          </span>
        ))}
      </div>

      {step === 0 && (
        <div className="space-y-3">
          <div className="flex gap-3 overflow-x-auto pb-2 snap-x snap-mandatory">
            {TIERS.map((t) => {
              const selected = tier === t.id
              return (
                <motion.button
                  key={t.id}
                  type="button"
                  layout
                  onClick={() => setTier(t.id)}
                  whileTap={{ scale: 0.97 }}
                  animate={{
                    scale: selected ? 1.04 : 1,
                    opacity: selected ? 1 : 0.88,
                    boxShadow: selected
                      ? '0 0 32px rgba(0, 212, 170, 0.18), 0 8px 32px rgba(0, 0, 0, 0.35)'
                      : '0 4px 16px rgba(0, 0, 0, 0.2)',
                  }}
                  transition={tierSpring}
                  className={`
                    relative min-w-[148px] shrink-0 snap-center text-left overflow-hidden
                    rounded-[20px] border p-6 cursor-pointer select-none
                    bg-[var(--color-bg-surface)] border-[var(--color-border)]
                    ${selected ? 'z-[1]' : 'z-0 hover:opacity-100'}
                    focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--color-bg-base)]
                  `}
                >
                  {selected ? (
                    <motion.span
                      layoutId="purchase-tier-ring"
                      className="pointer-events-none absolute inset-0 rounded-[20px] border-2 border-[var(--color-accent)]"
                      style={{
                        boxShadow: 'inset 0 0 24px rgba(0, 212, 170, 0.08)',
                      }}
                      transition={tierSpring}
                    />
                  ) : null}
                  {t.popular ? (
                    <motion.span
                      className="block text-[10px] font-semibold text-[var(--color-accent)]"
                      animate={{ opacity: selected ? 1 : 0.75 }}
                    >
                      POPULAR
                    </motion.span>
                  ) : null}
                  <p className="font-display font-bold text-[var(--color-text-primary)]">{t.label}</p>
                  <p className="text-mono text-[var(--color-accent)]">₹{t.weekly}/wk</p>
                  <p className="text-body-sm text-[var(--color-text-secondary)]">₹{t.cover} cover</p>
                </motion.button>
              )
            })}
          </div>
          <Button className="w-full" onClick={() => setStep(1)}>
            Continue
          </Button>
        </div>
      )}

      {step === 1 && (
        <>
          <PremiumBreakdown breakdown={breakdown} />
          <Button className="w-full" onClick={() => setStep(2)}>
            Continue to exclusions
          </Button>
        </>
      )}

      {step === 2 && exclusions && (
        <>
          <ExclusionsPanel exclusions={exclusions.exclusions} checked={exAck} onChecked={setExAck} />
          <Button className="w-full" disabled={!exAck} onClick={() => setStep(3)}>
            Continue to payment
          </Button>
        </>
      )}

      {step === 3 && (
        <Card>
          <label className="block text-body-sm mb-2">UPI ID</label>
          <input
            value={upi}
            onChange={(e) => setUpi(e.target.value)}
            className="w-full rounded-xl bg-[var(--color-bg-elevated)] border border-[var(--color-border)] px-4 py-3 mb-4"
          />
          {payErr ? <p className="text-sm text-red-400 mb-3">{payErr}</p> : null}
          <Button className="w-full" loading={busy} onClick={() => void pay()}>
            Pay with UPI
          </Button>
        </Card>
      )}

      {step === 4 && (
        <Card variant="success">
          <p className="text-h3 font-display text-emerald-400">You are covered</p>
          <p className="text-body-sm mt-2">Policy saved. Receipt available from claims once a payout occurs.</p>
        </Card>
      )}
      <BottomNav />
    </div>
  )
}
