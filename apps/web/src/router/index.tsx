import React, { lazy, Suspense } from 'react'
import { createBrowserRouter, Navigate } from 'react-router-dom'
import { AppShell } from '../components/layout/AppShell'
const ModuleList = lazy(() => import('../pages/ModuleList'))
const ModuleDetail = lazy(() => import('../pages/ModuleDetail'))
const Dashboard = lazy(() => import('../pages/Dashboard'))
const ModuleNotAvailable = lazy(() => import('../pages/ModuleNotAvailable'))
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
        element: (
          <Suspense fallback={<div className="h-full w-full animate-pulse bg-slate-50 rounded-xl" />}>
            <Dashboard />
          </Suspense>
        ),
      },
      {
        path: 'modules',
        element: (
          <Suspense fallback={<div className="h-full w-full animate-pulse bg-slate-50 rounded-xl" />}>
            <ModuleList />
          </Suspense>
        ),
      },
      {
        path: 'modules/:slug',
        element: (
          <Suspense fallback={<div className="h-full w-full animate-pulse bg-slate-50 rounded-xl" />}>
            <ModuleDetail />
          </Suspense>
        ),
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
