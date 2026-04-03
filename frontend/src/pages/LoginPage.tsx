import { useState } from 'react'
import axios from 'axios'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { Button } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import client from '../api/client'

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

export default function LoginPage() {
  const { login } = useAuth()
  const nav = useNavigate()
  const [mode, setMode] = useState<'login' | 'register'>('login')
  const [username, setU] = useState('')
  const [password, setP] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [city, setCity] = useState<string>('Mumbai')
  const [zone, setZone] = useState<string>('Andheri West')
  const [platform, setPlatform] = useState<'SWIGGY' | 'ZOMATO'>('SWIGGY')
  const [earnings, setEarnings] = useState('')
  const [upi, setUpi] = useState('')
  const [err, setErr] = useState('')
  const [loading, setLoading] = useState(false)

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault()
    setErr('')
    setLoading(true)
    try {
      if (mode === 'login') {
        const role = await login(username, password)
        nav(role === 'ADMIN' ? '/admin' : '/dashboard', { replace: true })
      } else {
        await client.post('/api/auth/register/', {
          username,
          email,
          password,
          phone,
          city,
          zone,
          platform,
          avg_daily_earnings: earnings || '0',
          upi_id: upi,
        })
        const role = await login(username, password)
        nav(role === 'ADMIN' ? '/admin' : '/dashboard', { replace: true })
      }
    } catch (e) {
      if (axios.isAxiosError(e)) {
        const resp = e.response
        const data = resp?.data
        if (data) {
          // Some failures return HTML (e.g. 404 page). Render a clean message instead of dumping raw HTML.
          if (typeof data === 'string') {
            const titleMatch = data.match(/<title[^>]*>([^<]*)<\/title>/i)
            const msg = titleMatch?.[1]?.trim() || data.replace(/<[^>]+>/g, ' ').trim()
            setErr(msg ? msg.slice(0, 200) : 'Request failed')
            return
          }

          // Typical DRF validation errors come as an object: {field: ["msg", ...], ...}
          if (typeof data === 'object') {
            const messages: string[] = []
            for (const [field, value] of Object.entries(data as Record<string, string[] | string | unknown>)) {
              if (Array.isArray(value)) messages.push(`${field}: ${value.join(', ')}`)
              else if (typeof value === 'string') messages.push(value)
              else if (value && typeof value === 'object' && 'detail' in value && typeof (value as any).detail === 'string') messages.push((value as any).detail)
            }
            setErr(messages.join(' • ') || 'Request failed')
            return
          }
        }
        setErr(resp?.statusText || 'Request failed')
      } else {
        setErr('Something went wrong')
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="worker-layout min-h-screen flex flex-col justify-center py-12">
      <Card className="max-w-md mx-auto w-full">
        <h1 className="text-h2 font-display text-[var(--color-text-primary)] mb-2">GigShield</h1>
        <div className="flex gap-2 mb-4 text-body-sm">
          <button
            type="button"
            onClick={() => setMode('login')}
            className={`flex-1 rounded-full px-3 py-2 ${mode === 'login' ? 'bg-[var(--color-accent)] text-black' : 'bg-[var(--color-bg-elevated)] text-[var(--color-text-secondary)]'}`}
          >
            Sign in
          </button>
          <button
            type="button"
            onClick={() => setMode('register')}
            className={`flex-1 rounded-full px-3 py-2 ${mode === 'register' ? 'bg-[var(--color-accent)] text-black' : 'bg-[var(--color-bg-elevated)] text-[var(--color-text-secondary)]'}`}
          >
            Register
          </button>
        </div>
        <p className="text-body-sm text-[var(--color-text-secondary)] mb-4">
          {mode === 'login' ? 'Worker login' : 'Create a new worker account'}
        </p>
        <form onSubmit={onSubmit} className="space-y-3">
          <input
            className="w-full rounded-xl bg-[var(--color-bg-elevated)] border border-[var(--color-border)] px-4 py-3 text-[var(--color-text-primary)]"
            placeholder="Username"
            value={username}
            onChange={(e) => setU(e.target.value)}
            required
            autoComplete="off"
          />
          {mode === 'register' && (
            <>
              <input
                className="w-full rounded-xl bg-[var(--color-bg-elevated)] border border-[var(--color-border)] px-4 py-3 text-[var(--color-text-primary)]"
                placeholder="Email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                autoComplete="off"
              />
              <input
                className="w-full rounded-xl bg-[var(--color-bg-elevated)] border border-[var(--color-border)] px-4 py-3 text-[var(--color-text-primary)]"
                placeholder="Phone"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                required
                autoComplete="off"
              />
              <div className="flex gap-2">
                <select
                  className="flex-1 rounded-xl bg-[var(--color-bg-elevated)] border border-[var(--color-border)] px-4 py-3 text-[var(--color-text-primary)]"
                  value={city}
                  onChange={(e) => {
                    const nextCity = e.target.value
                    setCity(nextCity)
                    const firstZone = CITY_ZONES[nextCity]?.[0]
                    if (firstZone) setZone(firstZone)
                  }}
                  required
                >
                  {Object.keys(CITY_ZONES).map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>

                <select
                  className="flex-1 rounded-xl bg-[var(--color-bg-elevated)] border border-[var(--color-border)] px-4 py-3 text-[var(--color-text-primary)]"
                  value={zone}
                  onChange={(e) => setZone(e.target.value)}
                  required
                >
                  {CITY_ZONES[city]?.map((z) => (
                    <option key={z} value={z}>
                      {z}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex gap-2">
                <select
                  className="flex-1 rounded-xl bg-[var(--color-bg-elevated)] border border-[var(--color-border)] px-4 py-3 text-[var(--color-text-primary)]"
                  value={platform}
                  onChange={(e) => setPlatform(e.target.value as 'SWIGGY' | 'ZOMATO')}
                >
                  <option value="SWIGGY">Swiggy</option>
                  <option value="ZOMATO">Zomato</option>
                </select>
                <input
                  className="flex-1 rounded-xl bg-[var(--color-bg-elevated)] border border-[var(--color-border)] px-4 py-3 text-[var(--color-text-primary)]"
                  placeholder="Avg daily earnings (₹)"
                  value={earnings}
                  onChange={(e) => setEarnings(e.target.value)}
                  autoComplete="off"
                />
              </div>
              <input
                className="w-full rounded-xl bg-[var(--color-bg-elevated)] border border-[var(--color-border)] px-4 py-3 text-[var(--color-text-primary)]"
                placeholder="UPI ID"
                value={upi}
                onChange={(e) => setUpi(e.target.value)}
                autoComplete="off"
              />
            </>
          )}
          <input
            type="password"
            className="w-full rounded-xl bg-[var(--color-bg-elevated)] border border-[var(--color-border)] px-4 py-3 text-[var(--color-text-primary)]"
            placeholder="Password"
            value={password}
            onChange={(e) => setP(e.target.value)}
            required
            autoComplete="off"
          />
          {err ? <p className="text-sm text-red-400">{err}</p> : null}
          <Button type="submit" className="w-full" loading={loading}>
            {mode === 'login' ? 'Sign in' : 'Register & continue'}
          </Button>
        </form>
        <p className="text-body-sm text-[var(--color-text-muted)] mt-4">
          Admin?{' '}
          <Link className="text-[var(--color-accent)]" to="/admin-login">
            Admin dashboard
          </Link>
        </p>
      </Card>
    </div>
  )
}
