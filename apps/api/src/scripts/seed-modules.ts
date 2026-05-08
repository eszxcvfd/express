import 'dotenv/config'
import { db } from '../db'
import { modules } from '../db/schema'

const MODULE_DATA = [
  { slug: 'users',        displayNameVi: 'Người dùng',          navOrder: 1,  routePath: '/users' },
  { slug: 'audit-logs',   displayNameVi: 'Nhật ký hệ thống',    navOrder: 2,  routePath: '/audit-logs' },
  { slug: 'products',     displayNameVi: 'Sản phẩm',            navOrder: 3,  routePath: '/products' },
  { slug: 'suppliers',    displayNameVi: 'Nhà cung cấp',        navOrder: 4,  routePath: '/suppliers' },
  { slug: 'warehouses',   displayNameVi: 'Kho hàng',            navOrder: 5,  routePath: '/warehouses' },
  { slug: 'import-plans', displayNameVi: 'Kế hoạch nhập hàng', navOrder: 6,  routePath: '/import-plans' },
  { slug: 'import-requests', displayNameVi: 'Yêu cầu nhập hàng', navOrder: 7, routePath: '/import-requests' },
  { slug: 'inventory',    displayNameVi: 'Tồn kho',             navOrder: 8,  routePath: '/inventory' },
]

async function main() {
  console.log('Seeding modules...')
  for (const m of MODULE_DATA) {
    await db.insert(modules).values({ ...m, enabled: 1 }).onConflictDoUpdate({
      target: modules.slug,
      set: { displayNameVi: m.displayNameVi, navOrder: m.navOrder, routePath: m.routePath, enabled: 1 },
    })
    console.log(`  ✓ ${m.slug}`)
  }
  console.log('Done.')
  process.exit(0)
}

main().catch((e) => { console.error(e); process.exit(1) })
