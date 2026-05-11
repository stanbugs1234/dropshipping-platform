import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, RefreshCw, Wifi, WifiOff, Trash2, Edit3, ChevronRight } from 'lucide-react';
import toast from 'react-hot-toast';
import { suppliersApi } from '../services/api';
import Header from '../components/Layout/Header';
import StatusBadge from '../components/common/StatusBadge';
import { Supplier } from '../types';

const PLATFORMS = ['amazon', 'bestbuy', 'walmart', 'ebay', 'aliexpress', 'custom'] as const;

const platformLogos: Record<string, string> = {
  amazon: '🛒',
  bestbuy: '🔵',
  walmart: '🟡',
  ebay: '🔴',
  aliexpress: '🟠',
  custom: '⚙️',
};

interface SupplierFormData {
  name: string;
  platform: string;
  credentials: { apiKey?: string; clientId?: string; clientSecret?: string; refreshToken?: string };
  settings: { profitMargin: number; autoReorder: boolean; priceMonitoring: boolean; inventorySync: boolean };
}

const defaultForm: SupplierFormData = {
  name: '',
  platform: 'amazon',
  credentials: {},
  settings: { profitMargin: 0.2, autoReorder: true, priceMonitoring: true, inventorySync: true },
};

export default function Suppliers() {
  const qc = useQueryClient();
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState<SupplierFormData>(defaultForm);
  const [testingId, setTestingId] = useState<string | null>(null);
  const [syncingId, setSyncingId] = useState<string | null>(null);

  const { data: suppliers, isLoading } = useQuery({
    queryKey: ['suppliers'],
    queryFn: () => suppliersApi.list().then((r) => r.data),
  });

  const create = useMutation({
    mutationFn: (data: SupplierFormData) => suppliersApi.create(data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['suppliers'] });
      toast.success('Supplier added');
      setShowForm(false);
      setForm(defaultForm);
    },
    onError: () => toast.error('Failed to add supplier'),
  });

  const remove = useMutation({
    mutationFn: (id: string) => suppliersApi.delete(id),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['suppliers'] }); toast.success('Supplier removed'); },
  });

  const testConnection = async (supplier: Supplier) => {
    setTestingId(supplier.id);
    try {
      const res = await suppliersApi.testConnection(supplier.id);
      if (res.data.connected) toast.success(`${supplier.name}: Connected successfully`);
      else toast.error(`${supplier.name}: ${res.data.message}`);
    } catch {
      toast.error(`${supplier.name}: Connection failed`);
    } finally {
      setTestingId(null);
    }
  };

  const syncSupplier = async (supplier: Supplier) => {
    setSyncingId(supplier.id);
    try {
      const res = await suppliersApi.sync(supplier.id);
      toast.success(`Synced: ${res.data.synced} products, ${res.data.updated} updated`);
      qc.invalidateQueries({ queryKey: ['suppliers'] });
    } catch {
      toast.error('Sync failed');
    } finally {
      setSyncingId(null);
    }
  };

  return (
    <div className="flex flex-col">
      <Header
        title="Suppliers"
        subtitle="Manage your dropshipping supplier connections"
        actions={
          <button
            onClick={() => setShowForm(true)}
            className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white text-sm px-3 py-2 rounded-lg"
          >
            <Plus size={16} /> Add Supplier
          </button>
        }
      />

      <div className="p-6 space-y-4">
        {showForm && (
          <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm">
            <h3 className="font-semibold text-gray-900 mb-4">Add New Supplier</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Name</label>
                <input
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="e.g. Amazon US"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Platform</label>
                <select
                  value={form.platform}
                  onChange={(e) => setForm({ ...form, platform: e.target.value })}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  {PLATFORMS.map((p) => (
                    <option key={p} value={p}>{platformLogos[p]} {p.charAt(0).toUpperCase() + p.slice(1)}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Profit Margin</label>
                <input
                  type="number"
                  value={form.settings.profitMargin}
                  onChange={(e) => setForm({ ...form, settings: { ...form.settings, profitMargin: parseFloat(e.target.value) } })}
                  step="0.01" min="0.05" max="1"
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div className="flex flex-col justify-end">
                <div className="flex gap-4">
                  {(['autoReorder', 'priceMonitoring', 'inventorySync'] as const).map((key) => (
                    <label key={key} className="flex items-center gap-2 text-sm text-gray-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={form.settings[key]}
                        onChange={(e) => setForm({ ...form, settings: { ...form.settings, [key]: e.target.checked } })}
                        className="rounded"
                      />
                      {key === 'autoReorder' ? 'Auto-order' : key === 'priceMonitoring' ? 'Price monitor' : 'Inv. sync'}
                    </label>
                  ))}
                </div>
              </div>
            </div>
            <div className="flex gap-3 mt-4">
              <button
                onClick={() => create.mutate(form)}
                disabled={!form.name || create.isPending}
                className="bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white text-sm px-4 py-2 rounded-lg"
              >
                {create.isPending ? 'Adding...' : 'Add Supplier'}
              </button>
              <button onClick={() => { setShowForm(false); setForm(defaultForm); }} className="text-sm text-gray-600 px-4 py-2 rounded-lg hover:bg-gray-100">
                Cancel
              </button>
            </div>
          </div>
        )}

        {isLoading ? (
          <div className="text-center py-12 text-gray-500">Loading suppliers...</div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {(suppliers || []).map((supplier: Supplier) => (
              <div key={supplier.id} className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm">
                <div className="flex items-start justify-between mb-4">
                  <div className="flex items-center gap-3">
                    <div className="text-3xl">{platformLogos[supplier.platform]}</div>
                    <div>
                      <h3 className="font-semibold text-gray-900">{supplier.name}</h3>
                      <StatusBadge status={supplier.platform} />
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    <div className={`w-2 h-2 rounded-full ${supplier.isActive ? 'bg-green-500' : 'bg-gray-400'}`} />
                    <span className="text-xs text-gray-500">{supplier.isActive ? 'Active' : 'Inactive'}</span>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-4 mb-4 py-3 border-y border-gray-100">
                  <div className="text-center">
                    <p className="text-lg font-bold text-gray-900">{supplier.productCount || 0}</p>
                    <p className="text-xs text-gray-500">Products</p>
                  </div>
                  <div className="text-center">
                    <p className="text-lg font-bold text-gray-900">{((supplier.settings?.profitMargin || 0) * 100).toFixed(0)}%</p>
                    <p className="text-xs text-gray-500">Margin</p>
                  </div>
                  <div className="text-center">
                    <p className="text-lg font-bold text-gray-900">{supplier.stats?.successRate ?? 100}%</p>
                    <p className="text-xs text-gray-500">Success</p>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2 mb-4">
                  {supplier.settings?.priceMonitoring && (
                    <span className="text-xs bg-blue-50 text-blue-700 px-2 py-0.5 rounded-full">Price Monitor</span>
                  )}
                  {supplier.settings?.inventorySync && (
                    <span className="text-xs bg-green-50 text-green-700 px-2 py-0.5 rounded-full">Inv. Sync</span>
                  )}
                  {supplier.settings?.autoReorder && (
                    <span className="text-xs bg-purple-50 text-purple-700 px-2 py-0.5 rounded-full">Auto-Order</span>
                  )}
                </div>

                <div className="flex gap-2">
                  <button
                    onClick={() => testConnection(supplier)}
                    disabled={testingId === supplier.id}
                    className="flex items-center gap-1 text-xs border border-gray-300 hover:border-blue-400 text-gray-600 hover:text-blue-600 px-3 py-1.5 rounded-lg transition-colors"
                  >
                    {testingId === supplier.id ? <RefreshCw size={12} className="animate-spin" /> : <Wifi size={12} />}
                    Test
                  </button>
                  <button
                    onClick={() => syncSupplier(supplier)}
                    disabled={syncingId === supplier.id}
                    className="flex items-center gap-1 text-xs border border-gray-300 hover:border-green-400 text-gray-600 hover:text-green-600 px-3 py-1.5 rounded-lg transition-colors"
                  >
                    <RefreshCw size={12} className={syncingId === supplier.id ? 'animate-spin' : ''} />
                    Sync
                  </button>
                  <button
                    onClick={() => remove.mutate(supplier.id)}
                    className="ml-auto text-xs border border-gray-300 hover:border-red-400 text-gray-400 hover:text-red-500 px-2 py-1.5 rounded-lg transition-colors"
                  >
                    <Trash2 size={12} />
                  </button>
                </div>

                {supplier.lastSyncedAt && (
                  <p className="text-xs text-gray-400 mt-3">
                    Last synced: {new Date(supplier.lastSyncedAt).toLocaleString()}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
