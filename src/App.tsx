import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AppLayout } from './components/layout/AppLayout'
import Dashboard from './pages/Dashboard'
import Page from './pages/Page'
import CalendarPage from './pages/Calendar'
import { TradesProvider } from './contexts/TradesContext'
import { AuthProvider } from './contexts/AuthContext'
import { useAuth } from './contexts/authStore'
import Login from './pages/Login'

function MainApp() {
  return (
    <TradesProvider>
      <AppLayout>
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/investments" element={<Page kind="investments" />} />
          <Route path="/holdings" element={<Page kind="holdings" />} />
          <Route path="/transactions" element={<Page kind="transactions" />} />
          <Route path="/uploads" element={<Page kind="uploads" />} />
          <Route path="/imports" element={<Page kind="imports" />} />
          <Route path="/analytics" element={<Page kind="analytics" />} />
          <Route path="/calendar" element={<CalendarPage />} />
          <Route path="/allocation" element={<Page kind="allocation" />} />
          <Route path="/reports" element={<Page kind="reports" />} />
          <Route path="/settings" element={<Page kind="settings" />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AppLayout>
    </TradesProvider>
  )
}

function AppContent() {
  const { session, loading, configured, configurationError } = useAuth()
  if (configurationError) return <SetupRequired />
  if (!configured) return <Login />
  if (loading) return <div className="auth-loading">Checking your secure session…</div>
  if (!session) return <Login />
  return <MainApp />
}

function SetupRequired() {
  return <div className="auth-loading"><section className="panel auth-message"><h1>Supabase setup required</h1><p>Set the Supabase URL and publishable key, create the shared workspace Auth user with the PIN, and apply the database migrations.</p></section></div>
}

export default function App() {
  return (
    <BrowserRouter basename={import.meta.env.BASE_URL}>
      <AuthProvider>
        <Routes>
          <Route path="*" element={<AppContent />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  )
}
