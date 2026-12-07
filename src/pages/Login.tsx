import { useState, type FormEvent } from 'react'
import { ArrowRight, LockKeyhole, ShieldCheck } from 'lucide-react'
import { useAuth } from '../contexts/authStore'
import '../App.css'

export default function Login() {
  const { configured, signIn, sendPasswordReset, authError } = useAuth()
  const [userId, setUserId] = useState('strawberry')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  async function submit(event: FormEvent) {
    event.preventDefault()
    setError('')
    setMessage('')
    if (!configured) {
      setError('Configure Supabase and the owner email before signing in.')
      return
    }
    setBusy(true)
    try {
      await signIn(userId, password)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Sign-in failed.')
    } finally {
      setBusy(false)
    }
  }

  async function requestReset() {
    setError('')
    setMessage('')
    setBusy(true)
    try {
      await sendPasswordReset()
      setMessage('If the account exists, a password reset email has been sent.')
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not request a password reset.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="login-page">
      <div className="login-art">
        <div className="login-grid" />
        <div className="login-brand"><div className="brand-mark"><img src={`${import.meta.env.BASE_URL}strawberry-mark.png`} alt="" /></div><div><strong>STRAWBERRY</strong><small>TRADING DATA</small></div></div>
        <div className="login-quote">
          <span>PERSONAL FINANCIAL INTELLIGENCE</span>
          <h1>Track every trade.<br />Understand every move.</h1>
          <div className="security-line"><ShieldCheck size={17} /> Your records remain private and encrypted.</div>
        </div>
      </div>
      <div className="login-form-wrap">
        <form className="login-form" onSubmit={submit}>
          <div className="lock-icon"><LockKeyhole size={20} /></div>
          <h2>Sign in</h2>
          <p>Access your private trading data.</p>
          {!configured && <p className="auth-error" role="status">Login is unavailable until Supabase is configured.</p>}
          <label>User ID<input type="text" autoComplete="username" value={userId} onChange={(event) => setUserId(event.target.value)} placeholder="User ID" required /></label>
          <label>Password<input type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Password" required /></label>
          {(error || authError) && <p className="auth-error" role="alert">{error || authError}</p>}
          {message && <p className="auth-success" role="status">{message}</p>}
          <button className="primary-button" type="submit" disabled={busy}>{busy ? 'Please wait…' : 'Sign in'} <ArrowRight size={17} /></button>
          {configured && <button type="button" className="text-button reset-link" onClick={requestReset} disabled={busy}>Forgot password?</button>}
        </form>
      </div>
    </div>
  )
}
