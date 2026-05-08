import React, { useEffect } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { useAuthStore } from '../stores/auth.store'
import { UserRole } from '@wms/shared'

interface PrivateRouteProps {
  children: React.ReactNode
  requiredRoles?: UserRole[]
}

const PrivateRoute: React.FC<PrivateRouteProps> = ({ children, requiredRoles }) => {
  const { isAuthenticated, user, restoreSession, accessToken } = useAuthStore()
  const location = useLocation()

  useEffect(() => {
    if (accessToken && !user) {
      restoreSession()
    }
  }, [accessToken, user, restoreSession])

  if (!accessToken) {
    return <Navigate to="/dang-nhap" state={{ from: location }} replace />
  }

  // If we have a token but user info is still loading (restoreSession in progress)
  if (accessToken && !user) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
      </div>
    )
  }

  if (requiredRoles && user && !requiredRoles.includes(user.role)) {
    return <Navigate to="/dashboard" replace />
  }

  return <>{children}</>
}

export default PrivateRoute
