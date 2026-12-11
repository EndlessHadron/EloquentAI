import { BrowserRouter, Route, Routes } from 'react-router'
import { Layout } from './components/Layout'
import { ClientDetail } from './pages/ClientDetail'
import { Dashboard } from './pages/Dashboard'
import { ClientsProvider } from './state/ClientsContext'

export function App() {
  return (
    <ClientsProvider>
      <BrowserRouter>
        <Layout>
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/user/:id" element={<ClientDetail />} />
            {/* Unknown paths show the sidebar with no page content, as on the reference. Without
                this route, React Router 7 also logs a console warning that the reference does not. */}
            <Route path="*" element={null} />
          </Routes>
        </Layout>
      </BrowserRouter>
    </ClientsProvider>
  )
}
