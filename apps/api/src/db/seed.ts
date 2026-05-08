import 'dotenv/config'
import { db, bootstrap } from './index'
import { products, suppliers, warehouses, supplierProducts, documentStatuses, users } from './schema'
import { DOCUMENT_STATUSES } from '@wms/shared'
import bcrypt from 'bcryptjs'

async function seedProducts() {
  console.log('Seeding products...')
  const data = [
    { id: 'prod-001', name: 'Gạo Thơm ST25', sku: 'ST25-001', category: 'Lương thực', unit: 'kg', price: 18000 },
    { id: 'prod-002', name: 'Nước mắm Phú Quốc', sku: 'NM-PQ-002', category: 'Gia vị', unit: 'chai', price: 45000 },
    { id: 'prod-003', name: 'Dầu ăn Meizan', sku: 'DNM-MZ-003', category: 'Gia vị', unit: 'chai', price: 28000 },
    { id: 'prod-004', name: 'Đường trắng Biên Hòa', sku: 'DT-BH-004', category: 'Gia vị', unit: 'kg', price: 22000 },
    { id: 'prod-005', name: 'Bột ngọt Ajinomoto', sku: 'BN-AJN-005', category: 'Gia vị', unit: 'gói', price: 15000 },
    { id: 'prod-006', name: 'Nước tương Maggi', sku: 'NT-MG-006', category: 'Gia vị', unit: 'chai', price: 19000 },
    { id: 'prod-007', name: 'Bánh mì sandwich', sku: 'BM-SW-007', category: 'Bánh', unit: 'cái', price: 8000 },
    { id: 'prod-008', name: 'Sữa tươi Vinamilk', sku: 'ST-VNM-008', category: 'Sữa', unit: 'hộp', price: 7500 },
    { id: 'prod-009', name: 'Trứng gà sạch', sku: 'TGS-009', category: 'Thực phẩm', unit: 'vỉ', price: 35000 },
    { id: 'prod-010', name: 'Thịt heo ba chỉ', sku: 'THBC-010', category: 'Thịt', unit: 'kg', price: 120000 },
    { id: 'prod-011', name: 'Cá chép sống', sku: 'CCS-011', category: 'Hải sản', unit: 'kg', price: 80000 },
    { id: 'prod-012', name: 'Rau muống', sku: 'RM-012', category: 'Rau củ', unit: 'bó', price: 12000 },
    { id: 'prod-013', name: 'Cà chua bi', sku: 'CCB-013', category: 'Rau củ', unit: 'kg', price: 25000 },
    { id: 'prod-014', name: 'Khoai tây', sku: 'KT-014', category: 'Rau củ', unit: 'kg', price: 30000 },
    { id: 'prod-015', name: 'Hành tây', sku: 'HT-015', category: 'Rau củ', unit: 'kg', price: 28000 },
  ]
  for (const item of data) {
    await db.insert(products).values(item).onConflictDoNothing()
  }
}

async function seedSuppliers() {
  console.log('Seeding suppliers...')
  const data = [
    { id: 'sup-001', name: 'Công ty TNHH Lương thực Miền Nam', email: 'ltnm@example.com', phone: '0901234001', address: 'TP.HCM' },
    { id: 'sup-002', name: 'Công ty CP Gia vị Việt', email: 'cpgvv@example.com', phone: '0901234002', address: 'Hà Nội' },
    { id: 'sup-003', name: 'Công ty TNHH Thực phẩm Sạch', email: 'tpsch@example.com', phone: '0901234003', address: 'Đà Nẵng' },
    { id: 'sup-004', name: 'HTX Nông sản Đồng bằng', email: 'nsdb@example.com', phone: '0901234004', address: 'Cần Thơ' },
    { id: 'sup-005', name: 'Công ty TNHH Hải sản Tươi', email: 'hst@example.com', phone: '0901234005', address: 'Vũng Tàu' },
  ]
  for (const item of data) {
    await db.insert(suppliers).values(item).onConflictDoNothing()
  }
}

async function seedWarehouses() {
  console.log('Seeding warehouses...')
  const data = [
    { id: 'wh-001', name: 'Kho Trung Tâm', code: 'KTT', address: '12 Nguyễn Văn Linh, TP.HCM' },
    { id: 'wh-002', name: 'Kho Miền Bắc', code: 'KMB', address: '45 Giải Phóng, Hà Nội' },
    { id: 'wh-003', name: 'Kho Miền Trung', code: 'KMT', address: '78 Hùng Vương, Đà Nẵng' },
  ]
  for (const item of data) {
    await db.insert(warehouses).values(item).onConflictDoNothing()
  }
}

