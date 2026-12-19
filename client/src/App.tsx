import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { Shell } from './components/Shell'
import { CheckEmail, ForgotPassword, Login, Register, ResetPassword, Verify } from './pages/Auth'
import { MonitorDetail } from './pages/MonitorDetail'
import { Monitors } from './pages/Monitors'
import { PublicStatus } from './pages/PublicStatus'
import { Settings } from './pages/Settings'

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/status/:slug" element={<PublicStatus />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/check-email" element={<CheckEmail />} />
        <Route path="/verify" element={<Verify />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/reset-password" element={<ResetPassword />} />
        <Route element={<Shell />}>
          <Route path="/" element={<Monitors />} />
          <Route path="/monitors/:id" element={<MonitorDetail />} />
          <Route path="/settings" element={<Settings />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  )
}
