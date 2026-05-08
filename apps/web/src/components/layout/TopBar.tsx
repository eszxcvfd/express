import React from 'react'
import { NotificationBell } from '../notifications/NotificationBell'
import { useAuthStore } from '../../stores/auth.store'
import { useLogout } from '../../hooks/useLogout'
import { LogOut, User, Menu } from 'lucide-react'
import { useUIStore } from '../../stores/ui.store'
import * as DropdownMenu from '@radix-ui/react-dropdown-menu'
import { useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'

export const TopBar: React.FC = () => {
  const user = useAuthStore((state) => state.user)
  const { mutate: logout } = useLogout()
  const { toggleSidebar, sidebarOpen } = useUIStore()
  const location = useLocation()
  const { t } = useTranslation()

  // Simple logic to get title from pathname
  const getPageTitle = () => {
    const path = location.pathname.split('/')[1]
    return t(`page.${path || 'dashboard'}`)
  }

  return (
    <header className="h-16 border-b border-slate-200 bg-white flex items-center justify-between px-6 sticky top-0 z-30">
      <div className="flex items-center gap-4">
        {!sidebarOpen && (
          <button 
            onClick={toggleSidebar}
            className="p-2 rounded-md hover:bg-slate-100 lg:hidden"
          >
            <Menu size={20} />
          </button>
        )}
        <h1 className="text-xl font-semibold text-slate-800">
          {getPageTitle()}
        </h1>
      </div>

      <div className="flex items-center gap-4">
        <NotificationBell />
        
        <div className="h-8 w-[1px] bg-slate-200 mx-2" />

        <DropdownMenu.Root>
          <DropdownMenu.Trigger asChild>
            <button className="flex items-center gap-3 p-1.5 rounded-full hover:bg-slate-100 transition-all outline-none group">
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-blue-100 text-blue-700 font-bold">
                {user?.fullName?.charAt(0).toUpperCase() || 'U'}
              </div>
              <div className="hidden sm:block text-left">
                <p className="text-sm font-semibold text-slate-900 leading-none">
                  {user?.fullName}
                </p>
                <p className="text-[10px] text-slate-500 mt-1">
                  Administrator
                </p>
              </div>
            </button>
          </DropdownMenu.Trigger>

          <DropdownMenu.Portal>
            <DropdownMenu.Content
              className="z-50 min-w-[180px] rounded-lg border border-slate-200 bg-white p-1 shadow-xl animate-in fade-in zoom-in-95"
              align="end"
              sideOffset={8}
            >
              <DropdownMenu.Item className="flex items-center gap-2 px-3 py-2 text-sm text-slate-700 hover:bg-slate-100 rounded cursor-pointer outline-none">
                <User size={16} />
                <span>{t('auth.profile', 'Thông tin cá nhân')}</span>
              </DropdownMenu.Item>
              
              <DropdownMenu.Separator className="h-[1px] bg-slate-100 my-1" />
              
              <DropdownMenu.Item 
                onSelect={() => logout()}
                className="flex items-center gap-2 px-3 py-2 text-sm text-red-600 hover:bg-red-50 rounded cursor-pointer outline-none"
              >
                <LogOut size={16} />
                <span>{t('auth.logout', 'Đăng xuất')}</span>
              </DropdownMenu.Item>
            </DropdownMenu.Content>
          </DropdownMenu.Portal>
        </DropdownMenu.Root>
      </div>
    </header>
  )
}