async function seedSupplierProducts() {
  console.log('Seeding supplier products...')
  const data = [
    { supplierId: 'sup-001', productId: 'prod-001', priceAtSupplier: 18000, leadTimeDays: 3 },
    { supplierId: 'sup-001', productId: 'prod-009', priceAtSupplier: 33000, leadTimeDays: 2 },
    { supplierId: 'sup-001', productId: 'prod-010', priceAtSupplier: 115000, leadTimeDays: 1 },
    { supplierId: 'sup-002', productId: 'prod-002', priceAtSupplier: 42000, leadTimeDays: 5 },
    { supplierId: 'sup-002', productId: 'prod-003', priceAtSupplier: 26000, leadTimeDays: 5 },
    { supplierId: 'sup-002', productId: 'prod-004', priceAtSupplier: 20000, leadTimeDays: 5 },
    { supplierId: 'sup-002', productId: 'prod-005', priceAtSupplier: 14000, leadTimeDays: 5 },
    { supplierId: 'sup-002', productId: 'prod-006', priceAtSupplier: 17000, leadTimeDays: 5 },
    { supplierId: 'sup-003', productId: 'prod-007', priceAtSupplier: 7500, leadTimeDays: 1 },
    { supplierId: 'sup-003', productId: 'prod-008', priceAtSupplier: 7000, leadTimeDays: 2 },
    { supplierId: 'sup-003', productId: 'prod-009', priceAtSupplier: 34000, leadTimeDays: 2 },
    { supplierId: 'sup-004', productId: 'prod-012', priceAtSupplier: 10000, leadTimeDays: 1 },
    { supplierId: 'sup-004', productId: 'prod-013', priceAtSupplier: 23000, leadTimeDays: 1 },
    { supplierId: 'sup-004', productId: 'prod-014', priceAtSupplier: 28000, leadTimeDays: 1 },
    { supplierId: 'sup-004', productId: 'prod-015', priceAtSupplier: 26000, leadTimeDays: 1 },
    { supplierId: 'sup-005', productId: 'prod-011', priceAtSupplier: 75000, leadTimeDays: 1 },
    { supplierId: 'sup-005', productId: 'prod-013', priceAtSupplier: 24000, leadTimeDays: 1 },
  ]
  for (const item of data) {
    await db.insert(supplierProducts).values(item).onConflictDoNothing()
  }
}

async function seedUsers() {
  console.log('Seeding users...')
  const passwordHash = await bcrypt.hash('password123', 10)
  const data = [
    { 
      id: '00000000-0000-4000-a000-000000000001', 
      username: 'supplier_001', 
      passwordHash, 
      fullName: 'NCC Miền Nam', 
      employeeCode: 'SUP_001', 
      role: 'supplier_portal', 
      supplierId: 'sup-001', 
      status: 'active' 
    },
    { 
      id: '00000000-0000-4000-a000-000000000002', 
      username: 'supplier_002', 
      passwordHash, 
      fullName: 'NCC Gia Vị Việt', 
      employeeCode: 'SUP_002', 
      role: 'supplier_portal', 
      supplierId: 'sup-002', 
      status: 'active' 
    },
  ]
  for (const item of data) {
    await db.insert(users).values(item).onConflictDoNothing()
  }
}

async function seed() {
  await bootstrap()
  console.log('Seeding document statuses...')
  
  const statuses = Object.values(DOCUMENT_STATUSES)
  
  for (const status of statuses) {
    await db.insert(documentStatuses).values({
      code: status.code,
      labelVi: status.labelVi,
      badgeColor: status.badgeColor,
      badgeTextColor: status.badgeTextColor,
    }).onConflictDoUpdate({
      target: documentStatuses.code,
      set: {
        labelVi: status.labelVi,
        badgeColor: status.badgeColor,
        badgeTextColor: status.badgeTextColor,
      }
    })
  }
  
  await seedProducts()
  await seedSuppliers()
  await seedWarehouses()
  await seedSupplierProducts()
  await seedUsers()
  
  console.log('Seeding complete.')
}

seed().catch((err) => {
  console.error('Seed failed:', err)
  process.exit(1)
})
