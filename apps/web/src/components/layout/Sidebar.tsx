import React from 'react'
import { NavLink } from 'react-router-dom'
import { useModules } from '../../hooks/useModules'
import { useUIStore } from '../../stores/ui.store'
import { 
  LayoutDashboard, 
  Settings, 
  Package, 
  ShoppingCart, 
  Truck, 
  Download, 
  MapPin, 
  Users, 
  History,
  Box,
  Factory,
  ChevronLeft,
  ChevronRight,
  HelpCircle,
  ClipboardList,
  FileCheck,
  PackageCheck,
} from 'lucide-react'
import { cn } from '../../lib/utils'
import { useTranslation } from 'react-i18next'
import * as Tooltip from '@radix-ui/react-tooltip'

const iconMap: Record<string, React.ElementType> = {
  'dashboard': LayoutDashboard,
  'modules': Settings,
  'inventory': Package,
  'orders': ShoppingCart,
  'shipping': Truck,
  'receiving': Download,
  'locations': MapPin,
  'users': Users,
  'audit': History,
  'products': Box,
  'suppliers': Factory,
  'customers': Users,
}

import { useAuthStore } from '../../stores/auth.store'

export const Sidebar: React.FC = () => {
  const { data: modules, isLoading } = useModules()
  const { sidebarOpen, toggleSidebar } = useUIStore()
  const user = useAuthStore((state) => state.user)
  const { t } = useTranslation()

    const canViewUsers = user?.role && ['system_administrator', 'hr_manager'].includes(user.role)
    const canViewAudit = user?.role && ['system_administrator', 'hr_manager', 'warehouse_director'].includes(user.role)
    const canViewImportPlans = user?.role && ['quality_management_staff', 'accounting_staff', 'system_administrator'].includes(user.role)
    const canViewImportRequests = user?.role && ['warehouse_director', 'system_administrator'].includes(user.role)
    const canViewPurchaseOrders = user?.role && ['accounting_staff', 'warehouse_director', 'system_administrator'].includes(user.role)
    const canViewGoodsReceipts = user?.role && ['quality_management_staff', 'warehouse_director', 'warehouse_operator', 'system_administrator'].includes(user.role)
    const isSupplier = user?.role === 'supplier_portal'

        return (
          <aside 
            className={cn(
              "flex flex-col bg-slate-900 text-slate-300 transition-all duration-300 ease-in-out border-r border-slate-800",
              sidebarOpen ? "w-64" : "w-20"
            )}
          >
            <div className="flex items-center justify-between p-4 h-16 border-b border-slate-800">
              {sidebarOpen && (
                <span className="text-xl font-bold text-white truncate">SPX Express</span>
              )}
              <button 
                onClick={toggleSidebar}
                aria-label={sidebarOpen ? 'Thu gọn menu' : 'Mở rộng menu'}
                aria-expanded={sidebarOpen}
                className="p-2 rounded-md hover:bg-slate-800 transition-colors ml-auto"
              >
                {sidebarOpen ? <ChevronLeft size={20} /> : <ChevronRight size={20} />}
              </button>
            </div>

            <nav aria-label="Menu điều hướng" className="flex-1 overflow-y-auto py-4 space-y-1 px-3">
              <NavItem 
                to="/dashboard" 
                icon={LayoutDashboard} 
                label={t('nav.dashboard')} 
                collapsed={!sidebarOpen} 
              />
              
              {isLoading ? (
                <div className="py-4 flex justify-center">
                  <div className="w-5 h-5 border-2 border-slate-600 border-t-white rounded-full animate-spin" />
                </div>
              ) : (
                modules?.map((module) => (
                  <NavItem 
                    key={module.id}
                    to={module.routePath}
                    icon={iconMap[module.slug] || HelpCircle}
                    label={module.displayNameVi}
                    collapsed={!sidebarOpen}
                    disabled={!module.enabled}
                    comingSoon={!module.enabled}
                  />
                ))
              )}

              {isSupplier && (
                <div className="pt-4 mt-4 border-t border-slate-800 space-y-1">
                  <div className={cn("px-3 mb-2 text-[10px] uppercase font-bold tracking-wider text-slate-500", !sidebarOpen && "sr-only")}>
                    Nhà cung cấp
                  </div>
                  <NavItem 
                    to="/supplier-portal" 
                    icon={Package} 
                    label="Cổng thông tin NCC" 
                    collapsed={!sidebarOpen} 
                  />
                </div>
              )}

              {(canViewUsers || canViewAudit) && (
                <div className="pt-4 mt-4 border-t border-slate-800 space-y-1">
                  <div className={cn("px-3 mb-2 text-[10px] uppercase font-bold tracking-wider text-slate-500", !sidebarOpen && "sr-only")}>
                    Quản trị hệ thống
                  </div>
                  {canViewUsers && (
                    <NavItem 
                      to="/users" 
                      icon={Users} 
                      label="Người dùng" 
                      collapsed={!sidebarOpen} 
                    />
                  )}
                  {canViewAudit && (
                    <NavItem 
                      to="/audit-logs" 
                      icon={History} 
                      label="Nhật ký" 
                      collapsed={!sidebarOpen} 
                    />
                  )}
                </div>
              )}
              {canViewImportPlans && (
                <div className="pt-4 mt-4 border-t border-slate-800 space-y-1">
                  <div className={cn("px-3 mb-2 text-[10px] uppercase font-bold tracking-wider text-slate-500", !sidebarOpen && "sr-only")}>
                    Đặt hàng
                  </div>
                  {canViewImportPlans && (
                    <NavItem
                      to="/import-plans"
                      icon={ClipboardList}
                      label="Kế hoạch đặt hàng"
                      collapsed={!sidebarOpen}
                    />
                  )}
                  {canViewImportRequests && (
                    <NavItem
                      to="/import-requests"
                      icon={FileCheck}
                      label="Phiếu yêu cầu đặt hàng"
                      collapsed={!sidebarOpen}
                    />
                  )}
                  {canViewPurchaseOrders && (
                    <NavItem
                      to="/purchase-orders"
                      icon={ShoppingCart}
                      label="Đơn hàng mua"
                      collapsed={!sidebarOpen}
                    />
                  )}
                </div>
              )}
              {canViewGoodsReceipts && (
                <div className="pt-4 mt-4 border-t border-slate-800 space-y-1">
                  <div className={cn("px-3 mb-2 text-[10px] uppercase font-bold tracking-wider text-slate-500", !sidebarOpen && "sr-only")}>
                    Nhà kho
                  </div>
                  <NavItem
                    to="/goods-receipts"
                    icon={PackageCheck}
                    label="Nhập kho"
                    collapsed={!sidebarOpen}
                  />
                </div>
              )}
            </nav>

      <div className="p-4 border-t border-slate-800">
        <NavItem 
          to="/settings" 
          icon={Settings} 
          label={t('nav.settings')} 
          collapsed={!sidebarOpen} 
        />
      </div>
    </aside>
  )
}

