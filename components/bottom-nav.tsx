import { Home, ListChecks, UserPlus } from 'lucide-react'

const NAV_ITEMS = [
  { label: 'Tasks', icon: ListChecks, active: false },
  { label: 'Home', icon: Home, active: true },
  { label: 'Invite friends', icon: UserPlus, active: false },
]

export default function BottomNav() {
  return (
    <nav className="bottom-nav" aria-label="Main navigation">
      <img className="bottom-nav-frame" src="/images/footer-bar.webp" alt="" decoding="async" width={960} height={320} />
      <ul className="bottom-nav-items">
        {NAV_ITEMS.map(({ label, icon: Icon, active }) => (
          <li key={label}>
            <button type="button" className="bottom-nav-item" aria-current={active ? 'page' : undefined}>
              <span className="bottom-nav-icon"><Icon size={22} strokeWidth={2.2} aria-hidden="true" /></span>
              <span>{label}</span>
            </button>
          </li>
        ))}
      </ul>
    </nav>
  )
}
