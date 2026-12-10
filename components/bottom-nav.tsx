import Link from 'next/link'
import { Home, ListChecks, UserPlus } from 'lucide-react'

const NAV_ITEMS = [
  { label: 'Tasks', href: '/tasks', icon: ListChecks },
  { label: 'Home', href: '/', icon: Home },
  { label: 'Invite friends', href: '/invite', icon: UserPlus },
] as const

export default function BottomNav({ active = '/' }: { active?: string }) {
  return (
    <nav className="bottom-nav" aria-label="Main navigation">
      <ul className="bottom-nav-items">
        {NAV_ITEMS.map(({ label, href, icon: Icon }) => (
          <li key={href}>
            <Link href={href} className="bottom-nav-item" aria-current={active === href ? 'page' : undefined}>
              <span className="bottom-nav-icon"><Icon size={22} strokeWidth={2.2} aria-hidden="true" /></span>
              <span>{label}</span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  )
}
