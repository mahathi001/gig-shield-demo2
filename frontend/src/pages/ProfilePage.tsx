import { useAuth } from '../context/AuthContext'
import { Button } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { useNavigate } from 'react-router-dom'
import { BottomNav } from '../components/BottomNav'

export default function ProfilePage() {
  const { user, logout } = useAuth()
  const nav = useNavigate()
  return (
    <div className="worker-layout py-6 pb-24 space-y-4">
      <h1 className="text-h3 font-display">Profile</h1>
      <Card>
        <p className="text-body text-[var(--color-text-secondary)]">@{user?.username}</p>
        <p className="text-body">
          {user?.city} · {user?.zone}
        </p>
        <p className="text-mono text-sm mt-2">{user?.upi_id}</p>
      </Card>
      <Button
        variant="danger"
        onClick={() => {
          logout()
          nav('/login')
        }}
      >
        Log out
      </Button>
      <BottomNav />
    </div>
  )
}
