import React from 'react'
import * as Popover from '@radix-ui/react-popover'
import { Bell, CheckCircle, AlertTriangle, XCircle, Info, X } from 'lucide-react'
import { useNotifications } from '../../hooks/useNotifications'
import { cn } from '../../lib/utils'
import { useTranslation } from 'react-i18next'

export const NotificationBell: React.FC = () => {
  const { data, isLoading } = useNotifications()
  const { t } = useTranslation()

  const notifications = data?.notifications || []
  const unreadCount = data?.unreadCount || 0

  return (
    <Popover.Root>
      <Popover.Trigger asChild>
        <button className="relative p-2 rounded-full hover:bg-slate-100 transition-colors text-slate-600">
          <Bell size={24} />
          {unreadCount > 0 && (
            <span className="absolute top-1.5 right-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-red-600 text-[10px] font-bold text-white ring-2 ring-white">
              {unreadCount > 9 ? '9+' : unreadCount}
            </span>
          )}
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          className="z-50 w-80 rounded-lg border border-slate-200 bg-white p-0 shadow-xl animate-in fade-in zoom-in-95"
          sideOffset={8}
          align="end"
        >
          <div className="flex items-center justify-between border-b border-slate-100 p-4">
            <h3 className="font-semibold text-slate-900">{t('nav.notifications')}</h3>
            <button className="text-xs text-blue-600 hover:underline font-medium">
              {t('notification.mark_all_read', 'Đánh dấu tất cả là đã đọc')}
            </button>
          </div>

          <div className="max-h-[400px] overflow-y-auto">
            {isLoading ? (
              <div className="p-8 flex justify-center">
                <div className="w-6 h-6 border-2 border-slate-200 border-t-blue-600 rounded-full animate-spin" />
              </div>
            ) : notifications.length === 0 ? (
              <div className="p-8 text-center text-slate-500 text-sm">
                {t('notification.no_notifications', 'Không có thông báo nào')}
              </div>
            ) : (
              <div className="divide-y divide-slate-50">
                {notifications.slice(0, 5).map((notification) => (
                  <div key={notification.id} className="p-4 hover:bg-slate-50 transition-colors flex gap-3 group relative">
                    <NotificationIcon severity={notification.severity} />
                    <div className="flex-1 space-y-1">
                      <p className="text-sm font-semibold text-slate-900 leading-tight">
                        {notification.title}
                      </p>
                      <p className="text-xs text-slate-600 line-clamp-2">
                        {notification.message}
                      </p>
                      <p className="text-[10px] text-slate-400">
                        {new Date(notification.createdAt).toLocaleString('vi-VN')}
                      </p>
                    </div>
                    <button className="opacity-0 group-hover:opacity-100 p-1 hover:bg-slate-200 rounded transition-all">
                      <X size={14} className="text-slate-400" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="border-t border-slate-100 p-2 text-center">
            <button className="w-full py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 rounded transition-colors">
              {t('notification.view_all', 'Xem tất cả thông báo')}
            </button>
          </div>
          <Popover.Arrow className="fill-white" />
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}

const NotificationIcon: React.FC<{ severity: string }> = ({ severity }) => {
  switch (severity) {
    case 'success':
      return <CheckCircle className="text-green-500 shrink-0" size={18} />
      break;
    case 'warning':
      return <AlertTriangle className="text-amber-500 shrink-0" size={18} />
      break;
    case 'error':
      return <XCircle className="text-red-500 shrink-0" size={18} />
      break;
    default:
      return <Info className="text-blue-500 shrink-0" size={18} />
      break;
  }
}
