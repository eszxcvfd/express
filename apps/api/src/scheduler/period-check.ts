import { checkAndSendPendingOrders } from '../services/purchase-order.service'

export async function runPeriodCheck() {
  return checkAndSendPendingOrders()
}

let intervalHandle: ReturnType<typeof setInterval> | null = null

export function startScheduler(intervalMs = 5 * 60 * 1000) {
  if (process.env.NODE_ENV === 'test') return
  if (intervalHandle) return
  intervalHandle = setInterval(() => {
    runPeriodCheck().catch((err: any) => {
      console.error('Scheduler error:', err)
    })
  }, intervalMs)
  console.log('Scheduler started: period-check every %dms', intervalMs)
}

export function stopScheduler() {
  if (intervalHandle) {
    clearInterval(intervalHandle)
    intervalHandle = null
  }
}
