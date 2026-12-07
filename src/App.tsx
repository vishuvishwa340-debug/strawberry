import { HashRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AppLayout } from './components/layout/AppLayout'
import Dashboard from './pages/Dashboard'
import Page from './pages/Page'
import CalendarPage from './pages/Calendar'
import { TradesProvider } from './contexts/TradesContext'
import { AuthProvider } from './contexts/AuthContext'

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

export default function App() {
  return (
    <HashRouter>
      <AuthProvider>
        <MainApp />
      </AuthProvider>
    </HashRouter>
  )
}
