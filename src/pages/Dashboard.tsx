import { useMemo, useState } from 'react'
import { ArrowRight, CalendarDays, CircleDollarSign, Plus, TrendingUp } from 'lucide-react'
import { Link } from 'react-router-dom'
import { TradeEntryModal } from '../components/trades/TradeEntryModal'
import { realizedPnl, useTrades } from '../contexts/tradesStore'
import { useAuth } from '../contexts/authStore'
import { isSupabaseConfigured } from '../lib/supabase'
import '../App.css'

const currency = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 })
const today = new Date().toLocaleDateString('en-CA')

export default function Dashboard() {
  const { trades, loading, loadError } = useTrades()
  const { session } = useAuth()
  const cloudStorage = isSupabaseConfigured && Boolean(session)
  const [adding, setAdding] = useState(false)
  const todayTrades = useMemo(() => trades.filter(trade => trade.tradeDate === today), [trades])
  const closedToday = todayTrades.map(trade => realizedPnl(trade)).filter((pnl): pnl is number => pnl !== null)
  const todayPnl = closedToday.reduce((sum, pnl) => sum + pnl, 0)
  const monthPnl = trades.filter(trade => trade.tradeDate.slice(0, 7) === today.slice(0, 7))
    .map(realizedPnl).filter((pnl): pnl is number => pnl !== null).reduce((sum, pnl) => sum + pnl, 0)
  const cards = [
    { label: 'Trades today', value: String(todayTrades.length), note: 'Entries recorded for today', icon: CalendarDays },
    { label: 'Today’s realized P&L', value: currency.format(todayPnl), note: closedToday.length ? `${closedToday.length} closed trade${closedToday.length === 1 ? '' : 's'}` : 'No closed trades today', icon: CircleDollarSign, pnl: todayPnl },
    { label: 'This month · realized', value: currency.format(monthPnl), note: 'Closed trades only', icon: TrendingUp, pnl: monthPnl },
    { label: 'Open trades', value: String(todayTrades.filter(trade => trade.exitPrice === undefined).length), note: 'For today', icon: CircleDollarSign },
  ]

  return (
    <div className="page">
      <div className="page-heading">
        <div><span className="eyebrow">DAILY OVERVIEW</span><h1>Trading activity</h1><p>Log trades by date and review your realized results.</p></div>
        <div className="heading-actions">
          <Link className="secondary-button" to="/calendar"><CalendarDays size={16} /> View calendar</Link>
          <button className="primary-button compact" onClick={() => setAdding(true)}><Plus size={16} /> Add trade</button>
        </div>
      </div>

      {loadError && <p className="backend-error" role="alert">{loadError}</p>}
      {loading && <p className="backend-loading" role="status">Loading your saved trades…</p>}
      <div className="metric-grid">
        {cards.map(({ label, value, note, icon: Icon, pnl }) => (
          <article className="metric-card" key={label}>
            <div className="metric-top"><span>{label}</span><div className="metric-icon"><Icon size={17} /></div></div>
            <strong className={pnl === undefined ? '' : pnl > 0 ? 'pnl-positive' : pnl < 0 ? 'pnl-negative' : ''}>{value}</strong>
            <div className="metric-foot"><span className="neutral-dot" /> {note}</div>
          </article>
        ))}
      </div>

      <section className="panel recent-panel">
        <div className="panel-heading"><div><span>TODAY’S TRADES</span></div><Link className="text-button" to="/calendar">Open daily calendar <ArrowRight size={14} /></Link></div>
        {todayTrades.length ? (
          <div className="trade-list">
            {todayTrades.map(trade => {
              const pnl = realizedPnl(trade)
              return <div className="trade-row" key={trade.id}>
                <div className="trade-symbol"><strong>{trade.symbol}</strong><span>{trade.side} · {trade.quantity} shares</span></div>
                <span>Entry {currency.format(trade.entryPrice)}</span>
                <span>{trade.exitPrice === undefined ? 'Open' : `Exit ${currency.format(trade.exitPrice)}`}</span>
                <strong className={pnl === null ? '' : pnl >= 0 ? 'pnl-positive' : 'pnl-negative'}>{pnl === null ? '—' : currency.format(pnl)}</strong>
              </div>
            })}
          </div>
        ) : (
          <div className="daily-empty"><CalendarDays size={26} /><h3>No trades logged today</h3><p>Add a trade or choose a date from the daily calendar.</p><button className="secondary-button" onClick={() => setAdding(true)}><Plus size={15} /> Log today’s trade</button></div>
        )}
      </section>
      <p className="local-data-note">{cloudStorage ? 'Trade entries are stored in your Supabase account.' : 'Trade entries are saved only in this browser on this device. Export backups from Reports.'}</p>
      {adding && <TradeEntryModal initialDate={today} onClose={() => setAdding(false)} />}
    </div>
  )
}
