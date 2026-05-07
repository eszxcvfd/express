import React from 'react'
import { Outlet } from 'react-router-dom'
import { Sidebar } from './Sidebar'
import { TopBar } from './TopBar'
import { Toaster } from '../ui/Toaster'

export const AppShell: React.FC = () => {
  return (
    <div className="flex h-screen w-full bg-slate-50 overflow-hidden">
      <Sidebar />
      <div className="flex flex-col flex-1 min-w-0">
        <TopBar />
        <main className="flex-1 overflow-y-auto p-6">
          <React.Suspense fallback={<div className="h-full w-full animate-pulse bg-slate-100 rounded-xl" />}>
            <Outlet />
          </React.Suspense>
        </main>
      </div>
      <Toaster />
    </div>
  )
}
