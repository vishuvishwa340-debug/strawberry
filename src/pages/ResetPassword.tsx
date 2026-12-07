import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../contexts/authStore'
import '../App.css'

export default function ResetPassword() {
  const { configured, session, updatePassword } = useAuth()
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false)
  const [busy, setBusy] = useState(false)

  async function submit(event: FormEvent) {
    event.preventDefault()
    setError('')
    if (password.length < 8) {
      setError('Use at least 8 characters for the new password.')
      return
    }
    if (password !== confirm) {
      setError('The passwords do not match.')
      return
    }
    setBusy(true)
    try {
      await updatePassword(password)
      setSaved(true)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not update the password.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="reset-page">
      <form className="reset-form panel" onSubmit={submit}>
        <span className="eyebrow">ACCOUNT SECURITY</span>
        <h1>Set a new password</h1>
        {!configured ? <p>Configure Supabase to use password reset.</p>
          : saved ? <p>Password updated. <Link to="/">Continue to Strawberry</Link></p>
          : !session ? <p>Open the password reset link from your email to continue.</p>
          : <>
            <label>New password<input type="password" autoComplete="new-password" value={password} onChange={event => setPassword(event.target.value)} required /></label>
            <label>Confirm password<input type="password" autoComplete="new-password" value={confirm} onChange={event => setConfirm(event.target.value)} required /></label>
            {error && <p className="auth-error" role="alert">{error}</p>}
            <button type="submit" className="primary-button" disabled={busy}>{busy ? 'Saving…' : 'Update password'}</button>
          </>}
      </form>
    </div>
  )
}
