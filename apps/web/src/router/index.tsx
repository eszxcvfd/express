import { createBrowserRouter, Navigate } from 'react-router-dom'
import { AppShell } from '../components/layout/AppShell'
import ModuleList from '../pages/ModuleList'
import Dashboard from '../pages/Dashboard'
import ModuleNotAvailable from '../pages/ModuleNotAvailable'
import LoginPage from '../pages/LoginPage'

/**
 * FR-015: Data-driven router.
 * We do not hardcode the 15 module slugs.
 * Instead, we use a catch-all route /modules/:slug which will eventually load the module component.
 * If a module slug is not recognized by the specific routes we build later, it falls back to ModuleNotAvailable.
 */

export const router: ReturnType<typeof createBrowserRouter> = createBrowserRouter([
  {
    path: '/dang-nhap',
    element: <LoginPage />,
  },
  {
    path: '/',
    element: <AppShell />,
    children: [
      {
        index: true,
        element: <Navigate to="/dashboard" replace />,
      },
      {
        path: 'dashboard',
        element: <Dashboard />,
      },
      {
        path: 'modules',
        element: <ModuleList />,
      },
      {
        path: 'modules/:slug',
        element: <ModuleNotAvailable />, // Fallback for all other modules in this phase
      },
      {
        path: 'settings',
        element: <ModuleNotAvailable />, // Placeholder for settings
      },
      {
        path: '*',
        element: <ModuleNotAvailable />, // FR-017: Catch-all for non-existent routes
      },
    ],
  },
])
