import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar, Legend } from 'recharts';
import { format } from 'date-fns';
import { DollarSign, TrendingUp, Package, Truck } from 'lucide-react';
import { analyticsApi } from '../services/api';
import Header from '../components/Layout/Header';
import StatCard from '../components/common/StatCard';
import StatusBadge from '../components/common/StatusBadge';

function fmt(n: number) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(n);
}

export default function Analytics() {
  const [days, setDays] = useState(30);

  const { data: overview } = useQuery({
    queryKey: ['analytics-overview', days],
    queryFn: () => analyticsApi.overview(days).then((r) => r.data),
  });

  const { data: chartData } = useQuery({
    queryKey: ['revenue-chart', days],
    queryFn: () => analyticsApi.revenueChart(days).then((r) => r.data),
  });

  const { data: topProducts } = useQuery({
    queryKey: ['top-products', days],
    queryFn: () => analyticsApi.topProducts(10, days).then((r) => r.data),
  });

  const { data: supplierPerf } = useQuery({
    queryKey: ['supplier-performance'],
    queryFn: () => analyticsApi.supplierPerformance().then((r) => r.data),
  });

  const formattedChart = (chartData || []).map((d: any) => ({
    ...d,
    date: format(new Date(d.date), 'MMM d'),
    revenue: parseFloat(d.revenue),
    profit: parseFloat(d.profit),
    orders: parseInt(d.orders),
  }));

  return (
    <div className="flex flex-col">
      <Header
        title="Analytics"
        subtitle="Performance insights and trends"
        actions={
          <select
            value={days}
            onChange={(e) => setDays(parseInt(e.target.value))}
            className="border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value={7}>Last 7 days</option>
            <option value={30}>Last 30 days</option>
            <option value={90}>Last 90 days</option>
          </select>
        }
      />

      <div className="p-6 space-y-6">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard title="Revenue" value={fmt(overview?.revenue || 0)} icon={DollarSign} color="blue" trendLabel={`${days}-day period`} />
          <StatCard title="Profit" value={fmt(overview?.profit || 0)} icon={TrendingUp} color="green" trendLabel={`${(overview?.margin || 0).toFixed(1)}% margin`} />
          <StatCard title="Orders" value={overview?.orders || 0} icon={Package} color="purple" />
          <StatCard title="Avg. Order Value" value={fmt(overview?.orders ? overview.revenue / overview.orders : 0)} icon={Truck} color="orange" />
        </div>

        <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm">
          <h3 className="font-semibold text-gray-900 mb-4">Revenue & Profit Trend</h3>
          <ResponsiveContainer width="100%" height={280}>
            <AreaChart data={formattedChart}>
              <defs>
                <linearGradient id="rev" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.2} />
                  <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="prof" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#10b981" stopOpacity={0.2} />
                  <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
              <XAxis dataKey="date" tick={{ fontSize: 12 }} />
              <YAxis tick={{ fontSize: 12 }} tickFormatter={(v) => `$${v}`} />
              <Tooltip formatter={(v: any) => fmt(v)} />
              <Legend />
              <Area type="monotone" dataKey="revenue" stroke="#3b82f6" fill="url(#rev)" strokeWidth={2} name="Revenue" />
              <Area type="monotone" dataKey="profit" stroke="#10b981" fill="url(#prof)" strokeWidth={2} name="Profit" />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm">
            <h3 className="font-semibold text-gray-900 mb-4">Top Products by Revenue</h3>
            {topProducts?.length > 0 ? (
              <div className="space-y-3">
                {topProducts.slice(0, 8).map((p: any, i: number) => (
                  <div key={p.id} className="flex items-center gap-3">
                    <span className="text-sm font-bold text-gray-400 w-5">#{i + 1}</span>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-gray-900 truncate">{p.title}</p>
                      <p className="text-xs text-gray-500">{p.totalSold} sold</p>
                    </div>
                    <span className="text-sm font-semibold text-gray-900">{fmt(p.totalRevenue)}</span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-gray-400 text-center py-8">No sales data yet</p>
            )}
          </div>

          <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm">
            <h3 className="font-semibold text-gray-900 mb-4">Supplier Performance</h3>
            {supplierPerf?.length > 0 ? (
              <>
                <ResponsiveContainer width="100%" height={180}>
                  <BarChart data={supplierPerf}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                    <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => `$${v}`} />
                    <Tooltip formatter={(v: any) => fmt(v)} />
                    <Bar dataKey="totalRevenue" fill="#3b82f6" radius={[4, 4, 0, 0]} name="Revenue" />
                  </BarChart>
                </ResponsiveContainer>
                <div className="mt-4 space-y-2">
                  {supplierPerf.map((s: any) => (
                    <div key={s.id} className="flex items-center justify-between text-sm">
                      <div className="flex items-center gap-2">
                        <StatusBadge status={s.platform} />
                        <span className="text-gray-700">{s.name}</span>
                      </div>
                      <div className="flex gap-4 text-gray-500 text-xs">
                        <span>{s.activeProducts} active</span>
                        <span>{s.totalSold} sold</span>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <p className="text-sm text-gray-400 text-center py-8">No supplier data yet</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
