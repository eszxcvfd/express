import React, { lazy, Suspense } from 'react'
import { createBrowserRouter, Navigate } from 'react-router-dom'
import { AppShell } from '../components/layout/AppShell'
const ModuleList = lazy(() => import('../pages/ModuleList'))
const ModuleDetail = lazy(() => import('../pages/ModuleDetail'))
const Dashboard = lazy(() => import('../pages/Dashboard'))
const ModuleNotAvailable = lazy(() => import('../pages/ModuleNotAvailable'))
const UserManagement = lazy(() => import('../pages/UserManagementPage'))
const AuditLog = lazy(() => import('../pages/AuditLogPage'))
const PurchaseOrderList = lazy(() => import('../pages/PurchaseOrderListPage'))
const ImportPlanList = lazy(() => import('../pages/ImportPlanListPage'))
const ImportRequestList = lazy(() => import('../pages/ImportRequestListPage'))
const GoodsReceiptListPage = lazy(() => import('../pages/GoodsReceiptListPage'))
const GoodsReceiptDetailPage = lazy(() => import('../pages/GoodsReceiptDetailPage'))
const SupplierPortal = lazy(() => import('../pages/SupplierPortalPage'))
import LoginPage from '../pages/LoginPage'
import PrivateRoute from '../components/PrivateRoute'

export const router: ReturnType<typeof createBrowserRouter> = createBrowserRouter([
  {
    path: '/dang-nhap',
    element: <LoginPage />,
  },
  {
    path: '/',
    element: (
      <PrivateRoute>
        <AppShell />
      </PrivateRoute>
    ),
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
        path: 'users',
        element: (
          <PrivateRoute requiredRoles={['system_administrator']}>
            <Suspense fallback={<div className="h-full w-full animate-pulse bg-slate-50 rounded-xl" />}>
              <UserManagement />
            </Suspense>
          </PrivateRoute>
        ),
      },
      {
        path: 'audit-logs',
        element: (
          <PrivateRoute requiredRoles={['system_administrator', 'hr_manager', 'warehouse_director']}>
            <Suspense fallback={<div className="h-full w-full animate-pulse bg-slate-50 rounded-xl" />}>
              <AuditLog />
            </Suspense>
          </PrivateRoute>
        ),
      },
      {
        path: 'import-plans',
        element: (
          <PrivateRoute requiredRoles={['quality_management_staff', 'accounting_staff', 'system_administrator']}>
            <Suspense fallback={<div className="h-full w-full animate-pulse bg-slate-50 rounded-xl" />}>
              <ImportPlanList />
            </Suspense>
          </PrivateRoute>
        ),
      },
      {
        path: 'import-requests',
        element: (
          <PrivateRoute requiredRoles={['warehouse_director', 'system_administrator']}>
            <Suspense fallback={<div className="h-full w-full animate-pulse bg-slate-50 rounded-xl" />}>
              <ImportRequestList />
            </Suspense>
          </PrivateRoute>
        ),
      },
      {
        path: 'purchase-orders',
        element: (
          <PrivateRoute requiredRoles={['accounting_staff', 'warehouse_director', 'system_administrator']}>
            <Suspense fallback={<div className="h-full w-full animate-pulse bg-slate-50 rounded-xl" />}>
              <PurchaseOrderList />
            </Suspense>
          </PrivateRoute>
        ),
      },
      {
        path: 'goods-receipts',
        element: (
          <PrivateRoute requiredRoles={['quality_management_staff', 'warehouse_director', 'warehouse_operator', 'system_administrator']}>
            <Suspense fallback={<div className="h-full w-full animate-pulse bg-slate-50 rounded-xl" />}>
              <GoodsReceiptListPage />
            </Suspense>
          </PrivateRoute>
        ),
      },
      {
        path: 'goods-receipts/:id',
        element: (
          <PrivateRoute requiredRoles={['quality_management_staff', 'warehouse_director', 'warehouse_operator', 'system_administrator']}>
            <Suspense fallback={<div className="h-full w-full animate-pulse bg-slate-50 rounded-xl" />}>
              <GoodsReceiptDetailPage />
            </Suspense>
          </PrivateRoute>
        ),
      },
      {
        path: 'supplier-portal',
        element: (
          <PrivateRoute requiredRoles={['supplier_portal']}>
            <Suspense fallback={<div className="h-full w-full animate-pulse bg-slate-50 rounded-xl" />}>
              <SupplierPortal />
            </Suspense>
          </PrivateRoute>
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
], {
  future: {
    v7_startTransition: true,
    v7_relativeSplatPath: true,
  },
})

