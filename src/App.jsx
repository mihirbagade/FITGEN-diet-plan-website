import { Routes, Route } from 'react-router-dom'
import Layout from './components/Layout.jsx'
import ProtectedRoute from './components/ProtectedRoute.jsx'
import ThemeSync from './components/ThemeSync.jsx'
import Landing from './pages/Landing.jsx'
import Login from './pages/Login.jsx'
import AuthCallback from './pages/AuthCallback.jsx'
import Dashboard from './pages/Dashboard.jsx'
import Assessment from './pages/Assessment.jsx'
import GenerateReport from './pages/GenerateReport.jsx'
import Report from './pages/Report.jsx'
import Plans from './pages/Plans.jsx'
import Compare from './pages/Compare.jsx'
import Settings from './pages/Settings.jsx'
import Assistant from './pages/Assistant.jsx'
import Feedback from './pages/Feedback.jsx'
import { Privacy, Terms } from './pages/Legal.jsx'
import NotFound from './pages/NotFound.jsx'
import './App.css'

export default function App() {
  return (
    <>
      <ThemeSync />
      <Routes>
        <Route element={<Layout />}>
          <Route path="/" element={<Landing />} />
          <Route path="/login" element={<Login />} />
          <Route path="/auth/callback" element={<AuthCallback />} />
          <Route path="/privacy" element={<Privacy />} />
          <Route path="/terms" element={<Terms />} />
          <Route path="/feedback" element={<Feedback />} />

          {/* Private routes: unauthenticated users are redirected to /login */}
          <Route element={<ProtectedRoute />}>
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/generate" element={<Assessment />} />
            <Route path="/generate-report" element={<GenerateReport />} />
            <Route path="/plans/:id" element={<Report />} />
            <Route path="/plans" element={<Plans />} />
            <Route path="/plans/compare" element={<Compare />} />
            <Route path="/assistant" element={<Assistant />} />
            <Route path="/profile" element={<Assessment />} />
            <Route path="/settings" element={<Settings />} />
          </Route>

          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </>
  )
}
