import { useMemo, useState } from 'react'
import { addMonths, eachDayOfInterval, endOfMonth, endOfWeek, format, isSameDay, isSameMonth, startOfMonth, startOfWeek, subMonths } from 'date-fns'
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react'
import { TradeEntryModal } from '../components/trades/TradeEntryModal'
import { realizedPnl, useTrades } from '../contexts/tradesStore'
import { useAuth } from '../contexts/authStore'
import { isSupabaseConfigured } from '../lib/supabase'
import '../App.css'

const currency = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 })
const initialDate = new Date()

export default function CalendarPage() {
  const { trades, loading, loadError } = useTrades()
  const { session } = useAuth()
  const cloudStorage = isSupabaseConfigured && Boolean(session)
  const [month, setMonth] = useState(() => startOfMonth(initialDate))
  const [selected, setSelected] = useState(() => initialDate)
  const [adding, setAdding] = useState(false)
  const days = eachDayOfInterval({ start: startOfWeek(startOfMonth(month), { weekStartsOn: 1 }), end: endOfWeek(endOfMonth(month), { weekStartsOn: 1 }) })
  const byDate = useMemo(() => {
    const map = new Map<string, typeof trades>()
    for (const trade of trades) map.set(trade.tradeDate, [...(map.get(trade.tradeDate) ?? []), trade])
    return map
  }, [trades])
  const selectedDate = format(selected, 'yyyy-MM-dd')
  const selectedTrades = byDate.get(selectedDate) ?? []
  const selectedPnls = selectedTrades.map(realizedPnl).filter((pnl): pnl is number => pnl !== null)
  const dayTotal = selectedPnls.reduce((sum, pnl) => sum + pnl, 0)
  const monthTrades = trades.filter(trade => trade.tradeDate.slice(0, 7) === format(month, 'yyyy-MM'))
  const monthPnl = monthTrades.map(realizedPnl).filter((pnl): pnl is number => pnl !== null).reduce((sum, pnl) => sum + pnl, 0)

  function changeMonth(direction: -1 | 1) {
    setMonth(current => direction < 0 ? subMonths(current, 1) : addMonths(current, 1))
  }

  return (
    <div className="page">
      <div className="page-heading">
        <div><span className="eyebrow">DAILY TRADING</span><h1>Trading calendar</h1><p>Choose a day to see trades, charges and realized P&amp;L.</p></div>
        <button className="primary-button compact" onClick={() => setAdding(true)}><Plus size={16} /> Add trade</button>
      </div>
      {loadError && <p className="backend-error" role="alert">{loadError}</p>}
      {loading && <p className="backend-loading" role="status">Loading your saved trades…</p>}
      <div className="calendar-layout">
        <section className="panel calendar-panel">
          <div className="calendar-toolbar">
            <div><strong>{format(month, 'MMMM yyyy')}</strong><span>{monthTrades.length} trade{monthTrades.length === 1 ? '' : 's'} · {currency.format(monthPnl)} realized</span></div>
            <div className="calendar-nav"><button className="icon-button" aria-label="Previous month" onClick={() => changeMonth(-1)}><ChevronLeft size={17} /></button><button className="secondary-button today-button" onClick={() => { setMonth(startOfMonth(initialDate)); setSelected(initialDate) }}>Today</button><button className="icon-button" aria-label="Next month" onClick={() => changeMonth(1)}><ChevronRight size={17} /></button></div>
          </div>
          <div className="calendar-grid">
            {['MON','TUE','WED','THU','FRI','SAT','SUN'].map(day => <div className="weekday" key={day}>{day}</div>)}
            {days.map(day => {
              const key = format(day, 'yyyy-MM-dd')
              const dayTrades = byDate.get(key) ?? []
              const pnlValues = dayTrades.map(realizedPnl).filter((pnl): pnl is number => pnl !== null)
              const pnl = pnlValues.reduce((sum, value) => sum + value, 0)
              return <button key={key} className={`calendar-day ${!isSameMonth(day, month) ? 'outside-month' : ''} ${isSameDay(day, selected) ? 'selected-day' : ''}`} onClick={() => setSelected(day)}>
                <span className="day-number">{format(day, 'd')}</span>
                {dayTrades.length > 0 && <span className="day-activity"><span className={`activity-dot ${pnlValues.length === 0 ? 'activity-open' : pnl >= 0 ? 'activity-profit' : 'activity-loss'}`} />{dayTrades.length} trade{dayTrades.length === 1 ? '' : 's'}</span>}
                {pnlValues.length > 0 && <span className={`day-pnl ${pnl >= 0 ? 'pnl-positive' : 'pnl-negative'}`}>{currency.format(pnl)}</span>}
              </button>
            })}
          </div>
          <div className="calendar-legend"><span><i className="activity-profit" /> Profit</span><span><i className="activity-loss" /> Loss</span><span><i className="activity-open" /> Open / no realized P&amp;L</span></div>
        </section>
        <aside className="panel day-detail">
          <div className="day-detail-head"><div><span className="eyebrow">DAY DETAILS</span><h2>{format(selected, 'EEE, d MMM')}</h2></div><button className="icon-button" aria-label="Add trade on selected date" onClick={() => setAdding(true)}><Plus size={17} /></button></div>
          <div className="day-summary">
            <div><span>Trades</span><strong>{selectedTrades.length}</strong></div>
            <div><span>Realized P&amp;L</span><strong className={dayTotal > 0 ? 'pnl-positive' : dayTotal < 0 ? 'pnl-negative' : ''}>{currency.format(dayTotal)}</strong></div>
          </div>
          <div className="day-trades">
            {selectedTrades.length ? selectedTrades.map(trade => {
              const pnl = realizedPnl(trade)
              return <article className="day-trade-card" key={trade.id}>
                <div className="day-trade-title"><strong>{trade.symbol}</strong><span className={`side-pill ${trade.side.toLowerCase()}`}>{trade.side}</span></div>
                <div className="day-trade-meta">{trade.quantity} shares · Entry {currency.format(trade.entryPrice)}</div>
                <div className="day-trade-footer"><span>{trade.exitPrice === undefined ? 'Open trade' : `Exit ${currency.format(trade.exitPrice)}`}</span><strong className={pnl === null ? '' : pnl >= 0 ? 'pnl-positive' : 'pnl-negative'}>{pnl === null ? '—' : currency.format(pnl)}</strong></div>
                {trade.notes && <p className="trade-note">{trade.notes}</p>}
              </article>
            }) : <div className="day-no-trades"><p>No trades recorded for this day.</p><button className="secondary-button" onClick={() => setAdding(true)}><Plus size={14} /> Add to this day</button></div>}
          </div>
        </aside>
      </div>
      <p className="local-data-note">{cloudStorage ? 'Calendar totals are from the shared workspace records.' : 'Calendar totals require sign-in to load shared records.'} Open trades are excluded from realized P&amp;L.</p>
      {adding && <TradeEntryModal initialDate={selectedDate} onClose={() => setAdding(false)} />}
    </div>
  )
}
