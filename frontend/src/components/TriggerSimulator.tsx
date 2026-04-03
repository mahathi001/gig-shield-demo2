import { useState } from 'react'
import axios from 'axios'
import client from '../api/client'
import { Button } from './ui/Button'
import { Card } from './ui/Card'

const TYPES = ['RAIN', 'HEAT', 'AQI', 'FLOOD', 'ZONE_CLOSURE', 'CURFEW']

const CITY_ZONES: Record<string, string[]> = {
  Mumbai: ['Andheri West', 'Kurla', 'Dharavi', 'Bandra'],
  Bengaluru: ['Koramangala', 'Whitefield', 'BTM Layout'],
  Delhi: ['Connaught Place', 'Lajpat Nagar'],
  Hyderabad: ['Hitech City', 'Banjara Hills'],
  Chennai: ['T. Nagar', 'Adyar', 'Velachery', 'Anna Nagar', 'Mylapore'],
  Kolkata: ['Salt Lake', 'Park Street', 'Howrah', 'Rajarhat'],
  Pune: ['Baner', 'Hinjewadi', 'Kothrud', 'Shivajinagar', 'Viman Nagar'],
  Ahmedabad: ['Bopal', 'Satellite', 'Navrangpura', 'Thaltej'],
  Jaipur: ['Vaishali Nagar', 'C-Scheme', 'Malviya Nagar', 'Mansarovar'],
  Lucknow: ['Gomti Nagar', 'Hazratganj', 'Aliganj'],
  Kochi: ['Ernakulam', 'Edappally', 'Kakkanad', 'Kalamassery'],
  Surat: ['Varachha', 'Adajan', 'Vesu', 'Dumas'],
  Nagpur: ['Nagpur West', 'Wadi', 'Ramdaspeth', 'Dharampeth'],
  Chandigarh: ['Sector 17', 'Sector 34', 'Industrial Area'],
  Vijayawada: ['Benz Circle', 'Labbipet', 'Governorpet', 'Kanur', 'Patamata'],
  Guntur: ['Brodipet', 'Arundelpet', 'Kothapet', 'Lakshmipuram'],
}

export function TriggerSimulator({ onFired }: { onFired?: () => void }) {
  const [type, setType] = useState('RAIN')
  const [city, setCity] = useState('Mumbai')
  const [zone, setZone] = useState(CITY_ZONES['Mumbai']?.[0] ?? 'Andheri West')
  const [severity, setSeverity] = useState(4)
  const [duration, setDuration] = useState(3)
  const [feed, setFeed] = useState<string[]>([])
  const [loading, setLoading] = useState(false)

  async function fire() {
    setLoading(true)
    setFeed((f) => [`${new Date().toLocaleTimeString()} — Firing ${type}…`, ...f])
    try {
      await client.post('/api/admin/triggers/create/', {
        trigger_type: type,
        city,
        zone,
        severity,
        duration_hours: duration,
        actual_value: 100,
        threshold_value: 50,
        source: 'MANUAL',
      })
      setFeed((f) => [`${new Date().toLocaleTimeString()} — Trigger queued; Celery processing…`, ...f])
      onFired?.()
    } catch (e) {
      if (axios.isAxiosError(e) && e.response?.status === 403)
        setFeed((f) => [`${new Date().toLocaleTimeString()} — Forbidden (admin only)`, ...f])
      else setFeed((f) => [`${new Date().toLocaleTimeString()} — Error (is backend running?)`, ...f])
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="grid md:grid-cols-2 gap-4">
      <Card>
        <h3 className="text-h3 font-display mb-4">Trigger simulator</h3>
        <div className="space-y-3 text-body-sm">
          <label className="block space-y-1">
            <span className="text-label text-[var(--color-text-muted)]">Type</span>
            <select
              value={type}
              onChange={(e) => setType(e.target.value)}
              className="w-full rounded-lg bg-[var(--color-bg-elevated)] border border-[var(--color-border)] p-2 text-[var(--color-text-primary)]"
            >
              {TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </label>
          <label className="block space-y-1">
            City
            <select
              value={city}
              onChange={(e) => {
                const nextCity = e.target.value
                setCity(nextCity)
                const firstZone = CITY_ZONES[nextCity]?.[0]
                if (firstZone) setZone(firstZone)
              }}
              className="w-full rounded-lg bg-[var(--color-bg-elevated)] border border-[var(--color-border)] p-2 text-[var(--color-text-primary)]"
            >
              {Object.keys(CITY_ZONES).map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </label>
          <label className="block space-y-1">
            Zone
            <select
              value={zone}
              onChange={(e) => setZone(e.target.value)}
              className="w-full rounded-lg bg-[var(--color-bg-elevated)] border border-[var(--color-border)] p-2 text-[var(--color-text-primary)]"
            >
              {(CITY_ZONES[city] ?? []).map((z) => (
                <option key={z} value={z}>
                  {z}
                </option>
              ))}
            </select>
          </label>
          <label className="block space-y-1">
            Severity {severity}
            <input type="range" min={1} max={5} value={severity} onChange={(e) => setSeverity(+e.target.value)} className="w-full" />
          </label>
          <label className="block space-y-1">
            Duration (h)
            <input
              type="number"
              min={1}
              max={168}
              value={duration}
              onChange={(e) => {
                const n = parseInt(e.target.value, 10)
                setDuration(Number.isFinite(n) && n >= 1 ? Math.min(n, 168) : 1)
              }}
              className="w-full rounded-lg bg-[var(--color-bg-elevated)] border border-[var(--color-border)] p-2"
            />
          </label>
        </div>
        <Button className="w-full mt-4" onClick={() => void fire()} loading={loading}>
          Fire trigger
        </Button>
      </Card>
      <Card>
        <h3 className="text-label text-[var(--color-text-muted)] mb-2">Live activity</h3>
        <div className="font-mono text-xs space-y-1 max-h-64 overflow-y-auto text-[var(--color-text-secondary)]">
          {feed.map((line, i) => (
            <div key={i}>{line}</div>
          ))}
        </div>
      </Card>
    </div>
  )
}
