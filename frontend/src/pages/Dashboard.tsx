import { useQuery } from '@tanstack/react-query';
import { DollarSign, ShoppingCart, Package, Truck, AlertTriangle, TrendingUp } from 'lucide-react';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar, PieChart, Pie, Cell } from 'recharts';
import { format } from 'date-fns';
import { analyticsApi, ordersApi } from '../services/api';
import Header from '../components/Layout/Header';
import StatCard from '../components/common/StatCard';
import StatusBadge from '../components/common/StatusBadge';
import { Order, Product } from '../types';

const PIE_COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#6366f1', '#ef4444', '#8b5cf6', '#ec4899'];

function fmt(n: number) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(n);
}

export default function Dashboard() {
  const { data: overview } = useQuery({
    queryKey: ['analytics-overview'],
    queryFn: () => analyticsApi.overview(30).then((r) => r.data),
  });

  const { data: chartData } = useQuery({
    queryKey: ['revenue-chart'],
    queryFn: () => analyticsApi.revenueChart(30).then((r) => r.data),
  });

  const { data: orderStats } = useQuery({
    queryKey: ['order-stats'],
    queryFn: () => ordersApi.stats().then((r) => r.data),
  });

  const { data: topProducts } = useQuery({
    queryKey: ['top-products'],
    queryFn: () => analyticsApi.topProducts(5, 30).then((r) => r.data),
  });

  const { data: statusBreakdown } = useQuery({
    queryKey: ['order-status-breakdown'],
    queryFn: () => analyticsApi.orderStatusBreakdown().then((r) => r.data),
  });

  const { data: inventoryAlerts } = useQuery({
    queryKey: ['inventory-alerts'],
    queryFn: () => analyticsApi.inventoryAlerts().then((r) => r.data),
  });

  const { data: recentOrdersData } = useQuery({
    queryKey: ['recent-orders'],
    queryFn: () => ordersApi.list({ limit: 5, sortBy: 'createdAt', sortDir: 'DESC' }).then((r) => r.data),
  });

  const recentOrders: Order[] = recentOrdersData?.orders || [];
  const alerts: Product[] = inventoryAlerts || [];

  const formattedChart = (chartData || []).map((d: any) => ({
    ...d,
    date: format(new Date(d.date), 'MMM d'),
    revenue: parseFloat(d.revenue),
    profit: parseFloat(d.profit),
  }));

  return (
    <div className="flex flex-col">
      <Header title="Dashboard" subtitle="Last 30 days performance overview" />

      <div className="p-6 space-y-6">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard title="Total Revenue" value={fmt(overview?.revenue || 0)} icon={DollarSign} color="blue" trendLabel="Last 30 days" />
          <StatCard title="Net Profit" value={fmt(overview?.profit || 0)} icon={TrendingUp} color="green" trendLabel={`${(overview?.margin || 0).toFixed(1)}% margin`} />
          <StatCard title="Orders" value={overview?.orders || 0} icon={ShoppingCart} color="purple" trendLabel={`${orderStats?.pendingOrders || 0} pending`} />
          <StatCard title="Active Products" value={overview?.activeProducts || 0} icon={Package} color="orange" trendLabel={`${overview?.activeSuppliers || 0} suppliers`} />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 bg-white rounded-xl border border-gray-200 p-6 shadow-sm">
            <h3 className="font-semibold text-gray-900 mb-4">Revenue & Profit (30 days)</h3>
            <ResponsiveContainer width="100%" height={240}>
              <AreaChart data={formattedChart}>
                <defs>
                  <linearGradient id="revenue" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.2} />
                    <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="profit" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.2} />
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis dataKey="date" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} tickFormatter={(v) => `$${v}`} />
                <Tooltip formatter={(v: any) => fmt(v)} />
                <Area type="monotone" dataKey="revenue" stroke="#3b82f6" fill="url(#revenue)" strokeWidth={2} name="Revenue" />
                <Area type="monotone" dataKey="profit" stroke="#10b981" fill="url(#profit)" strokeWidth={2} name="Profit" />
              </AreaChart>
            </ResponsiveContainer>
          </div>

          <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm">
            <h3 className="font-semibold text-gray-900 mb-4">Order Status</h3>
            {statusBreakdown?.length > 0 ? (
              <>
                <ResponsiveContainer width="100%" height={160}>
                  <PieChart>
                    <Pie data={statusBreakdown} dataKey="count" nameKey="status" cx="50%" cy="50%" outerRadius={70} strokeWidth={2}>
                      {statusBreakdown.map((_: any, i: number) => (
                        <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
                <div className="space-y-1 mt-2">
                  {statusBreakdown.slice(0, 5).map((s: any, i: number) => (
                    <div key={s.status} className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2">
                        <div className="w-2.5 h-2.5 rounded-full" style={{ background: PIE_COLORS[i % PIE_COLORS.length] }} />
                        <span className="capitalize text-gray-600">{s.status.replace(/_/g, ' ')}</span>
                      </div>
                      <span className="font-medium text-gray-900">{s.count}</span>
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <p className="text-sm text-gray-400 text-center py-8">No order data yet</p>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm">
            <h3 className="font-semibold text-gray-900 mb-4">Recent Orders</h3>
            <div className="space-y-3">
              {recentOrders.length === 0 && <p className="text-sm text-gray-400">No orders yet</p>}
              {recentOrders.map((order) => (
                <div key={order.id} className="flex items-center justify-between py-2 border-b border-gray-50 last:border-0">
                  <div>
                    <p className="text-sm font-medium text-gray-900">{order.orderNumber}</p>
                    <p className="text-xs text-gray-500">{order.customerName}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-semibold text-gray-900">{fmt(order.total)}</p>
                    <StatusBadge status={order.status} />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm">
            <div className="flex items-center gap-2 mb-4">
              <AlertTriangle size={18} className="text-amber-500" />
              <h3 className="font-semibold text-gray-900">Inventory Alerts</h3>
              {alerts.length > 0 && (
                <span className="ml-auto bg-amber-100 text-amber-700 text-xs font-medium px-2 py-0.5 rounded-full">
                  {alerts.length}
                </span>
              )}
            </div>
            <div className="space-y-3">
              {alerts.length === 0 && <p className="text-sm text-gray-400">All inventory levels are healthy</p>}
              {alerts.slice(0, 6).map((product) => (
                <div key={product.id} className="flex items-center justify-between py-2 border-b border-gray-50 last:border-0">
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-gray-900 truncate">{product.title}</p>
                    <p className="text-xs text-gray-500">{product.sku}</p>
                  </div>
                  <div className="ml-3 text-right">
                    <p className="text-sm font-semibold text-gray-900">{product.stockQuantity} left</p>
                    <StatusBadge status={product.stockStatus} />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {topProducts && topProducts.length > 0 && (
          <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm">
            <h3 className="font-semibold text-gray-900 mb-4">Top Products by Revenue</h3>
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={topProducts.slice(0, 8)} margin={{ left: 10 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis dataKey="title" tick={{ fontSize: 10 }} tickFormatter={(v) => v.slice(0, 18) + (v.length > 18 ? '…' : '')} />
                <YAxis tick={{ fontSize: 12 }} tickFormatter={(v) => `$${v}`} />
                <Tooltip formatter={(v: any) => fmt(v)} />
                <Bar dataKey="totalRevenue" fill="#3b82f6" radius={[4, 4, 0, 0]} name="Revenue" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </div>
  );
}
