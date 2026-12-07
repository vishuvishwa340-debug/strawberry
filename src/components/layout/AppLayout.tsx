import { useState, type ReactNode } from 'react'
import { NavLink, useNavigate } from 'react-router-dom'
import {
  LayoutDashboard, WalletCards, PieChart, ArrowLeftRight,
  ImageUp, FileSpreadsheet, ChartNoAxesCombined, CalendarDays,
  ChartPie, FileText, Settings, Menu, X, LogOut,
} from 'lucide-react'
import '../../App.css'
import { useAuth } from '../../contexts/authStore'
import { isSupabaseConfigured } from '../../lib/supabase'

const navItems = [
  { section: 'WORKSPACE', items: [
    { label: 'Dashboard', to: '/', icon: LayoutDashboard },
    { label: 'Investments', to: '/investments', icon: WalletCards },
    { label: 'Holdings', to: '/holdings', icon: PieChart },
    { label: 'Transactions', to: '/transactions', icon: ArrowLeftRight },
  ]},
  { section: 'DATA', items: [
    { label: 'Screenshot Uploads', to: '/uploads', icon: ImageUp },
    { label: 'Import Center', to: '/imports', icon: FileSpreadsheet },
  ]},
  { section: 'INSIGHTS', items: [
    { label: 'Analytics', to: '/analytics', icon: ChartNoAxesCombined },
    { label: 'Daily Trading', to: '/calendar', icon: CalendarDays },
    { label: 'Portfolio Allocation', to: '/allocation', icon: ChartPie },
  ]},
  { section: 'TOOLS', items: [
    { label: 'Reports', to: '/reports', icon: FileText },
    { label: 'Settings', to: '/settings', icon: Settings },
  ]},
]

export function AppLayout({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false)
  const navigate = useNavigate()
  const { session, signOut } = useAuth()
  const accountEmail = session?.user.email
  const cloudStorage = isSupabaseConfigured && Boolean(session)

  async function logout() {
    try {
      await signOut()
      navigate('/')
    } catch (error) {
      window.alert(error instanceof Error ? error.message : 'Could not sign out.')
    }
  }

  return (
    <div className="app-shell">
      <aside className={`sidebar ${open ? 'sidebar-open' : ''}`}>
        <div className="brand">
          <div className="brand-mark"><img src={`${import.meta.env.BASE_URL}strawberry-mark.png`} alt="" /></div>
          <div>
            <strong>STRAWBERRY</strong>
            <small>TRADING DATA</small>
          </div>
          <button className="icon-button sidebar-close" onClick={() => setOpen(false)} aria-label="Close menu"><X size={18} /></button>
        </div>
        <nav className="side-nav">
          {navItems.map((group) => (
            <div className="nav-group" key={group.section}>
              <div className="nav-label">{group.section}</div>
              {group.items.map(({ label, to, icon: Icon }) => (
                <NavLink key={to} to={to} onClick={() => setOpen(false)} className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
                  <Icon size={18} strokeWidth={1.8} />
                  <span>{label}</span>
                </NavLink>
              ))}
            </div>
          ))}
        </nav>
        <div className="sidebar-user">
          <div className="user-copy"><strong>{accountEmail ?? 'Personal Account'}</strong><span>{cloudStorage ? 'Supabase account' : 'Local device'}</span></div>
          {session && <button className="icon-button" onClick={() => { void logout() }} aria-label="Sign out"><LogOut size={17} /></button>}
        </div>
      </aside>
      {open && <button className="overlay" aria-label="Close menu" onClick={() => setOpen(false)} />}
      <main className="main-area">
        <header className="topbar">
          <button className="icon-button menu-button" onClick={() => setOpen(true)} aria-label="Open menu"><Menu size={20} /></button>
          <div className="market-status"><span className="status-dot connected" /> Data storage <b>{cloudStorage ? 'Supabase' : 'This device'}</b></div>
        </header>
        <div className="content">{children}</div>
        <footer className="app-footer">All rights reserved to Pruthvi Raj.</footer>
      </main>
    </div>
  )
}
