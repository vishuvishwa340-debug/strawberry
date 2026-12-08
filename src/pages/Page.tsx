import { useMemo, useRef, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { format } from 'date-fns'
import { FileSpreadsheet, Plus, Search, Upload, Download, Trash2 } from 'lucide-react'
import { TradeEntryModal } from '../components/trades/TradeEntryModal'
import { realizedPnl, useTrades, type TradeRecord } from '../contexts/tradesStore'
import { useAuth } from '../contexts/authStore'
import { isSupabaseConfigured } from '../lib/supabase'
import { exportTrades } from '../lib/tradeExport'
import '../App.css'

const copy: Record<string, { title: string; eyebrow: string; description: string; action: string }> = {
  investments: { title: 'Investments', eyebrow: 'PORTFOLIO', description: 'Recorded buy transactions and their cost basis.', action: 'Add investment' },
  holdings: { title: 'Holdings', eyebrow: 'PORTFOLIO', description: 'Open quantity and weighted average purchase price from your trade entries.', action: 'Add trade' },
  transactions: { title: 'Transactions', eyebrow: 'LEDGER', description: 'Your day-by-day trade entries, including open trades. Delete an entry without clearing the rest.', action: 'Add transaction' },
  uploads: { title: 'Screenshot Uploads', eyebrow: 'OCR REVIEW', description: 'Extract text from broker screenshots, then review it before entering a trade.', action: 'Choose screenshot' },
  imports: { title: 'Import Center', eyebrow: 'SPREADSHEET DATA', description: 'Preview CSV and Excel rows and validate them before adding trades.', action: 'Choose file' },
  analytics: { title: 'Analytics', eyebrow: 'INSIGHTS', description: 'Results calculated only from completed trades recorded here.', action: 'Export CSV' },
  allocation: { title: 'Portfolio Allocation', eyebrow: 'OPEN POSITIONS', description: 'Open position size calculated from recorded buy and sell quantities.', action: 'View holdings' },
  reports: { title: 'Reports', eyebrow: 'TRADE REPORTS', description: 'Export the trade records currently saved on this device.', action: 'Download CSV' },
  settings: { title: 'Settings', eyebrow: 'ACCOUNT DATA', description: 'Review your storage mode and manage your trade records.', action: 'Clear all trades' },
}

type PreviewRow = Record<string, unknown>

function findValue(row: PreviewRow, aliases: string[]) {
  const key = Object.keys(row).find(header => aliases.includes(header.toLowerCase().replace(/[^a-z0-9]/g, '')))
  return key ? row[key] : undefined
}

function parseDate(value: unknown) {
  if (value instanceof Date && !Number.isNaN(value.getTime())) return format(value, 'yyyy-MM-dd')
  if (typeof value !== 'string') return null
  const text = String(value).trim()
  if (/^\d{4}-\d{2}-\d{2}$/.test(text)) return text
  const dmy = /^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/.exec(text)
  if (dmy) {
    const [, first, second, year] = dmy
    const day = Number(first)
    const month = Number(second)
    const parsed = new Date(Number(year), month - 1, day)
    return parsed.getFullYear() === Number(year) && parsed.getMonth() === month - 1 && parsed.getDate() === day
      ? format(parsed, 'yyyy-MM-dd')
      : null
  }
  return null
}

function positiveNumber(value: unknown) {
  const number = Number(String(value ?? '').replace(/,/g, '').replace(/[₹$]/g, '').trim())
  return Number.isFinite(number) && number > 0 ? number : null
}

export default function Page({ kind }: { kind: string }) {
  const data = copy[kind] ?? copy.investments
  const { trades, addTrades, deleteTrade, clearTrades, loading, loadError } = useTrades()
  const { session, updatePin } = useAuth()
  const cloudStorage = isSupabaseConfigured && Boolean(session)
  const navigate = useNavigate()
  const [query, setQuery] = useState('')
  const [adding, setAdding] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [ocrText, setOcrText] = useState('')
  const [preview, setPreview] = useState<PreviewRow[]>([])
  const [fileName, setFileName] = useState('')
  const [newPin, setNewPin] = useState('')
  const [pinBusy, setPinBusy] = useState(false)
  const [pinMessage, setPinMessage] = useState('')
  const [deletingTradeId, setDeletingTradeId] = useState<string | null>(null)
  const fileInput = useRef<HTMLInputElement>(null)

  const filtered = trades.filter(trade => `${trade.symbol} ${trade.side} ${trade.tradeDate}`.toLowerCase().includes(query.toLowerCase()))
  const holdings = useMemo(() => {
    const positions = new Map<string, { symbol: string; quantity: number; buyCost: number; buyQuantity: number }>()
    for (const trade of trades) {
      const current = positions.get(trade.symbol) ?? { symbol: trade.symbol, quantity: 0, buyCost: 0, buyQuantity: 0 }
      if (trade.side === 'BUY') {
        current.quantity += trade.quantity
        current.buyCost += trade.quantity * trade.entryPrice
        current.buyQuantity += trade.quantity
      } else {
        current.quantity -= trade.quantity
      }
      positions.set(trade.symbol, current)
    }
    return [...positions.values()].filter(item => item.quantity > 0)
      .map(item => ({ ...item, averageCost: item.buyQuantity ? item.buyCost / item.buyQuantity : 0 }))
  }, [trades])
  const closed = trades.map(trade => realizedPnl(trade)).filter((pnl): pnl is number => pnl !== null)
  const totalPnl = closed.reduce((sum, pnl) => sum + pnl, 0)
  const wins = closed.filter(pnl => pnl > 0).length
  const lossCount = closed.filter(pnl => pnl < 0).length
  const isUpload = kind === 'uploads'
  const isImport = kind === 'imports'
  const isReport = kind === 'reports' || kind === 'analytics'
  const isSettings = kind === 'settings'

  async function runAction() {
    if (isUpload || isImport) fileInput.current?.click()
    else if (isReport) exportTrades(trades)
    else if (isSettings) {
      if (window.confirm('Delete every trade record in the shared workspace for all users? This cannot be undone.')) {
        try {
          await clearTrades()
          setError('')
        } catch (reason) {
          setError(reason instanceof Error ? reason.message : 'Could not delete trades.')
        }
      }
    } else if (kind === 'allocation') navigate('/holdings')
    else setAdding(true)
  }

  async function onFile(file?: File) {
    if (!file) return
    setError('')
    setOcrText('')
    setPreview([])
    setFileName(file.name)
    setBusy(true)
    try {
      if (isUpload) {
        if (!/^image\/(jpeg|png|webp)$/.test(file.type)) throw new Error('Choose a JPG, PNG or WEBP screenshot.')
        const { extractText } = await import('../services/ocr/ocr')
        const text = await extractText(file)
        setOcrText(text)
        if (!text.trim()) setError('OCR did not detect readable text. Try a clearer screenshot.')
      } else {
        const { readSpreadsheet } = await import('../services/imports/spreadsheet')
        const result = await readSpreadsheet(file)
        setPreview(result.rows)
        if (!result.rows.length) setError('The selected spreadsheet has no data rows.')
      }
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not process this file.')
    } finally {
      setBusy(false)
    }
  }

  async function importPreview() {
    const parsed: Array<Omit<TradeRecord, 'id' | 'source'>> = []
    let invalid = 0
    let duplicate = 0
    const seen = new Set(trades.map(trade => `${trade.symbol}|${trade.side}|${trade.quantity}|${trade.entryPrice}|${trade.tradeDate}`))
    for (const row of preview) {
      const symbol = String(findValue(row, ['symbol', 'tradingsymbol', 'stocksymbol', 'ticker']) ?? '').trim().toUpperCase()
      const sideValue = String(findValue(row, ['side', 'action', 'transactiontype', 'type']) ?? '').toUpperCase()
      const side = sideValue.includes('SELL') ? 'SELL' : sideValue.includes('BUY') ? 'BUY' : null
      const quantity = positiveNumber(findValue(row, ['quantity', 'qty', 'filledqty']))
      const entryPrice = positiveNumber(findValue(row, ['entryprice', 'buyprice', 'price', 'averageprice', 'rate']))
      const exitPrice = positiveNumber(findValue(row, ['exitprice', 'sellprice'])) ?? undefined
      const chargesValue = findValue(row, ['charges', 'brokerage', 'totalcharges'])
      const charges = chargesValue === undefined || chargesValue === '' ? 0 : Number(String(chargesValue).replace(/,/g, '').replace(/[₹$]/g, ''))
      const tradeDate = parseDate(findValue(row, ['date', 'tradedate', 'orderdate', 'timestamp']))
      if (!symbol || !side || !quantity || !entryPrice || !tradeDate || !Number.isFinite(charges) || charges < 0) {
        invalid++
        continue
      }
      const dedupeKey = `${symbol}|${side}|${quantity}|${entryPrice}|${tradeDate}`
      if (seen.has(dedupeKey)) {
        duplicate++
        continue
      }
      seen.add(dedupeKey)
      parsed.push({
        symbol, side, quantity, entryPrice, exitPrice, charges, tradeDate,
        notes: 'Imported from spreadsheet',
      })
    }
    if (!parsed.length) {
      setError(`No importable rows. ${invalid} invalid and ${duplicate} duplicate rows were skipped. Check for symbol, side, quantity, price, and date columns.`)
      return
    }
    if (!window.confirm(`Import ${parsed.length} valid trade(s)? ${invalid} invalid and ${duplicate} duplicate row(s) will be skipped.`)) return
    setBusy(true)
    try {
      await addTrades(parsed.map(trade => ({ ...trade, source: fileName.toLowerCase().endsWith('.csv') ? 'CSV_IMPORT' : 'EXCEL_IMPORT' })))
      setPreview([])
      setError(`Imported ${parsed.length} trades. Skipped ${invalid} invalid and ${duplicate} duplicate rows.`)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not import the trade rows.')
    } finally {
      setBusy(false)
    }
  }

  async function changeSharedPin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setPinMessage('')
    if (!/^\d{8,32}$/.test(newPin)) {
      setError('PINs must contain 8 to 32 digits.')
      return
    }
    setPinBusy(true)
    try {
      await updatePin(newPin)
      setNewPin('')
      setPinMessage('Shared PIN updated. Use the new PIN next time you sign in.')
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not update the shared PIN.')
    } finally {
      setPinBusy(false)
    }
  }

  async function removeTrade(trade: TradeRecord) {
    if (!window.confirm(`Delete the ${trade.side} ${trade.quantity} ${trade.symbol} trade from ${trade.tradeDate}? This cannot be undone and will remove it for everyone in the shared workspace.`)) return
    setError('')
    setDeletingTradeId(trade.id)
    try {
      await deleteTrade(trade.id)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not delete the trade.')
    } finally {
      setDeletingTradeId(null)
    }
  }

  return (
    <div className="page">
      <div className="page-heading">
        <div><span className="eyebrow">{data.eyebrow}</span><h1>{data.title}</h1><p>{data.description}</p></div>
        <div className="heading-actions"><button className="primary-button compact" onClick={() => { void runAction() }}>
          {isUpload ? <Upload size={16} /> : isImport ? <FileSpreadsheet size={16} /> : isReport ? <Download size={16} /> : isSettings ? <Trash2 size={16} /> : <Plus size={16} />}
          {data.action}
        </button></div>
      </div>
      {(isUpload || isImport) && <input ref={fileInput} className="visually-hidden" type="file" accept={isUpload ? 'image/jpeg,image/png,image/webp' : '.csv,.xlsx,.xls'} onChange={event => { void onFile(event.target.files?.[0]); event.currentTarget.value = '' }} />}
      {loadError && <p className="backend-error" role="alert">{loadError}</p>}
      {loading && <p className="backend-loading" role="status">Loading your saved trades…</p>}

      {kind === 'analytics' && <div className="metric-grid analytics-metrics">
        <article className="metric-card"><div className="metric-top"><span>Net realized P&amp;L</span></div><strong className={totalPnl > 0 ? 'pnl-positive' : totalPnl < 0 ? 'pnl-negative' : ''}>{new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR'}).format(totalPnl)}</strong><div className="metric-foot">Closed trades only</div></article>
        <article className="metric-card"><div className="metric-top"><span>Closed trades</span></div><strong>{closed.length}</strong><div className="metric-foot">Open trades excluded</div></article>
        <article className="metric-card"><div className="metric-top"><span>Wins / losses</span></div><strong>{wins} / {lossCount}</strong><div className="metric-foot">Based on net P&amp;L</div></article>
        <article className="metric-card"><div className="metric-top"><span>Win rate</span></div><strong>{closed.length ? `${Math.round(wins / closed.length * 100)}%` : '—'}</strong><div className="metric-foot">No estimate without closed trades</div></article>
      </div>}

      <section className="panel data-panel">
        <div className="data-toolbar">
          <label className="table-search"><Search size={16} /><input value={query} onChange={event => setQuery(event.target.value)} placeholder={`Search ${data.title.toLowerCase()}...`} /></label>
          {(isUpload || isImport) && <span className="file-name">{fileName}</span>}
        </div>
        {isUpload ? (
          <div className="upload-review">
            {!ocrText && !busy && <div className="upload-zone"><div className="upload-icon"><Upload size={25} /></div><h3>Choose a trading screenshot</h3><p>JPG, PNG or WEBP. OCR output is for review only.</p><button className="secondary-button" onClick={() => fileInput.current?.click()}><Upload size={15} /> Browse images</button></div>}
            {busy && <div className="table-empty"><span className="loader" /> <h3>Reading screenshot…</h3><p>OCR may take a little while for large images.</p></div>}
            {ocrText && <div className="ocr-review"><div><h3>Review extracted text</h3><p>Nothing is saved as a financial record automatically. Check the screenshot, then enter confirmed details.</p></div><pre>{ocrText}</pre><div className="ocr-actions"><button className="secondary-button" onClick={() => { setOcrText(''); setFileName('') }}>Discard text</button><button className="primary-button compact" onClick={() => setAdding(true)}>Enter verified trade details</button></div></div>}
          </div>
        ) : isImport ? (
          <div className="import-review">
            {!preview.length && !busy && <div className="upload-zone"><div className="upload-icon"><FileSpreadsheet size={25} /></div><h3>Choose a CSV or Excel trade file</h3><p>Rows are previewed and checked before any trades are added.</p><button className="secondary-button" onClick={() => fileInput.current?.click()}><Upload size={15} /> Browse files</button></div>}
            {busy && <div className="table-empty"><span className="loader" /><h3>Reading {fileName}</h3></div>}
            {preview.length > 0 && <div className="preview-wrap"><div className="preview-head"><div><strong>{fileName}</strong><span>Previewing {Math.min(preview.length, 10)} of {preview.length} rows</span></div><button className="primary-button compact" disabled={busy} onClick={() => { void importPreview() }}>{busy ? 'Importing…' : 'Validate & import'}</button></div><div className="table-scroll"><table><thead><tr>{Object.keys(preview[0]).map(key => <th key={key}>{key}</th>)}</tr></thead><tbody>{preview.slice(0, 10).map((row, index) => <tr key={index}>{Object.values(row).map((value, cell) => <td key={cell}>{value instanceof Date ? format(value, 'yyyy-MM-dd') : String(value)}</td>)}</tr>)}</tbody></table></div></div>}
          </div>
        ) : kind === 'settings' ? (
          <div className="settings-content"><div><strong>Storage mode</strong><p>{cloudStorage ? 'Shared Supabase workspace · opened with the shared PIN.' : 'Enter the shared PIN to load cloud records.'}</p></div><div><strong>Workspace access</strong><p>Anyone with the shared PIN can view, add, update, and delete every trade in this workspace.</p></div>{session && <div><strong>Change shared PIN</strong><p>Changing it updates the PIN for everyone who uses this workspace.</p><form className="form-grid" onSubmit={event => { void changeSharedPin(event) }}><label className="full-width">New PIN (8–32 digits)<input type="password" inputMode="numeric" pattern="[0-9]{8,32}" minLength={8} maxLength={32} autoComplete="new-password" value={newPin} onChange={event => setNewPin(event.target.value)} required /></label><button className="primary-button compact" type="submit" disabled={pinBusy}>{pinBusy ? 'Updating…' : 'Update shared PIN'}</button></form>{pinMessage && <p className="success-message" role="status">{pinMessage}</p>}</div>}</div>
        ) : kind === 'investments' ? (
          <div className="table-scroll"><table><thead><tr><th>Date</th><th>Symbol</th><th>Quantity</th><th>Buy price</th><th>Cost</th><th>Source</th></tr></thead><tbody>{filtered.filter(trade => trade.side === 'BUY').map(trade => <tr key={trade.id}><td>{trade.tradeDate}</td><td>{trade.symbol}</td><td>{trade.quantity}</td><td>₹{trade.entryPrice.toFixed(2)}</td><td>₹{(trade.quantity * trade.entryPrice + trade.charges).toFixed(2)}</td><td>{trade.source ?? 'MANUAL'}</td></tr>)}</tbody></table>{!filtered.some(trade => trade.side === 'BUY') && <Empty title="No buy transactions yet" detail="Add a trade to see investment entries here." />}</div>
        ) : kind === 'holdings' || kind === 'allocation' ? (
          <div className="table-scroll"><table><thead><tr><th>Symbol</th><th>Open quantity</th><th>Average buy price</th><th>Invested cost</th><th>Market value</th></tr></thead><tbody>{holdings.map(item => <tr key={item.symbol}><td>{item.symbol}</td><td>{item.quantity}</td><td>₹{item.averageCost.toFixed(2)}</td><td>₹{(item.quantity * item.averageCost).toFixed(2)}</td><td>Unavailable — no live price</td></tr>)}</tbody></table>{!holdings.length && <Empty title="No open holdings" detail="Open quantities are derived from recorded buys and sells." />}</div>
        ) : (
          <div className="table-scroll"><table><thead><tr><th>Date</th><th>Symbol</th><th>Side</th><th>Quantity</th><th>Entry</th><th>Exit</th><th>Net P&amp;L</th><th>Source</th>{kind === 'transactions' && <th>Action</th>}</tr></thead><tbody>{filtered.map(trade => { const pnl = realizedPnl(trade); return <tr key={trade.id}><td>{trade.tradeDate}</td><td>{trade.symbol}</td><td><span className={`side-pill ${trade.side.toLowerCase()}`}>{trade.side}</span></td><td>{trade.quantity}</td><td>₹{trade.entryPrice.toFixed(2)}</td><td>{trade.exitPrice === undefined ? 'Open' : `₹${trade.exitPrice.toFixed(2)}`}</td><td className={pnl === null ? '' : pnl >= 0 ? 'pnl-positive' : 'pnl-negative'}>{pnl === null ? '—' : `₹${pnl.toFixed(2)}`}</td><td>{trade.source ?? 'MANUAL'}</td>{kind === 'transactions' && <td><button className="icon-button trade-delete-button" aria-label={`Delete ${trade.symbol} trade from ${trade.tradeDate}`} title="Delete trade" disabled={deletingTradeId !== null || loading} onClick={() => { void removeTrade(trade) }}><Trash2 size={15} /></button></td>}</tr> })}</tbody></table>{!filtered.length && <Empty title="No transactions yet" detail={query ? 'No entries match your search.' : 'Add a trade to begin building your trade history.'} />}</div>
        )}
      </section>
      {error && <div className={error.startsWith('Imported ') ? 'success-message' : 'form-error'} role="status">{error}</div>}
      <p className="local-data-note">{isUpload ? 'OCR text is not trusted as a trade until you review and manually enter the details.' : isImport ? 'Imports use a best-effort column-name match. Review validation results; duplicate and invalid rows are skipped.' : cloudStorage ? 'Records shown here are shared with every verified workspace account.' : 'Sign in to load shared records. Market value is not calculated without an actual market quote.'}</p>
      {adding && <TradeEntryModal onClose={() => setAdding(false)} />}
    </div>
  )
}

function Empty({ title, detail }: { title: string; detail: string }) {
  return <div className="table-empty"><FileSpreadsheet size={26} /><h3>{title}</h3><p>{detail}</p></div>
}
