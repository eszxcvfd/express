import React from 'react'
import { useAuthStore } from '../stores/auth.store'
import { useNavigate } from 'react-router-dom'

const LoginPage: React.FC = () => {
  const setAuth = useAuthStore((state) => state.setAuth)
  const navigate = useNavigate()

  const handleMockLogin = () => {
    setAuth('mock-token', { id: '1', name: 'Admin', email: 'admin@spx.vn' })
    navigate('/dashboard')
  }

  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-slate-100">
      <div className="bg-white p-8 rounded-xl shadow-lg w-full max-w-md text-center">
        <h1 className="text-2xl font-bold mb-6">SPX Express WMS</h1>
        <button 
          onClick={handleMockLogin}
          className="w-full bg-blue-600 text-white py-3 rounded-lg font-bold hover:bg-blue-700 transition-colors"
        >
          Mock Login (Admin)
        </button>
      </div>
    </div>
  )
}

export default LoginPage
