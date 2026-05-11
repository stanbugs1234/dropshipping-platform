export interface User {
  id: string;
  email: string;
  name: string;
  role: 'admin' | 'manager' | 'viewer';
}

export interface Supplier {
  id: string;
  name: string;
  platform: 'amazon' | 'bestbuy' | 'walmart' | 'ebay' | 'aliexpress' | 'custom';
  isActive: boolean;
  settings: {
    profitMargin: number;
    autoReorder: boolean;
    priceMonitoring: boolean;
    inventorySync: boolean;
  };
  stats: {
    totalOrders: number;
    totalRevenue: number;
    successRate: number;
  };
  productCount?: number;
  activeProducts?: number;
  lastSyncedAt?: string;
  createdAt: string;
}

export interface Product {
  id: string;
  supplierId: string;
  supplier?: { id: string; name: string; platform: string };
  sku: string;
  externalId?: string;
  title: string;
  description?: string;
  brand?: string;
  category?: string;
  imageUrl?: string;
  supplierPrice: number;
  listingPrice: number;
  msrp?: number;
  profitMargin: number;
  stockQuantity: number;
  stockStatus: 'in_stock' | 'low_stock' | 'out_of_stock' | 'discontinued';
  isActive: boolean;
  isListed: boolean;
  autoRepricing: boolean;
  totalSold: number;
  totalRevenue: number;
  lastSyncedAt?: string;
  createdAt: string;
}

export interface OrderItem {
  id: string;
  productId: string;
  product?: { id: string; title: string; imageUrl?: string };
  sku?: string;
  title: string;
  quantity: number;
  unitPrice: number;
  supplierPrice: number;
  profit: number;
  status: string;
}

export interface Order {
  id: string;
  orderNumber: string;
  status: 'pending' | 'confirmed' | 'processing' | 'ordered_from_supplier' | 'shipped' | 'delivered' | 'cancelled' | 'refunded' | 'failed';
  customerName: string;
  customerEmail?: string;
  shippingAddress: {
    name: string;
    street: string;
    city: string;
    state: string;
    zip: string;
    country: string;
  };
  items?: OrderItem[];
  subtotal: number;
  shippingCost: number;
  tax: number;
  total: number;
  supplierTotal: number;
  profit: number;
  channel: string;
  trackingNumber?: string;
  carrier?: string;
  autoProcessed: boolean;
  createdAt: string;
  shippedAt?: string;
  deliveredAt?: string;
}

export interface PriceHistory {
  id: string;
  productId: string;
  supplierPrice: number;
  listingPrice: number;
  profitMargin: number;
  source: string;
  reason?: string;
  createdAt: string;
}

export interface AnalyticsOverview {
  period: number;
  orders: number;
  activeProducts: number;
  activeSuppliers: number;
  revenue: number;
  profit: number;
  cost: number;
  margin: number;
}

export interface RevenueChartPoint {
  date: string;
  revenue: number;
  profit: number;
  orders: number;
}

export interface PaginatedResponse<T> {
  total: number;
  page: number;
  totalPages: number;
  [key: string]: T[] | number;
}