interface NavItemProps {
  to: string
  icon: React.ElementType
  label: string
  collapsed: boolean
  disabled?: boolean
  comingSoon?: boolean
}

const NavItem: React.FC<NavItemProps> = ({ to, icon: Icon, label, collapsed, disabled, comingSoon }) => {
  const { t } = useTranslation()
  
  const content = (
    <NavLink
      to={disabled ? "#" : to}
      aria-label={label}
      aria-disabled={disabled || undefined}
      className={({ isActive }) => cn(
        "flex items-center gap-3 px-3 py-2 rounded-md transition-all duration-200 group relative",
        isActive && !disabled ? "bg-blue-600 text-white" : "hover:bg-slate-800",
        disabled && "opacity-50 cursor-not-allowed",
        collapsed && "justify-center px-2"
      )}
      onClick={(e) => disabled && e.preventDefault()}
    >
      <Icon size={22} className={cn("shrink-0", !collapsed && "group-hover:scale-110 transition-transform")} />
      {!collapsed && (
        <span className="truncate flex-1 font-medium">{label}</span>
      )}
      {comingSoon && !collapsed && (
        <span className="text-[10px] bg-slate-700 text-slate-400 px-1.5 py-0.5 rounded uppercase font-bold">
          {t('comingSoon')}
        </span>
      )}
    </NavLink>
  )

  if (collapsed) {
    return (
      <Tooltip.Provider delayDuration={0}>
        <Tooltip.Root>
          <Tooltip.Trigger asChild>
            {content}
          </Tooltip.Trigger>
          <Tooltip.Portal>
            <Tooltip.Content
              side="right"
              sideOffset={10}
              className="z-50 bg-slate-800 text-white px-3 py-1.5 rounded shadow-lg text-sm font-medium animate-in fade-in zoom-in-95"
            >
              {label} {comingSoon && `(${t('comingSoon')})`}
              <Tooltip.Arrow className="fill-slate-800" />
            </Tooltip.Content>
          </Tooltip.Portal>
        </Tooltip.Root>
      </Tooltip.Provider>
    )
  }

  return content
}
