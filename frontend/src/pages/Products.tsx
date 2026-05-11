import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Search, Filter, RefreshCw, Plus, Tag, ToggleLeft, ToggleRight } from 'lucide-react';
import toast from 'react-hot-toast';
import { productsApi, suppliersApi } from '../services/api';
import Header from '../components/Layout/Header';
import StatusBadge from '../components/common/StatusBadge';
import { Product } from '../types';

function fmt(n: number) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(n);
}

export default function Products() {
  const qc = useQueryClient();
  const [search, setSearch] = useState('');
  const [supplierId, setSupplierId] = useState('');
  const [stockStatus, setStockStatus] = useState('');
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<string[]>([]);
  const [bulkMargin, setBulkMargin] = useState('0.20');

  const { data, isLoading } = useQuery({
    queryKey: ['products', { search, supplierId, stockStatus, page }],
    queryFn: () => productsApi.list({ search, supplierId, stockStatus, page, limit: 20 }).then((r) => r.data),
  });

  const { data: suppliers } = useQuery({
    queryKey: ['suppliers-list'],
    queryFn: () => suppliersApi.list().then((r) => r.data),
  });

  const toggleListing = useMutation({
    mutationFn: (p: Product) => productsApi.update(p.id, { isListed: !p.isListed }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['products'] }); toast.success('Listing updated'); },
  });

  const bulkReprice = useMutation({
    mutationFn: () => productsApi.bulkReprice(selected, parseFloat(bulkMargin)),
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ['products'] });
      toast.success(`Repriced ${res.data.updated} products`);
      setSelected([]);
    },
  });

  const products: Product[] = data?.products || [];
  const totalPages = data?.totalPages || 1;

  const toggleSelect = (id: string) =>
    setSelected((prev) => prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]);

  const toggleAll = () =>
    setSelected(selected.length === products.length ? [] : products.map((p) => p.id));

  return (
    <div className="flex flex-col">
      <Header
        title="Products"
        subtitle={`${data?.total || 0} total products`}
        actions={
          <button className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white text-sm px-3 py-2 rounded-lg">
            <Plus size={16} /> Add Product
          </button>
        }
      />

      <div className="p-6 space-y-4">
        <div className="bg-white rounded-xl border border-gray-200 p-4 shadow-sm">
          <div className="flex flex-wrap gap-3">
            <div className="flex-1 min-w-48 relative">
              <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                value={search}
                onChange={(e) => { setSearch(e.target.value); setPage(1); }}
                placeholder="Search products..."
                className="w-full pl-9 pr-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <select
              value={supplierId}
              onChange={(e) => { setSupplierId(e.target.value); setPage(1); }}
              className="border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">All Suppliers</option>
              {(suppliers || []).map((s: any) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
            <select
              value={stockStatus}
              onChange={(e) => { setStockStatus(e.target.value); setPage(1); }}
              className="border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">All Stock</option>
              <option value="in_stock">In Stock</option>
              <option value="low_stock">Low Stock</option>
              <option value="out_of_stock">Out of Stock</option>
            </select>
          </div>

          {selected.length > 0 && (
            <div className="mt-3 flex items-center gap-3 p-3 bg-blue-50 rounded-lg">
              <span className="text-sm text-blue-700 font-medium">{selected.length} selected</span>
              <div className="flex items-center gap-2">
                <Tag size={14} className="text-blue-600" />
                <span className="text-sm text-gray-600">Bulk margin:</span>
                <input
                  type="number"
                  value={bulkMargin}
                  onChange={(e) => setBulkMargin(e.target.value)}
                  step="0.01" min="0.05" max="1"
                  className="w-20 border border-gray-300 rounded px-2 py-1 text-sm"
                />
                <button
                  onClick={() => bulkReprice.mutate()}
                  disabled={bulkReprice.isPending}
                  className="bg-blue-600 hover:bg-blue-700 text-white text-sm px-3 py-1 rounded"
                >
                  {bulkReprice.isPending ? 'Repricing...' : 'Apply Reprice'}
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
          {isLoading ? (
            <div className="p-8 text-center text-gray-500">Loading products...</div>
          ) : (
            <table className="w-full">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  <th className="px-4 py-3 text-left">
                    <input type="checkbox" checked={selected.length === products.length && products.length > 0} onChange={toggleAll} className="rounded" />
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Product</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Supplier</th>
                  <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">Cost</th>
                  <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">Price</th>
                  <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">Margin</th>
                  <th className="px-4 py-3 text-center text-xs font-medium text-gray-500 uppercase">Stock</th>
                  <th className="px-4 py-3 text-center text-xs font-medium text-gray-500 uppercase">Listed</th>
                  <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">Sold</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {products.map((product) => (
                  <tr key={product.id} className="hover:bg-gray-50 transition-colors">
                    <td className="px-4 py-3">
                      <input
                        type="checkbox"
                        checked={selected.includes(product.id)}
                        onChange={() => toggleSelect(product.id)}
                        className="rounded"
                      />
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        {product.imageUrl ? (
                          <img src={product.imageUrl} alt="" className="w-10 h-10 object-cover rounded-lg border border-gray-200" />
                        ) : (
                          <div className="w-10 h-10 bg-gray-100 rounded-lg flex items-center justify-center text-gray-400 text-xs">IMG</div>
                        )}
                        <div>
                          <p className="text-sm font-medium text-gray-900 max-w-xs truncate">{product.title}</p>
                          <p className="text-xs text-gray-500">{product.sku}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={product.supplier?.platform || ''} />
                    </td>
                    <td className="px-4 py-3 text-right text-sm text-gray-900">{fmt(product.supplierPrice)}</td>
                    <td className="px-4 py-3 text-right text-sm font-semibold text-gray-900">{fmt(product.listingPrice)}</td>
                    <td className="px-4 py-3 text-right">
                      <span className="text-sm font-medium text-green-600">
                        {(product.profitMargin * 100).toFixed(0)}%
                      </span>
                    </td>
                    <td className="px-4 py-3 text-center">
                      <StatusBadge status={product.stockStatus} />
                    </td>
                    <td className="px-4 py-3 text-center">
                      <button onClick={() => toggleListing.mutate(product)} className="text-gray-400 hover:text-blue-600 transition-colors">
                        {product.isListed ? <ToggleRight size={22} className="text-green-500" /> : <ToggleLeft size={22} />}
                      </button>
                    </td>
                    <td className="px-4 py-3 text-right text-sm text-gray-600">{product.totalSold}</td>
                  </tr>
                ))}
                {products.length === 0 && (
                  <tr><td colSpan={9} className="text-center py-12 text-gray-400">No products found</td></tr>
                )}
              </tbody>
            </table>
          )}

          {totalPages > 1 && (
            <div className="px-4 py-3 border-t border-gray-200 flex items-center justify-between text-sm text-gray-600">
              <span>Page {page} of {totalPages}</span>
              <div className="flex gap-2">
                <button onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page === 1} className="px-3 py-1 border rounded hover:bg-gray-50 disabled:opacity-50">Prev</button>
                <button onClick={() => setPage((p) => Math.min(totalPages, p + 1))} disabled={page === totalPages} className="px-3 py-1 border rounded hover:bg-gray-50 disabled:opacity-50">Next</button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
