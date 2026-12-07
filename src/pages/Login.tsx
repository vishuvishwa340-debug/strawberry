import { useState, type FormEvent } from 'react'
import { ArrowRight, LockKeyhole, ShieldCheck } from 'lucide-react'
import { useAuth } from '../contexts/authStore'
import { readLegacyTrades } from '../lib/legacyTrades'
import { exportTrades } from '../lib/tradeExport'
import '../App.css'

export default function Login() {
  const { configured, signIn, authError } = useAuth()
  const [pin, setPin] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  async function submit(event: FormEvent) {
    event.preventDefault()
    setError('')
    setMessage('')
    if (!configured) {
      setError('Configure Supabase before signing in or creating an account.')
      return
    }
    if (!/^\d{8,32}$/.test(pin)) {
      setError('PINs must contain 8 to 32 digits.')
      return
    }
    setBusy(true)
    try {
      await signIn(pin)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not open the shared workspace.')
    } finally {
      setBusy(false)
    }
  }

  function exportPreviousTrades() {
    setError('')
    setMessage('')
    try {
      const trades = readLegacyTrades()
      if (!trades.length) {
        setMessage('No locally saved trades were found in this browser.')
        return
      }
      exportTrades(trades, 'strawberry-local-trades.csv')
      setMessage(`Downloaded ${trades.length} locally saved trade(s). Import this CSV after opening the workspace.`)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not export locally saved trades.')
    }
  }

  return (
    <div className="login-page">
      <div className="login-art">
        <div className="login-grid" />
        <div className="login-brand"><div className="brand-mark"><img src={`${import.meta.env.BASE_URL}strawberry-mark.png`} alt="" /></div><div><strong>STRAWBERRY</strong><small>TRADING DATA</small></div></div>
        <div className="login-quote">
          <span>SHARED TRADING WORKSPACE</span>
          <h1>Track every trade.<br />Understand every move.</h1>
          <div className="security-line"><ShieldCheck size={17} /> Sign in to load the latest shared records.</div>
        </div>
      </div>
      <div className="login-form-wrap">
        <form className="login-form" onSubmit={submit}>
          <div className="lock-icon"><LockKeyhole size={20} /></div>
          <h2>Open shared workspace</h2>
          <p>Enter the shared PIN. No email or individual account is needed.</p>
          <p className="auth-warning" role="note">Anyone with this PIN can view, change, or delete every trade.</p>
          {!configured && <p className="auth-error" role="status">Login is unavailable until Supabase is configured.</p>}
          <label>Shared PIN (8–32 digits)<input type="password" inputMode="numeric" pattern="[0-9]{8,32}" minLength={8} maxLength={32} autoComplete="current-password" value={pin} onChange={(event) => setPin(event.target.value)} placeholder="Enter the shared PIN" required /></label>
          {(error || authError) && <p className="auth-error" role="alert">{error || authError}</p>}
          {message && <p className="auth-success" role="status">{message}</p>}
          <button className="primary-button" type="submit" disabled={busy || !configured}>{busy ? 'Opening…' : 'Open workspace'} <ArrowRight size={17} /></button>
          <button type="button" className="text-button reset-link" onClick={exportPreviousTrades}>Download previous local trades</button>
        </form>
      </div>
    </div>
  )
}
