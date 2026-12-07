import { useState, type FormEvent } from 'react'
import { X } from 'lucide-react'
import { useTrades } from '../../contexts/tradesStore'

type Props = { initialDate?: string; onClose: () => void }
const today = new Date().toLocaleDateString('en-CA')

export function TradeEntryModal({ initialDate, onClose }: Props) {
  const { addTrade } = useTrades()
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    const formData = new FormData(event.currentTarget)
    const symbol = String(formData.get('symbol')).trim().toUpperCase()
    const quantity = Number(formData.get('quantity'))
    const entryPrice = Number(formData.get('entryPrice'))
    const exitInput = String(formData.get('exitPrice')).trim()
    const charges = Number(formData.get('charges') || 0)
    const tradeDate = String(formData.get('tradeDate'))
    if (!symbol || !Number.isFinite(quantity) || quantity <= 0 || !Number.isFinite(entryPrice) || entryPrice <= 0 || !tradeDate || charges < 0) {
      setError('Enter a symbol, positive quantity and entry price, a date, and valid charges.')
      return
    }
    const exitPrice = exitInput ? Number(exitInput) : undefined
    if (exitPrice !== undefined && (!Number.isFinite(exitPrice) || exitPrice <= 0)) {
      setError('Exit price must be greater than zero, or leave it blank for an open trade.')
      return
    }
    setSaving(true)
    try {
      await addTrade({
        symbol,
        side: formData.get('side') === 'SELL' ? 'SELL' : 'BUY',
        quantity,
        entryPrice,
        exitPrice,
        charges,
        tradeDate,
        notes: String(formData.get('notes') || '').trim(),
      })
      onClose()
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not save this trade.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) onClose() }}>
      <form className="trade-modal" onSubmit={submit}>
        <div className="modal-heading"><div><span className="eyebrow">TRADE DETAILS</span><h2>Add trade</h2></div><button type="button" className="icon-button" onClick={onClose} aria-label="Close"><X size={18}/></button></div>
        <div className="form-grid">
          <label>Symbol<input name="symbol" placeholder="e.g. RELIANCE" required /></label>
          <label>Side<select name="side"><option value="BUY">Buy</option><option value="SELL">Sell</option></select></label>
          <label>Quantity<input name="quantity" type="number" step="any" min="0.000001" required /></label>
          <label>Entry price (₹)<input name="entryPrice" type="number" step="any" min="0.01" required /></label>
          <label>Exit price (₹)<input name="exitPrice" type="number" step="any" min="0.01" placeholder="Blank if still open" /></label>
          <label>Charges (₹)<input name="charges" type="number" step="any" min="0" defaultValue="0" /></label>
          <label className="full-width">Trade date<input name="tradeDate" type="date" defaultValue={initialDate ?? today} required /></label>
          <label className="full-width">Notes (optional)<textarea name="notes" rows={2} placeholder="Strategy or notes" /></label>
        </div>
        {error && <p className="form-error" role="alert">{error}</p>}
        <div className="modal-actions"><span>{saving ? 'Saving securely…' : 'Private trade record'}</span><button type="button" className="secondary-button" onClick={onClose} disabled={saving}>Cancel</button><button type="submit" className="primary-button compact" disabled={saving}>{saving ? 'Saving…' : 'Save trade'}</button></div>
      </form>
    </div>
  )
}
